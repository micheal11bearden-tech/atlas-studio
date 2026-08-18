import type { Track } from "./types";
import type { MediaItem } from "../../../components/MediaPool";
import { getSpeedFromChain } from "../effects/apply";
import { isVideoTrack } from "./types";

export interface ComposedTimelineClip {
	id: string;
	clipInstanceId: string;
	mediaItemId: string;
	trim: { inPoint: number; outPoint: number };
	effects: import("../effects/types").EffectInstance[];
	startOnTimeline: number;
	trackIndex: number;
}

export interface ComposedTimeline {
	clips: ComposedTimelineClip[];
	durationSeconds: number;
}

export function composeTimeline(
	tracks: Track[],
	mediaItems: MediaItem[],
	_clipDurations: Record<string, number>,
): ComposedTimeline {
	const mediaSet = new Set(mediaItems.map((m) => m.id));
	const composed: ComposedTimelineClip[] = [];
	let maxEnd = 0;

	for (let ti = 0; ti < tracks.length; ti++) {
		const track = tracks[ti];
		if (!track.visible) continue;
		if (!isVideoTrack(track)) continue;

		for (const clip of track.clips) {
			if (!mediaSet.has(clip.mediaItemId)) continue;

			const speed = getSpeedFromChain(clip.effects);
			const durSec = (clip.trim.outPoint - clip.trim.inPoint) / (speed || 1);
			const startSec = clip.startMs / 1000;

			composed.push({
				id: `tc-${clip.id}`,
				clipInstanceId: clip.id,
				mediaItemId: clip.mediaItemId,
				trim: clip.trim,
				effects: clip.effects,
				startOnTimeline: startSec,
				trackIndex: ti,
			});

			const endSec = startSec + durSec;
			if (endSec > maxEnd) maxEnd = endSec;
		}
	}

	composed.sort((a, b) => a.startOnTimeline - b.startOnTimeline || a.trackIndex - b.trackIndex);

	return { clips: composed, durationSeconds: maxEnd };
}
