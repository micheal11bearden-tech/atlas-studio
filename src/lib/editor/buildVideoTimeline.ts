import { nanoid } from "nanoid";
import type { MediaItem } from "../../components/MediaPool";
import type { Timeline, TimelineClip, TimelineClipInstance, ClipEffects } from "../encoding/types";
import { DEFAULT_EFFECTS } from "../encoding/types";
import type { EffectInstance } from "../video/effects/types";

function clipEffectsToChain(fx: ClipEffects): EffectInstance[] {
	const chain: EffectInstance[] = [];
	if (fx.brightness !== DEFAULT_EFFECTS.brightness) {
		chain.push({ id: nanoid(8), type: "brightness", params: { amount: fx.brightness }, enabled: true });
	}
	if (fx.contrast !== DEFAULT_EFFECTS.contrast) {
		chain.push({ id: nanoid(8), type: "contrast", params: { amount: fx.contrast }, enabled: true });
	}
	if (fx.saturation !== DEFAULT_EFFECTS.saturation) {
		chain.push({ id: nanoid(8), type: "saturation", params: { amount: fx.saturation }, enabled: true });
	}
	if (fx.speed !== DEFAULT_EFFECTS.speed) {
		chain.push({ id: nanoid(8), type: "speed", params: { amount: fx.speed }, enabled: true });
	}
	return chain;
}

function expandLoopRegions(clip: TimelineClipInstance): { trim: { inPoint: number; outPoint: number }; id: string }[] {
	const regions = clip.loopRegions;
	if (!regions || regions.length === 0) {
		return [{ trim: clip.trim, id: clip.id }];
	}

	const sorted = [...regions].sort((a, b) => a.inPointMs - b.inPointMs);
	const segments: { trim: { inPoint: number; outPoint: number }; id: string }[] = [];
	let cursor = clip.trim.inPoint;

	for (const region of sorted) {
		const regionInSec = clip.trim.inPoint + region.inPointMs / 1000;
		const regionOutSec = clip.trim.inPoint + region.outPointMs / 1000;

		if (regionInSec > cursor) {
			segments.push({
				trim: { inPoint: cursor, outPoint: regionInSec },
				id: `${clip.id}-pre${segments.length}`,
			});
		}

		for (let r = 0; r < region.repeatCount; r++) {
			segments.push({
				trim: { inPoint: regionInSec, outPoint: regionOutSec },
				id: `${clip.id}-loop${segments.length}`,
			});
		}

		cursor = regionOutSec;
	}

	if (cursor < clip.trim.outPoint) {
		segments.push({
			trim: { inPoint: cursor, outPoint: clip.trim.outPoint },
			id: `${clip.id}-tail`,
		});
	}

	return segments;
}

export function buildVideoTimeline(
	clips: TimelineClipInstance[],
	mediaItems: MediaItem[],
	_clipDurations: Record<string, number>,
): Timeline {
	const mediaMap = new Map(mediaItems.map((m) => [m.id, m]));
	const timelineClips: TimelineClip[] = [];
	let offset = 0;

	for (const clip of clips) {
		const media = mediaMap.get(clip.mediaItemId);
		if (!media || media.type === "audio") continue;

		const repeatCount = Math.max(1, clip.loopCount);

		for (let rep = 0; rep < repeatCount; rep++) {
			const segments = expandLoopRegions(clip);

			for (const seg of segments) {
				const segDuration = (seg.trim.outPoint - seg.trim.inPoint) / clip.effects.speed;
				const segId = repeatCount > 1 ? `${seg.id}-r${rep}` : seg.id;

				timelineClips.push({
					id: `clip-${segId}`,
					clipInstanceId: clip.id,
					mediaItemId: clip.mediaItemId,
					trim: seg.trim,
					effects: clipEffectsToChain(clip.effects),
					startOnTimeline: offset,
				});
				offset += segDuration;
			}
		}
	}

	return { clips: timelineClips, durationSeconds: offset };
}
