import type { Timeline, TimelineClip, ClipTransition } from "../encoding/types";
import { getSpeedFromChain } from "../video/effects/apply";

export interface ResolvedFrame {
	clip: TimelineClip;
	localTimeSec: number;
}

export interface ResolvedState {
	primary: ResolvedFrame | null;
	secondary: ResolvedFrame | null;
	transitionProgress: number;
	transitionType: ClipTransition | null;
}

function clipDuration(clip: TimelineClip): number {
	const speed = getSpeedFromChain(clip.effects);
	return (clip.trim.outPoint - clip.trim.inPoint) / (speed || 1);
}

function clipEndOnTimeline(clip: TimelineClip): number {
	return clip.startOnTimeline + clipDuration(clip);
}

function toLocalTime(clip: TimelineClip, timelineSec: number): number {
	const speed = getSpeedFromChain(clip.effects);
	const elapsed = timelineSec - clip.startOnTimeline;
	return clip.trim.inPoint + elapsed * speed;
}

export function resolveFrame(
	timeline: Timeline,
	timelineSec: number,
	clipTransitions: Record<string, ClipTransition>,
): ResolvedState {
	const empty: ResolvedState = {
		primary: null,
		secondary: null,
		transitionProgress: 0,
		transitionType: null,
	};

	if (timeline.clips.length === 0 || timelineSec < 0) return empty;

	const clampedTime = Math.min(timelineSec, timeline.durationSeconds);

	for (let i = 0; i < timeline.clips.length; i++) {
		const clip = timeline.clips[i];
		const end = clipEndOnTimeline(clip);

		if (clampedTime >= clip.startOnTimeline && clampedTime < end) {
			const primary: ResolvedFrame = {
				clip,
				localTimeSec: toLocalTime(clip, clampedTime),
			};

			const nextClip = timeline.clips[i + 1];
			if (nextClip) {
				const tr = clipTransitions[nextClip.clipInstanceId];
				if (tr && tr.type !== "none") {
					const trDurSec = tr.durationMs / 1000;
					const overlapStart = nextClip.startOnTimeline - trDurSec;

					if (clampedTime >= overlapStart && clampedTime < nextClip.startOnTimeline + trDurSec) {
						const progress = (clampedTime - overlapStart) / trDurSec;
						return {
							primary,
							secondary: {
								clip: nextClip,
								localTimeSec: toLocalTime(nextClip, clampedTime),
							},
							transitionProgress: Math.max(0, Math.min(1, progress)),
							transitionType: tr,
						};
					}
				}
			}

			return { ...empty, primary };
		}
	}

	const last = timeline.clips[timeline.clips.length - 1];
	if (last && clampedTime >= clipEndOnTimeline(last)) {
		return {
			...empty,
			primary: {
				clip: last,
				localTimeSec: last.trim.outPoint,
			},
		};
	}

	return empty;
}
