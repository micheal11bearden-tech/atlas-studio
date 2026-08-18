import type {
	EncodeParams,
	EncodeProgress,
	EncodeStatus,
	MediaItemId,
} from "./types";
import { toSegmentIdentity } from "./segmentKey";
import {
	enqueueEncode,
	hasCachedSegment,
	computeSegmentKey as rustComputeKey,
	cancelEncode,
	onEncodeProgress,
	type EncodeProgressEvent,
} from "./rustBridge";

export type ProgressListener = (progress: EncodeProgress) => void;

/**
 * Thin orchestration layer over the Rust encoding backend.
 *
 * Maintains a mediaItemId → progress map so React components can
 * subscribe to progress updates without knowing about Rust internals.
 */
export class EncodeQueue {
	private listeners = new Set<ProgressListener>();
	private progressMap = new Map<MediaItemId, EncodeProgress>();
	private jobToMedia = new Map<string, MediaItemId>();
	private segmentToMedia = new Map<string, MediaItemId>();
	private unlisten: (() => void) | null = null;

	constructor() {
		this.attachRustEvents();
	}

	private attachRustEvents(): void {
		this.unlisten = onEncodeProgress((event) => {
			this.handleRustProgress(event);
		});
	}

	private handleRustProgress(event: EncodeProgressEvent): void {
		const mediaItemId =
			this.jobToMedia.get(event.job_id) ??
			this.segmentToMedia.get(event.segment_id);

		if (!mediaItemId) return;

		const status = this.parseStatus(event.status);
		const progress: EncodeProgress = {
			mediaItemId,
			jobId: event.job_id,
			status,
			framesEncoded: event.frames_done,
			totalFrames: event.frames_total,
			speed: event.speed,
			errorMessage: status === "error" ? event.status.replace("failed:", "") : undefined,
		};

		this.progressMap.set(mediaItemId, progress);
		this.emit(progress);
	}

	private parseStatus(raw: string): EncodeStatus {
		if (raw.startsWith("failed:")) return "error";
		if (raw === "done" || raw === "encoding" || raw === "probing" ||
			raw === "queued" || raw === "cancelled") {
			return raw as EncodeStatus;
		}
		return "idle";
	}

	addListener(fn: ProgressListener): () => void {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}

	private emit(progress: EncodeProgress): void {
		for (const fn of this.listeners) fn(progress);
	}

	getProgress(mediaItemId: MediaItemId): EncodeProgress | undefined {
		return this.progressMap.get(mediaItemId);
	}

	async enqueue(params: EncodeParams): Promise<void> {
		const identity = toSegmentIdentity(params);
		const segmentId = await rustComputeKey(identity);

		this.segmentToMedia.set(segmentId, params.mediaItemId);

		// Check Rust cache first
		if (await hasCachedSegment(segmentId)) {
			const progress: EncodeProgress = {
				mediaItemId: params.mediaItemId,
				jobId: `cached:${segmentId}`,
				status: "done",
				framesEncoded: 1,
				totalFrames: 1,
				speed: 0,
			};
			this.progressMap.set(params.mediaItemId, progress);
			this.emit(progress);
			return;
		}

		// Enqueue on Rust side
		const jobId = await enqueueEncode(identity);
		this.jobToMedia.set(jobId, params.mediaItemId);

		// If Rust returned a cache hit marker
		if (jobId.startsWith("cached:")) {
			const progress: EncodeProgress = {
				mediaItemId: params.mediaItemId,
				jobId,
				status: "done",
				framesEncoded: 1,
				totalFrames: 1,
				speed: 0,
			};
			this.progressMap.set(params.mediaItemId, progress);
			this.emit(progress);
			return;
		}

		const progress: EncodeProgress = {
			mediaItemId: params.mediaItemId,
			jobId,
			status: "queued",
			framesEncoded: 0,
			totalFrames: 0,
			speed: 0,
		};
		this.progressMap.set(params.mediaItemId, progress);
		this.emit(progress);
	}

	async cancel(jobId: string): Promise<void> {
		await cancelEncode(jobId);
	}

	shutdown(): void {
		this.unlisten?.();
		this.unlisten = null;
	}
}
