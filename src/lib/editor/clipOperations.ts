import { nanoid } from "nanoid";
import type { TimelineClipInstance, SpeedKeyframe } from "../encoding/types";

export function splitClip(
	clip: TimelineClipInstance,
	splitAtSec: number,
): [TimelineClipInstance, TimelineClipInstance] {
	const clamped = Math.max(
		clip.trim.inPoint + 0.001,
		Math.min(splitAtSec, clip.trim.outPoint - 0.001),
	);

	const left: TimelineClipInstance = {
		...clip,
		id: nanoid(),
		trim: { inPoint: clip.trim.inPoint, outPoint: clamped },
	};

	const right: TimelineClipInstance = {
		...clip,
		id: nanoid(),
		trim: { inPoint: clamped, outPoint: clip.trim.outPoint },
	};

	return [left, right];
}

export function duplicateClip(clip: TimelineClipInstance): TimelineClipInstance {
	return {
		...clip,
		id: nanoid(),
		trim: { ...clip.trim },
		effects: { ...clip.effects },
		loopRegions: clip.loopRegions?.map((r) => ({ ...r })),
		speedMap: clip.speedMap?.map((k) => ({ ...k })),
	};
}

export function removeClip(
	clips: TimelineClipInstance[],
	clipId: string,
): TimelineClipInstance[] {
	return clips.filter((c) => c.id !== clipId);
}

export function moveClip(
	clips: TimelineClipInstance[],
	fromIndex: number,
	toIndex: number,
): TimelineClipInstance[] {
	if (fromIndex === toIndex) return clips;
	const result = [...clips];
	const [moved] = result.splice(fromIndex, 1);
	result.splice(toIndex, 0, moved);
	return result;
}

export interface SpeedSegment {
	inPointSec: number;
	outPointSec: number;
	speed: number;
	isFreezeFrame: boolean;
	freezeDurationSec?: number;
}

export function flattenSpeedMap(
	trimInSec: number,
	trimOutSec: number,
	keyframes: SpeedKeyframe[],
	baseSpeed: number,
): SpeedSegment[] {
	if (keyframes.length === 0) {
		return [{
			inPointSec: trimInSec,
			outPointSec: trimOutSec,
			speed: baseSpeed,
			isFreezeFrame: false,
		}];
	}

	const sorted = [...keyframes].sort((a, b) => a.timeMs - b.timeMs);
	const segments: SpeedSegment[] = [];
	const clipDurationMs = (trimOutSec - trimInSec) * 1000;

	for (let i = 0; i < sorted.length; i++) {
		const kf = sorted[i];
		const nextKf = sorted[i + 1];
		const startMs = kf.timeMs;
		const endMs = nextKf ? nextKf.timeMs : clipDurationMs;

		if (startMs >= endMs) continue;

		const inSec = trimInSec + startMs / 1000;
		const outSec = trimInSec + endMs / 1000;

		if (kf.speed === 0) {
			segments.push({
				inPointSec: inSec,
				outPointSec: inSec,
				speed: 0,
				isFreezeFrame: true,
				freezeDurationSec: (endMs - startMs) / 1000,
			});
		} else {
			segments.push({
				inPointSec: inSec,
				outPointSec: outSec,
				speed: kf.speed,
				isFreezeFrame: false,
			});
		}
	}

	if (sorted[0].timeMs > 0) {
		segments.unshift({
			inPointSec: trimInSec,
			outPointSec: trimInSec + sorted[0].timeMs / 1000,
			speed: baseSpeed,
			isFreezeFrame: false,
		});
	}

	return segments;
}
