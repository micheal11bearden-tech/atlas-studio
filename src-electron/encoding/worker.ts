import fs from "node:fs";
import type { BrowserWindow } from "electron";

import { CancelledError } from "../error";
import type { CacheManager, CachedSegmentMeta } from "./cache";
import { encodeSegment, probeMedia, type EncodeSettings } from "./ffmpeg";
import type { JobQueue } from "./queue";

export interface EncodeProgressEvent {
	job_id: string;
	segment_id: string;
	status: string;
	frames_done: number;
	frames_total: number;
	speed: number;
}

interface SettingsHolder {
	get(): EncodeSettings;
}

function emit(getWindow: () => BrowserWindow | null, event: EncodeProgressEvent): void {
	const win = getWindow();
	if (win && !win.isDestroyed()) {
		win.webContents.send("encode-progress", event);
	}
}

export function spawnWorker(
	getWindow: () => BrowserWindow | null,
	queue: JobQueue,
	cache: CacheManager,
	settings: SettingsHolder,
): void {
	(async () => {
		console.log("Encode worker started");

		while (true) {
			const job = await queue.pop();
			const { segment_id, job_id } = job;

			if (cache.has(segment_id)) {
				emit(getWindow, {
					job_id, segment_id, status: "done",
					frames_done: 1, frames_total: 1, speed: 0,
				});
				continue;
			}

			emit(getWindow, {
				job_id, segment_id, status: "probing",
				frames_done: 0, frames_total: 0, speed: 0,
			});

			const source = job.identity.source_path;
			const output = cache.segmentPath(segment_id);

			try {
				await probeMedia(source);
			} catch (e) {
				console.error(`Probe failed for ${source}: ${e}`);
				emit(getWindow, {
					job_id, segment_id, status: `failed:${e}`,
					frames_done: 0, frames_total: 0, speed: 0,
				});
				continue;
			}

			const currentSettings = settings.get();

			emit(getWindow, {
				job_id, segment_id, status: "encoding",
				frames_done: 0, frames_total: 0, speed: 0,
			});

			try {
				await encodeSegment(
					source,
					output,
					job.identity.in_point_ms,
					job.identity.out_point_ms,
					job.identity.effects,
					currentSettings,
					job.abort.signal,
					(done, total, speed) => {
						emit(getWindow, {
							job_id, segment_id, status: "encoding",
							frames_done: done, frames_total: total, speed,
						});
					},
				);

				const byteSize = fs.existsSync(output) ? fs.statSync(output).size : 0;
				const now = Math.floor(Date.now() / 1000);

				const meta: CachedSegmentMeta = {
					segment_id,
					source_path: job.identity.source_path,
					filename: `${segment_id}.mp4`,
					byte_size: byteSize,
					duration_ms: job.identity.out_point_ms - job.identity.in_point_ms,
					codec: currentSettings.codec,
					hw_encoder: currentSettings.codec === "libx264" ? null : currentSettings.codec,
					created_at: now,
					last_accessed: now,
				};

				try {
					cache.put(meta);
				} catch (e) {
					console.error(`Cache put failed: ${e}`);
				}

				console.log(`Segment ${segment_id} encoded: ${byteSize} bytes`);
				emit(getWindow, {
					job_id, segment_id, status: "done",
					frames_done: 1, frames_total: 1, speed: 0,
				});
			} catch (e) {
				if (e instanceof CancelledError) {
					console.log(`Segment ${segment_id} cancelled`);
					emit(getWindow, {
						job_id, segment_id, status: "cancelled",
						frames_done: 0, frames_total: 0, speed: 0,
					});
				} else {
					console.error(`Encode failed for ${segment_id}: ${e}`);
					emit(getWindow, {
						job_id, segment_id, status: `failed:${e}`,
						frames_done: 0, frames_total: 0, speed: 0,
					});
				}
			}
		}
	})();
}
