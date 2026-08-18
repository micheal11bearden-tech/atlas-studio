import type { TrackPatternData, PianoNote } from "../audio/trackConfig";

// ── Constants ─────────────────────────────────────────────────

const PPQ = 480; // ticks per quarter note

// ── Types ─────────────────────────────────────────────────────

export interface FillConfig {
	type: "snareRoll" | "tomCascade" | "buildup" | "breakdown" | "stutterKick";
	length: 1 | 2 | 4; // beats to replace
	intensity: number; // 0-100
	target: "selected" | "all-drums";
}

export interface HumanizeConfig {
	timingJitter: number; // 0-100 → ±0-30ms
	velocityJitter: number; // 0-100 → ±0-20% variation
	driftBias: number; // -100 to +100 → rush vs drag
	seed?: number;
}

export type VariationType =
	| "halftime"
	| "doubletime"
	| "ghostNotes"
	| "stripDown"
	| "invert"
	| "shift"
	| "accent";

export interface VariationConfig {
	type: VariationType;
	density?: number; // 0-100
	shiftAmount?: number; // steps
}

// ── PRNG ──────────────────────────────────────────────────────

/**
 * Returns a seeded xorshift32 PRNG that emits floats in [0, 1).
 */
export function xorshift(seed: number): () => number {
	let state = seed >>> 0 || 1; // ensure non-zero uint32
	return function (): number {
		state ^= state << 13;
		state ^= state >> 17;
		state ^= state << 5;
		state = state >>> 0; // keep as unsigned 32-bit
		return state / 0xffffffff;
	};
}

/**
 * Box-Muller transform: converts two uniform samples to a standard normal.
 */
export function gaussianRandom(rng: () => number): number {
	let u = 0;
	let v = 0;
	// Avoid log(0)
	while (u === 0) u = rng();
	while (v === 0) v = rng();
	return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// ── Helpers ───────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

function clampVelocity(v: number): number {
	return clamp(Math.round(v), 1, 127);
}

function defaultRng(seed?: number): () => number {
	return xorshift(seed ?? (Date.now() & 0xffffffff));
}

function copyPattern(p: TrackPatternData): TrackPatternData {
	return {
		grid: [...p.grid],
		noteGrid: [...p.noteGrid],
		pianoNotes: p.pianoNotes.map((n) => ({ ...n })),
		timingOffsets: p.timingOffsets ? [...p.timingOffsets] : undefined,
	};
}

// ── Humanize ──────────────────────────────────────────────────

/**
 * Applies timing and velocity humanization to a pattern.
 * Returns a NEW TrackPatternData — never mutates input.
 */
export function humanize(
	pattern: TrackPatternData,
	config: HumanizeConfig,
	mode: "rhythm" | "melody",
): TrackPatternData {
	const rng = defaultRng(config.seed);

	if (mode === "rhythm") {
		return humanizeRhythm(pattern, config, rng);
	}
	return humanizeMelody(pattern, config, rng);
}

function humanizeRhythm(
	pattern: TrackPatternData,
	config: HumanizeConfig,
	rng: () => number,
): TrackPatternData {
	const maxTimingMs = (config.timingJitter / 100) * 30; // 0-30ms
	const maxVelPct = (config.velocityJitter / 100) * 0.2; // 0-20%
	const biasMagnitude = (Math.abs(config.driftBias) / 100) * 30; // 0-30ms
	const biasSign = config.driftBias >= 0 ? 1 : -1;

	const newGrid = [...pattern.grid];
	const timingOffsets: number[] = new Array(pattern.grid.length).fill(0);

	for (let i = 0; i < pattern.grid.length; i++) {
		const vel = pattern.grid[i];

		// Timing offset with jitter + bias
		const jitter = gaussianRandom(rng) * maxTimingMs;
		const bias = biasSign * biasMagnitude;
		timingOffsets[i] = clamp(jitter + bias, -30, 30);

		if (vel > 0) {
			// Velocity jitter: ±maxVelPct of current velocity
			const delta = gaussianRandom(rng) * maxVelPct * vel;
			newGrid[i] = clampVelocity(vel + delta);
		}
	}

	return {
		grid: newGrid,
		noteGrid: [...pattern.noteGrid],
		pianoNotes: pattern.pianoNotes.map((n) => ({ ...n })),
		timingOffsets,
	};
}

function humanizeMelody(
	pattern: TrackPatternData,
	config: HumanizeConfig,
	rng: () => number,
): TrackPatternData {
	const maxTimingTicks = (config.timingJitter / 100) * (PPQ / 16); // ±PPQ/16 at max
	const maxVelPct = (config.velocityJitter / 100) * 0.2; // 0-20%

	const newNotes: PianoNote[] = pattern.pianoNotes.map((note) => {
		const timingDelta = Math.round(gaussianRandom(rng) * maxTimingTicks);
		const newStart = Math.max(0, note.start + timingDelta);

		const velDelta = gaussianRandom(rng) * maxVelPct * note.velocity;
		const newVelocity = clampVelocity(note.velocity + velDelta);

		return { ...note, start: newStart, velocity: newVelocity };
	});

	return {
		grid: [...pattern.grid],
		noteGrid: [...pattern.noteGrid],
		pianoNotes: newNotes,
		timingOffsets: pattern.timingOffsets ? [...pattern.timingOffsets] : undefined,
	};
}

// ── Fill Generation ───────────────────────────────────────────

/**
 * Replaces the last N beats of the pattern with a drum fill.
 * Returns a NEW TrackPatternData — never mutates input.
 */
export function generateFill(
	pattern: TrackPatternData,
	config: FillConfig,
	stepCount: number,
): TrackPatternData {
	const result = copyPattern(pattern);
	const stepsPerBeat = stepCount / 4;
	const fillStepCount = config.length * stepsPerBeat;
	const fillStart = stepCount - fillStepCount;
	const intensityFactor = config.intensity / 100;

	switch (config.type) {
		case "snareRoll":
			applySnareRoll(result, fillStart, stepCount, intensityFactor);
			break;
		case "buildup":
			applyBuildup(result, fillStart, stepCount, intensityFactor);
			break;
		case "breakdown":
			applyBreakdown(result, fillStart, stepCount, intensityFactor);
			break;
		case "stutterKick":
			applyStutterKick(result, fillStart, stepCount, intensityFactor);
			break;
		case "tomCascade":
			applyTomCascade(result, fillStart, stepCount, intensityFactor);
			break;
	}

	return result;
}

function applySnareRoll(
	pattern: TrackPatternData,
	fillStart: number,
	stepCount: number,
	intensity: number,
): void {
	const fillLen = stepCount - fillStart;
	for (let i = 0; i < fillLen; i++) {
		const t = fillLen > 1 ? i / (fillLen - 1) : 1;
		const minVel = 40 * intensity;
		const maxVel = 127 * intensity;
		pattern.grid[fillStart + i] = Math.round(clamp(minVel + t * (maxVel - minVel), 1, 127));
	}
}

function applyBuildup(
	pattern: TrackPatternData,
	fillStart: number,
	stepCount: number,
	intensity: number,
): void {
	const fillLen = stepCount - fillStart;
	for (let i = 0; i < fillLen; i++) {
		const t = fillLen > 1 ? i / (fillLen - 1) : 1; // 0 → 1
		// Density increases quadratically toward end
		const densityThreshold = 1 - t * t;
		// Use a deterministic-ish approach: place hits when position is "dense enough"
		const phase = (i / fillLen) * 2 * Math.PI;
		const hit = Math.sin(phase * fillLen) > densityThreshold - 1;
		if (hit || t > 0.75) {
			const vel = Math.round(clamp((0.3 + 0.7 * t) * 127 * intensity, 1, 127));
			pattern.grid[fillStart + i] = vel;
		}
	}
}

function applyBreakdown(
	pattern: TrackPatternData,
	fillStart: number,
	stepCount: number,
	intensity: number,
): void {
	const fillLen = stepCount - fillStart;
	for (let i = 0; i < fillLen; i++) {
		const t = fillLen > 1 ? i / (fillLen - 1) : 1; // 0 → 1
		// Density decreases (inverse of buildup) — fewer hits toward end
		// Keep hit if its position ratio is below survival threshold
		const survivalRate = 1 - t * intensity;
		// Simple deterministic placement: keep hits at early positions
		const keep = i / fillLen < survivalRate;
		if (keep) {
			const vel = Math.round(clamp((1 - 0.5 * t) * 127 * intensity, 1, 127));
			pattern.grid[fillStart + i] = vel;
		} else {
			pattern.grid[fillStart + i] = 0;
		}
	}
}

function applyStutterKick(
	pattern: TrackPatternData,
	fillStart: number,
	stepCount: number,
	intensity: number,
): void {
	// Same as snare roll — every step, velocity ramps up
	applySnareRoll(pattern, fillStart, stepCount, intensity);
}

function applyTomCascade(
	pattern: TrackPatternData,
	fillStart: number,
	stepCount: number,
	intensity: number,
): void {
	const fillLen = stepCount - fillStart;
	const baseNote = pattern.noteGrid[fillStart] ?? 60;
	for (let i = 0; i < fillLen; i++) {
		const t = fillLen > 1 ? i / (fillLen - 1) : 1;
		const vel = Math.round(clamp((0.5 + 0.5 * t) * 127 * intensity, 1, 127));
		pattern.grid[fillStart + i] = vel;
		// Descend MIDI note across the fill
		pattern.noteGrid[fillStart + i] = Math.max(0, baseNote - Math.round(t * (fillLen - 1)));
	}
}

/**
 * Applies a fill across multiple tracks.
 * For tomCascade, distributes fill steps across tracks (each track gets a time slice).
 * For other types, applies generateFill to each track individually.
 */
export function generateMultiTrackFill(
	patterns: Record<string, TrackPatternData>,
	config: FillConfig,
	stepCount: number,
): Record<string, TrackPatternData> {
	const trackIds = Object.keys(patterns);

	if (config.type === "tomCascade" && trackIds.length > 1) {
		const stepsPerBeat = stepCount / 4;
		const fillStepCount = config.length * stepsPerBeat;
		const fillStart = stepCount - fillStepCount;
		const intensityFactor = config.intensity / 100;
		const trackCount = trackIds.length;

		const result: Record<string, TrackPatternData> = {};

		trackIds.forEach((id, trackIdx) => {
			const copy = copyPattern(patterns[id]);
			// Each track gets a contiguous slice of the fill region
			const sliceLen = Math.ceil(fillStepCount / trackCount);
			const sliceStart = fillStart + trackIdx * sliceLen;
			const sliceEnd = Math.min(sliceStart + sliceLen, stepCount);

			for (let i = sliceStart; i < sliceEnd; i++) {
				const t = fillStepCount > 1 ? (i - fillStart) / (fillStepCount - 1) : 1;
				const vel = Math.round(clamp((0.4 + 0.6 * t) * 127 * intensityFactor, 1, 127));
				copy.grid[i] = vel;
			}
			result[id] = copy;
		});

		return result;
	}

	// Default: apply fill to each track individually
	const result: Record<string, TrackPatternData> = {};
	for (const id of trackIds) {
		result[id] = generateFill(patterns[id], config, stepCount);
	}
	return result;
}

// ── Pattern Variations ────────────────────────────────────────

/**
 * Generates a pattern variation.
 * Returns a NEW TrackPatternData — never mutates input.
 */
export function generateVariation(
	pattern: TrackPatternData,
	config: VariationConfig,
	stepCount: number,
): TrackPatternData {
	const result = copyPattern(pattern);

	switch (config.type) {
		case "halftime":
			applyHalftime(result, stepCount);
			break;
		case "doubletime":
			applyDoubletime(result, stepCount);
			break;
		case "ghostNotes":
			applyGhostNotes(result, stepCount, config.density ?? 50);
			break;
		case "stripDown":
			applyStripDown(result, stepCount, config.density ?? 50);
			break;
		case "invert":
			applyInvert(result, stepCount);
			break;
		case "shift":
			applyShift(result, stepCount, config.shiftAmount ?? 1);
			break;
		case "accent":
			applyAccent(result, stepCount);
			break;
	}

	return result;
}

function applyHalftime(pattern: TrackPatternData, stepCount: number): void {
	for (let i = 0; i < stepCount; i++) {
		if (i % 2 === 1) {
			pattern.grid[i] = 0;
		}
	}
}

function applyDoubletime(pattern: TrackPatternData, stepCount: number): void {
	// Find pairs of adjacent hits and interpolate a midpoint hit
	const original = [...pattern.grid];
	for (let i = 0; i < stepCount - 1; i++) {
		if (original[i] > 0) {
			// Find next hit
			for (let j = i + 1; j < stepCount; j++) {
				if (original[j] > 0) {
					// Place interpolated hit at midpoint
					const mid = Math.round((i + j) / 2);
					if (mid !== i && mid !== j && pattern.grid[mid] === 0) {
						pattern.grid[mid] = Math.round((original[i] + original[j]) / 2 * 0.7);
					}
					break;
				}
			}
		}
	}
}

function applyGhostNotes(
	pattern: TrackPatternData,
	stepCount: number,
	density: number,
): void {
	// Add ghost notes on off-beat (odd) empty steps
	const survivalRate = density / 100;
	const rng = xorshift(0xdeadbeef);

	for (let i = 0; i < stepCount; i++) {
		// Only add ghosts on off-beat steps that are currently empty
		if (i % 2 === 1 && pattern.grid[i] === 0) {
			if (rng() < survivalRate) {
				// Ghost velocity: 20-50
				const vel = Math.round(20 + rng() * 30);
				pattern.grid[i] = clamp(vel, 20, 50);
			}
		}
	}
}

function applyStripDown(
	pattern: TrackPatternData,
	stepCount: number,
	density: number,
): void {
	const survivalRate = density / 100;

	if (survivalRate <= 0) {
		// Remove all hits
		for (let i = 0; i < stepCount; i++) {
			pattern.grid[i] = 0;
		}
		return;
	}

	if (survivalRate >= 1) {
		// Keep all hits unchanged
		return;
	}

	// Use deterministic seeded removal: evenly space removals
	// Convert to sorted indices of active steps
	const activeIndices: number[] = [];
	for (let i = 0; i < stepCount; i++) {
		if (pattern.grid[i] > 0) activeIndices.push(i);
	}

	const targetKeep = Math.round(activeIndices.length * survivalRate);
	// Keep evenly-spaced subset
	const toKeep = new Set<number>();
	for (let k = 0; k < targetKeep; k++) {
		const idx = Math.round((k / (targetKeep - 1 || 1)) * (activeIndices.length - 1));
		toKeep.add(activeIndices[idx]);
	}

	for (const stepIdx of activeIndices) {
		if (!toKeep.has(stepIdx)) {
			pattern.grid[stepIdx] = 0;
		}
	}
}

function applyInvert(pattern: TrackPatternData, stepCount: number): void {
	const activeVelocities: number[] = [];
	for (let i = 0; i < stepCount; i++) {
		if (pattern.grid[i] > 0) activeVelocities.push(pattern.grid[i]);
	}

	const avgVel =
		activeVelocities.length > 0
			? Math.round(activeVelocities.reduce((a, b) => a + b, 0) / activeVelocities.length)
			: 80; // default if all silent

	for (let i = 0; i < stepCount; i++) {
		if (pattern.grid[i] > 0) {
			pattern.grid[i] = 0;
		} else {
			pattern.grid[i] = avgVel;
		}
	}
}

function applyShift(pattern: TrackPatternData, stepCount: number, shiftAmount: number): void {
	const len = stepCount;
	// Normalize shiftAmount to [0, len)
	const shift = ((shiftAmount % len) + len) % len;
	if (shift === 0) return;

	const origGrid = [...pattern.grid];
	const origNoteGrid = [...pattern.noteGrid];

	for (let i = 0; i < len; i++) {
		const dest = (i + shift) % len;
		pattern.grid[dest] = origGrid[i];
		pattern.noteGrid[dest] = origNoteGrid[i];
	}
}

function applyAccent(pattern: TrackPatternData, stepCount: number): void {
	for (let i = 0; i < stepCount; i++) {
		if (pattern.grid[i] === 0) continue;
		const vel = pattern.grid[i];
		if (i % 4 === 0) {
			// Downbeat: +20%
			pattern.grid[i] = clamp(Math.round(vel * 1.2), 1, 127);
		} else if (i % 4 === 2) {
			// Upbeat: -15%
			pattern.grid[i] = clamp(Math.round(vel * 0.85), 1, 127);
		}
		// Other positions unchanged
	}
}
