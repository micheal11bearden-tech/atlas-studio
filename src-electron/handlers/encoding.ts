import crypto from "node:crypto";
import type { IpcMain } from "electron";
import type { CacheManager } from "../encoding/cache";
import type { JobQueue, EncodeJob } from "../encoding/queue";
import type { SegmentIdentity } from "../encoding/segment";
import { cacheKey } from "../encoding/segment";

interface EncodingDeps {
	cache: CacheManager;
	queue: JobQueue;
	getSettings: () => { codec: string; width: number; height: number; fps: number; crf: number; preset: string; pix_fmt: string };
	setSettings: (changes: { codec?: string; width?: number; height?: number; fps?: number; crf?: number; preset?: string }) => void;
	activeCancels: Map<string, AbortController>;
}

export function register(ipcMain: IpcMain, deps: EncodingDeps): void {
	const { cache, queue, getSettings, setSettings, activeCancels } = deps;

	ipcMain.handle("probe_media", async (_event, args: { path: string }) => {
		const { probeMedia } = await import("../encoding/ffmpeg");
		return probeMedia(args.path);
	});

	ipcMain.handle("detect_hardware_encoders", async () => {
		const { detectHwEncoders } = await import("../encoding/hardware");
		return detectHwEncoders();
	});

	ipcMain.handle("compute_segment_key", (_event, args: { identity: SegmentIdentity }) => {
		return cacheKey(args.identity);
	});

	ipcMain.handle("has_cached_segment", (_event, args: { segmentId: string }) => {
		return cache.has(args.segmentId);
	});

	ipcMain.handle("get_cache_stats", () => {
		return cache.stats();
	});

	ipcMain.handle("evict_cache", (_event, args: { maxBytes: number | null }) => {
		if (args.maxBytes != null) {
			cache.setMaxBytes(args.maxBytes);
		}
		return cache.evictToLimit();
	});

	ipcMain.handle("clear_cache", () => {
		cache.setMaxBytes(0);
		const freed = cache.evictToLimit();
		cache.setMaxBytes(10 * 1024 * 1024 * 1024);
		return freed;
	});

	ipcMain.handle("enqueue_encode", (
		_event,
		args: { identity: SegmentIdentity; priority: number | null },
	) => {
		const segmentId = cacheKey(args.identity);

		if (cache.has(segmentId)) {
			return `cached:${segmentId}`;
		}

		queue.cancelSegment(segmentId);

		const jobId = crypto.randomUUID();
		const abort = new AbortController();

		activeCancels.set(jobId, abort);

		const job: EncodeJob = {
			job_id: jobId,
			identity: args.identity,
			segment_id: segmentId,
			priority: args.priority ?? 10,
			abort,
		};
		queue.push(job);

		return jobId;
	});

	ipcMain.handle("cancel_encode", (_event, args: { jobId: string }) => {
		const removed = queue.cancel(args.jobId);
		const controller = activeCancels.get(args.jobId);
		if (controller) {
			controller.abort();
			activeCancels.delete(args.jobId);
			return true;
		}
		return removed;
	});

	ipcMain.handle("pending_jobs", () => {
		return queue.pending();
	});

	ipcMain.handle("set_encoder", (_event, args: { codec: string }) => {
		setSettings({ codec: args.codec });
	});

	ipcMain.handle("get_encode_settings", () => {
		return getSettings();
	});

	ipcMain.handle("update_encode_settings", (
		_event,
		args: {
			codec: string | null;
			width: number | null;
			height: number | null;
			fps: number | null;
			crf: number | null;
			preset: string | null;
		},
	) => {
		const changes: Record<string, unknown> = {};
		if (args.codec != null) changes.codec = args.codec;
		if (args.width != null) changes.width = args.width;
		if (args.height != null) changes.height = args.height;
		if (args.fps != null) changes.fps = args.fps;
		if (args.crf != null) changes.crf = args.crf;
		if (args.preset != null) changes.preset = args.preset;
		setSettings(changes as Parameters<typeof setSettings>[0]);
	});

	ipcMain.handle("get_segment_path", (_event, args: { segmentId: string }) => {
		if (!cache.has(args.segmentId)) return null;
		return cache.segmentPath(args.segmentId);
	});
}
