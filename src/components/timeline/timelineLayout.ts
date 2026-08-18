import type { MediaItem } from "../MediaPool";
import type { Timeline, TimelineClipInstance } from "../../lib/encoding/types";
import { getSpeedFromChain } from "../../lib/video/effects/apply";

export interface ClipLayoutRect {
	clipInstanceId: string;
	mediaItemId: string;
	leftPx: number;
	widthPx: number;
	durationSec: number;
	startOnTimeline: number;
	mediaType: MediaItem["type"];
	mediaName: string;
	mediaSrc: string;
}

export function computeClipLayouts(
	timelineClips: TimelineClipInstance[],
	timeline: Timeline,
	mediaItems: MediaItem[],
	zoom: number,
): ClipLayoutRect[] {
	const mediaMap = new Map(mediaItems.map((m) => [m.id, m]));
	const layouts: ClipLayoutRect[] = [];

	const grouped = new Map<string, { start: number; end: number }>();
	for (const tc of timeline.clips) {
		const clipDur = (tc.trim.outPoint - tc.trim.inPoint) / getSpeedFromChain(tc.effects);
		const existing = grouped.get(tc.clipInstanceId);
		if (existing) {
			existing.start = Math.min(existing.start, tc.startOnTimeline);
			existing.end = Math.max(existing.end, tc.startOnTimeline + clipDur);
		} else {
			grouped.set(tc.clipInstanceId, {
				start: tc.startOnTimeline,
				end: tc.startOnTimeline + clipDur,
			});
		}
	}

	for (const clip of timelineClips) {
		const media = mediaMap.get(clip.mediaItemId);
		if (!media || media.type === "audio") continue;

		const group = grouped.get(clip.id);
		if (!group) continue;

		const durationSec = group.end - group.start;

		layouts.push({
			clipInstanceId: clip.id,
			mediaItemId: clip.mediaItemId,
			leftPx: group.start * zoom,
			widthPx: durationSec * zoom,
			durationSec,
			startOnTimeline: group.start,
			mediaType: media.type,
			mediaName: media.name,
			mediaSrc: media.src,
		});
	}

	return layouts;
}
