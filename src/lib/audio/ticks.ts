export const PPQ = 480;

export const SNAP_VALUES = [
	"1/1", "1/2", "1/4", "1/8", "1/16", "1/32",
	"1/4T", "1/8T", "1/16T",
	"none",
] as const;

export type SnapValue = (typeof SNAP_VALUES)[number];

const SNAP_TICKS: Record<SnapValue, number> = {
	"1/1": PPQ * 4,
	"1/2": PPQ * 2,
	"1/4": PPQ,
	"1/8": PPQ / 2,
	"1/16": PPQ / 4,
	"1/32": PPQ / 8,
	"1/4T": PPQ / 1.5,
	"1/8T": PPQ / 3,
	"1/16T": PPQ / 6,
	"none": 1,
};

export function ticksPerStep(stepCount: 16 | 32 | 64): number {
	const beatsPerPattern = stepCount / 4;
	return (PPQ * beatsPerPattern) / stepCount;
}

export function tickToBeat(tick: number): number {
	return tick / PPQ;
}

export function beatToTick(beat: number): number {
	return Math.round(beat * PPQ);
}

export function stepToTick(step: number, stepCount: 16 | 32 | 64): number {
	return step * ticksPerStep(stepCount);
}

export function tickToStep(tick: number, stepCount: 16 | 32 | 64): number {
	return Math.round(tick / ticksPerStep(stepCount));
}

export function snapTick(tick: number, snap: SnapValue): number {
	if (snap === "none") return tick;
	const grid = SNAP_TICKS[snap];
	return Math.round(tick / grid) * grid;
}

export function patternTicks(stepCount: 16 | 32 | 64): number {
	return stepCount * ticksPerStep(stepCount);
}

export function tickToSeconds(tick: number, bpm: number): number {
	return (tick / PPQ) * (60 / bpm);
}

export function secondsToTick(seconds: number, bpm: number): number {
	return Math.round((seconds * bpm * PPQ) / 60);
}
