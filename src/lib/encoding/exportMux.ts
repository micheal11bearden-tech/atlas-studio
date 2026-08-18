import type { Timeline, ExportState, ClipTransition } from "./types";
import type { MediaItem } from "../../components/MediaPool";
import type { CaptionEntry, CaptionStyle } from "../captions/types";
import { toSegmentIdentity } from "./segmentKey";
import {
	computeSegmentKey,
	getSegmentPath,
	hasCachedSegment,
	getEncodeSettings,
	exportTimeline as rustExportTimeline,
	type MuxSegment,
	type MuxTransition,
} from "./rustBridge";
import { generateAssFile } from "../captions/bridge";
import { XFADE_MAP } from "../editor/transitions";
import { EASING_BY_TYPE } from "../editor/easings";
import { TRANSITION_EXPR_MAP, combineEasingAndTransition } from "../editor/transitionExprs";

export type ExportProgressCallback = (state: ExportState) => void;

/**
 * Check which timeline clips are missing from the segment cache.
 * Returns an array of clip IDs that still need encoding.
 */
export async function getMissingSegments(
	timeline: Timeline,
	mediaItems: MediaItem[],
): Promise<string[]> {
	const pathMap = new Map(mediaItems.map((m) => [m.id, m.path]));
	const missing: string[] = [];

	for (const clip of timeline.clips) {
		const sourcePath = pathMap.get(clip.mediaItemId);
		if (!sourcePath) {
			missing.push(clip.id);
			continue;
		}

		const identity = toSegmentIdentity({
			mediaItemId: clip.mediaItemId,
			sourcePath,
			trim: clip.trim,
			effects: clip.effects,
		});
		const segmentId = await computeSegmentKey(identity);
		const cached = await hasCachedSegment(segmentId);
		if (!cached) missing.push(clip.id);
	}

	return missing;
}

/**
 * Export the timeline by muxing pre-encoded segments via FFmpeg.
 *
 * When no transitions are present, this uses `ffmpeg -c copy` (stream copy)
 * which finishes in seconds regardless of video length.
 */
export async function exportTimeline(
	timeline: Timeline,
	mediaItems: MediaItem[],
	outputPath: string,
	onProgress: ExportProgressCallback,
	captionEntries?: CaptionEntry[],
	captionStyle?: CaptionStyle,
	clipTransitions?: Record<string, ClipTransition>,
): Promise<void> {
	onProgress({ status: "preparing", progress: 0 });

	const pathMap = new Map(mediaItems.map((m) => [m.id, m.path]));
	const segments: MuxSegment[] = [];

	for (let i = 0; i < timeline.clips.length; i++) {
		const clip = timeline.clips[i];
		const sourcePath = pathMap.get(clip.mediaItemId);
		if (!sourcePath) {
			throw new Error(`Source path missing for ${clip.mediaItemId}`);
		}

		const identity = toSegmentIdentity({
			mediaItemId: clip.mediaItemId,
			sourcePath,
			trim: clip.trim,
			effects: clip.effects,
		});
		const segmentId = await computeSegmentKey(identity);
		const segPath = await getSegmentPath(segmentId);

		if (!segPath) {
			throw new Error(
				`Segment not cached for clip "${clip.id}" — encode it first`,
			);
		}

		segments.push({
			path: segPath,
			in_point_ms: null,
			out_point_ms: null,
		});

		onProgress({
			status: "preparing",
			progress: (i + 1) / timeline.clips.length * 0.4,
		});
	}

	let assFilePath: string | undefined;
	if (captionEntries && captionEntries.length > 0 && captionStyle) {
		onProgress({ status: "preparing", progress: 0.45 });
		const encSettings = await getEncodeSettings();
		assFilePath = await generateAssFile(captionEntries, captionStyle, encSettings.width, encSettings.height);
	}

	onProgress({ status: "muxing", progress: 0.5 });

	const transitions: MuxTransition[] = [];
	if (clipTransitions) {
		for (let i = 1; i < timeline.clips.length; i++) {
			const clip = timeline.clips[i];
			const tr = clipTransitions[clip.clipInstanceId];
			if (tr && tr.type !== "none") {
				let xfadeName = XFADE_MAP[tr.type];

				if (tr.type === "custom" && !xfadeName) {
					// Custom designer transitions cannot be rendered via FFmpeg xfade filters.
					// Fall back to a crossfade so the export doesn't silently drop the transition.
					console.warn(
						`[export] Custom transition on clip index ${i} is not supported in the FFmpeg export pipeline — falling back to crossfade.`,
					);
					xfadeName = "fade";
				}

				if (xfadeName) {
					const muxTr: MuxTransition = {
						transition_type: xfadeName,
						duration_ms: tr.durationMs,
						after_segment_index: i - 1,
					};

					if (tr.easing) {
						const easingMeta = EASING_BY_TYPE.get(tr.easing);
						const transitionExpr = TRANSITION_EXPR_MAP[xfadeName];
						if (easingMeta && transitionExpr) {
							muxTr.transition_type = "custom";
							muxTr.expr = combineEasingAndTransition(easingMeta.expr, transitionExpr);
						}
					}

					transitions.push(muxTr);
				}
			}
		}
	}

	await rustExportTimeline(segments, transitions, outputPath, assFilePath);

	onProgress({ status: "done", progress: 1, outputPath });
}
