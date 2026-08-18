import { describe, it, expect } from "vitest";
import {
	xorshift,
	gaussianRandom,
	humanize,
	generateFill,
	generateMultiTrackFill,
	generateVariation,
	type FillConfig,
	type HumanizeConfig,
	type VariationConfig,
} from "./fillGenerator";
import type { TrackPatternData } from "../audio/trackConfig";

// ── Helper ───────────────────────────────────────────────────

function makePattern(grid: number[]): TrackPatternData {
	return {
		grid: [...grid],
		noteGrid: grid.map((_, i) => 36 + i),
		pianoNotes: [],
	};
}

// ── xorshift ─────────────────────────────────────────────────

describe("xorshift", () => {
	it("returns a function that produces values in [0, 1)", () => {
		const rng = xorshift(42);
		for (let i = 0; i < 20; i++) {
			const v = rng();
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(1);
		}
	});

	it("is deterministic for the same seed", () => {
		const rng1 = xorshift(12345);
		const rng2 = xorshift(12345);
		for (let i = 0; i < 50; i++) {
			expect(rng1()).toBe(rng2());
		}
	});

	it("produces different sequences for different seeds", () => {
		const rng1 = xorshift(1);
		const rng2 = xorshift(2);
		const seq1 = Array.from({ length: 10 }, () => rng1());
		const seq2 = Array.from({ length: 10 }, () => rng2());
		expect(seq1).not.toEqual(seq2);
	});
});

// ── gaussianRandom ───────────────────────────────────────────

describe("gaussianRandom", () => {
	it("returns a finite number", () => {
		const rng = xorshift(99);
		for (let i = 0; i < 20; i++) {
			expect(Number.isFinite(gaussianRandom(rng))).toBe(true);
		}
	});

	it("has mean near 0 over many samples", () => {
		const rng = xorshift(77);
		const samples = Array.from({ length: 2000 }, () => gaussianRandom(rng));
		const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
		expect(Math.abs(mean)).toBeLessThan(0.15);
	});

	it("is deterministic for the same rng state", () => {
		const rng1 = xorshift(55);
		const rng2 = xorshift(55);
		for (let i = 0; i < 20; i++) {
			expect(gaussianRandom(rng1)).toBe(gaussianRandom(rng2));
		}
	});
});

// ── humanize (rhythm) ────────────────────────────────────────

describe("humanize — rhythm mode", () => {
	const config: HumanizeConfig = {
		timingJitter: 50,
		velocityJitter: 50,
		driftBias: 0,
		seed: 1,
	};

	it("returns a new object (does not mutate input)", () => {
		const original = makePattern([0, 100, 0, 100]);
		const result = humanize(original, config, "rhythm");
		expect(result).not.toBe(original);
		expect(result.grid).not.toBe(original.grid);
	});

	it("preserves grid length", () => {
		const pattern = makePattern(new Array(16).fill(0).map((_, i) => (i % 4 === 0 ? 100 : 0)));
		const result = humanize(pattern, config, "rhythm");
		expect(result.grid.length).toBe(16);
	});

	it("does not change zero-velocity steps", () => {
		const pattern = makePattern([0, 100, 0, 80, 0]);
		const result = humanize(pattern, config, "rhythm");
		expect(result.grid[0]).toBe(0);
		expect(result.grid[2]).toBe(0);
		expect(result.grid[4]).toBe(0);
	});

	it("produces timingOffsets array of same length as grid", () => {
		const pattern = makePattern([100, 0, 80, 0]);
		const result = humanize(pattern, config, "rhythm");
		expect(result.timingOffsets).toBeDefined();
		expect(result.timingOffsets!.length).toBe(4);
	});

	it("clamps velocity to 1-127 on active steps", () => {
		// Use extreme velocity jitter with low velocity to test floor clamping
		const extremeConfig: HumanizeConfig = { timingJitter: 100, velocityJitter: 100, driftBias: 0, seed: 2 };
		const pattern = makePattern(new Array(16).fill(10));
		const result = humanize(pattern, extremeConfig, "rhythm");
		for (const v of result.grid) {
			if (v > 0) {
				expect(v).toBeGreaterThanOrEqual(1);
				expect(v).toBeLessThanOrEqual(127);
			}
		}
	});

	it("timing offsets are within ±30ms", () => {
		const pattern = makePattern(new Array(16).fill(100));
		const result = humanize(pattern, config, "rhythm");
		for (const t of result.timingOffsets!) {
			expect(t).toBeGreaterThanOrEqual(-30);
			expect(t).toBeLessThanOrEqual(30);
		}
	});

	it("positive driftBias shifts average timing positive", () => {
		const biasConfig: HumanizeConfig = { timingJitter: 30, velocityJitter: 0, driftBias: 100, seed: 5 };
		const pattern = makePattern(new Array(32).fill(100));
		const result = humanize(pattern, biasConfig, "rhythm");
		const avg = result.timingOffsets!.reduce((a, b) => a + b, 0) / result.timingOffsets!.length;
		expect(avg).toBeGreaterThan(0);
	});

	it("negative driftBias shifts average timing negative", () => {
		const biasConfig: HumanizeConfig = { timingJitter: 30, velocityJitter: 0, driftBias: -100, seed: 5 };
		const pattern = makePattern(new Array(32).fill(100));
		const result = humanize(pattern, biasConfig, "rhythm");
		const avg = result.timingOffsets!.reduce((a, b) => a + b, 0) / result.timingOffsets!.length;
		expect(avg).toBeLessThan(0);
	});
});

// ── humanize (melody) ────────────────────────────────────────

describe("humanize — melody mode", () => {
	it("shifts piano note starts", () => {
		const config: HumanizeConfig = { timingJitter: 100, velocityJitter: 0, driftBias: 0, seed: 3 };
		const pattern: TrackPatternData = {
			grid: [0],
			noteGrid: [60],
			pianoNotes: [
				{ id: "n1", pitch: 60, start: 480, duration: 120, velocity: 80 },
				{ id: "n2", pitch: 64, start: 960, duration: 120, velocity: 90 },
			],
		};
		const result = humanize(pattern, config, "melody");
		// At least one note should have a shifted start
		const anyShifted = result.pianoNotes.some((n, i) => n.start !== pattern.pianoNotes[i].start);
		expect(anyShifted).toBe(true);
	});

	it("varies piano note velocities", () => {
		const config: HumanizeConfig = { timingJitter: 0, velocityJitter: 100, driftBias: 0, seed: 4 };
		const pattern: TrackPatternData = {
			grid: [0],
			noteGrid: [60],
			pianoNotes: Array.from({ length: 10 }, (_, i) => ({
				id: `n${i}`,
				pitch: 60,
				start: i * 120,
				duration: 60,
				velocity: 80,
			})),
		};
		const result = humanize(pattern, config, "melody");
		const anyChanged = result.pianoNotes.some((n, i) => n.velocity !== pattern.pianoNotes[i].velocity);
		expect(anyChanged).toBe(true);
	});

	it("clamps note start to >= 0", () => {
		const config: HumanizeConfig = { timingJitter: 100, velocityJitter: 0, driftBias: -100, seed: 7 };
		const pattern: TrackPatternData = {
			grid: [0],
			noteGrid: [60],
			pianoNotes: [{ id: "n1", pitch: 60, start: 0, duration: 120, velocity: 80 }],
		};
		const result = humanize(pattern, config, "melody");
		for (const n of result.pianoNotes) {
			expect(n.start).toBeGreaterThanOrEqual(0);
		}
	});

	it("clamps note velocity to 1-127", () => {
		const config: HumanizeConfig = { timingJitter: 0, velocityJitter: 100, driftBias: 0, seed: 8 };
		const pattern: TrackPatternData = {
			grid: [0],
			noteGrid: [60],
			pianoNotes: Array.from({ length: 20 }, (_, i) => ({
				id: `n${i}`,
				pitch: 60,
				start: i * 60,
				duration: 30,
				velocity: 5,
			})),
		};
		const result = humanize(pattern, config, "melody");
		for (const n of result.pianoNotes) {
			expect(n.velocity).toBeGreaterThanOrEqual(1);
			expect(n.velocity).toBeLessThanOrEqual(127);
		}
	});

	it("does not mutate original notes", () => {
		const config: HumanizeConfig = { timingJitter: 50, velocityJitter: 50, driftBias: 0, seed: 9 };
		const originalStart = 480;
		const pattern: TrackPatternData = {
			grid: [0],
			noteGrid: [60],
			pianoNotes: [{ id: "n1", pitch: 60, start: originalStart, duration: 120, velocity: 80 }],
		};
		humanize(pattern, config, "melody");
		expect(pattern.pianoNotes[0].start).toBe(originalStart);
	});
});

// ── generateFill — snareRoll ──────────────────────────────────

describe("generateFill — snareRoll", () => {
	const config: FillConfig = { type: "snareRoll", length: 1, intensity: 100, target: "selected" };

	it("returns a new pattern (does not mutate input)", () => {
		const pattern = makePattern(new Array(16).fill(0));
		const result = generateFill(pattern, config, 16);
		expect(result).not.toBe(pattern);
	});

	it("fills last N steps with hits", () => {
		const pattern = makePattern(new Array(16).fill(0));
		const result = generateFill(pattern, config, 16);
		// Last 4 steps (1 beat of 16 steps) should all be active
		for (let i = 12; i < 16; i++) {
			expect(result.grid[i]).toBeGreaterThan(0);
		}
	});

	it("preserves steps before fill region", () => {
		const grid = new Array(16).fill(0);
		grid[0] = 100;
		grid[4] = 80;
		const pattern = makePattern(grid);
		const result = generateFill(pattern, config, 16);
		expect(result.grid[0]).toBe(100);
		expect(result.grid[4]).toBe(80);
	});

	it("produces increasing velocity in fill region", () => {
		const pattern = makePattern(new Array(16).fill(0));
		const result = generateFill(pattern, config, 16);
		const fillStart = 12;
		// Last step should have higher or equal velocity than first fill step
		expect(result.grid[15]).toBeGreaterThanOrEqual(result.grid[fillStart]);
	});

	it("respects 2-beat length", () => {
		const config2: FillConfig = { type: "snareRoll", length: 2, intensity: 80, target: "selected" };
		const pattern = makePattern(new Array(16).fill(0));
		const result = generateFill(pattern, config2, 16);
		// Last 8 steps should be active
		for (let i = 8; i < 16; i++) {
			expect(result.grid[i]).toBeGreaterThan(0);
		}
		// First 8 steps unchanged
		for (let i = 0; i < 8; i++) {
			expect(result.grid[i]).toBe(0);
		}
	});
});

// ── generateFill — breakdown ──────────────────────────────────

describe("generateFill — breakdown", () => {
	it("fills last N steps, progressively removing hits", () => {
		// Start with a fully active pattern
		const grid = new Array(16).fill(100);
		const pattern = makePattern(grid);
		const config: FillConfig = { type: "breakdown", length: 4, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		// The fill region should exist (full 16 steps = 4 beats)
		// Last step should have fewer or equal hits than early fill steps
		// (breakdown strips progressively — more empty at end)
		const fillRegion = result.grid.slice(0);
		// At least one step in second half should be 0 (stripped)
		const lastHalf = fillRegion.slice(8);
		const hasStripped = lastHalf.some((v) => v === 0);
		expect(hasStripped).toBe(true);
	});
});

// ── generateFill — stutterKick ────────────────────────────────

describe("generateFill — stutterKick", () => {
	it("fills last N steps with rapid hits", () => {
		const pattern = makePattern(new Array(16).fill(0));
		const config: FillConfig = { type: "stutterKick", length: 1, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		for (let i = 12; i < 16; i++) {
			expect(result.grid[i]).toBeGreaterThan(0);
		}
	});

	it("velocity ramps upward in fill region", () => {
		const pattern = makePattern(new Array(16).fill(0));
		const config: FillConfig = { type: "stutterKick", length: 2, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		expect(result.grid[15]).toBeGreaterThanOrEqual(result.grid[8]);
	});
});

// ── generateFill — buildup ────────────────────────────────────

describe("generateFill — buildup", () => {
	it("increases density toward end of fill region", () => {
		const pattern = makePattern(new Array(16).fill(0));
		const config: FillConfig = { type: "buildup", length: 4, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		const firstQuarter = result.grid.slice(0, 4).filter((v) => v > 0).length;
		const lastQuarter = result.grid.slice(12).filter((v) => v > 0).length;
		// Last quarter should be more dense than first
		expect(lastQuarter).toBeGreaterThanOrEqual(firstQuarter);
	});
});

// ── generateFill — tomCascade ─────────────────────────────────

describe("generateFill — tomCascade", () => {
	it("fills last N steps and decrements noteGrid values", () => {
		const pattern = makePattern(new Array(16).fill(0));
		pattern.noteGrid = new Array(16).fill(60);
		const config: FillConfig = { type: "tomCascade", length: 1, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		const fillNotes = result.noteGrid.slice(12);
		// noteGrid should vary (descend) across fill region
		const allSame = fillNotes.every((n) => n === fillNotes[0]);
		expect(allSame).toBe(false);
	});
});

// ── generateMultiTrackFill ────────────────────────────────────

describe("generateMultiTrackFill", () => {
	it("returns new patterns for all tracks", () => {
		const patterns: Record<string, TrackPatternData> = {
			kick: makePattern(new Array(16).fill(0)),
			snare: makePattern(new Array(16).fill(0)),
		};
		const config: FillConfig = { type: "snareRoll", length: 1, intensity: 80, target: "all-drums" };
		const result = generateMultiTrackFill(patterns, config, 16);
		expect(result).not.toBe(patterns);
		expect(Object.keys(result)).toEqual(["kick", "snare"]);
	});

	it("tomCascade distributes fill steps across tracks", () => {
		const patterns: Record<string, TrackPatternData> = {
			t1: makePattern(new Array(16).fill(0)),
			t2: makePattern(new Array(16).fill(0)),
			t3: makePattern(new Array(16).fill(0)),
		};
		const config: FillConfig = { type: "tomCascade", length: 1, intensity: 100, target: "all-drums" };
		const result = generateMultiTrackFill(patterns, config, 16);
		// Each track should have some activity in fill region, distributed
		const t1Active = result.t1.grid.slice(12).some((v) => v > 0);
		const t2Active = result.t2.grid.slice(12).some((v) => v > 0);
		const t3Active = result.t3.grid.slice(12).some((v) => v > 0);
		expect(t1Active || t2Active || t3Active).toBe(true);
	});

	it("non-tomCascade applies fill to each track individually", () => {
		const patterns: Record<string, TrackPatternData> = {
			a: makePattern(new Array(16).fill(0)),
			b: makePattern(new Array(16).fill(0)),
		};
		const config: FillConfig = { type: "stutterKick", length: 1, intensity: 100, target: "all-drums" };
		const result = generateMultiTrackFill(patterns, config, 16);
		// Both tracks should have hits in last 4 steps
		for (let i = 12; i < 16; i++) {
			expect(result.a.grid[i]).toBeGreaterThan(0);
			expect(result.b.grid[i]).toBeGreaterThan(0);
		}
	});
});

// ── generateVariation — halftime ──────────────────────────────

describe("generateVariation — halftime", () => {
	it("zeroes out odd-indexed steps", () => {
		const pattern = makePattern(new Array(16).fill(100));
		const config: VariationConfig = { type: "halftime" };
		const result = generateVariation(pattern, config, 16);
		for (let i = 0; i < 16; i++) {
			if (i % 2 === 1) {
				expect(result.grid[i]).toBe(0);
			} else {
				expect(result.grid[i]).toBe(100);
			}
		}
	});

	it("does not mutate input", () => {
		const pattern = makePattern(new Array(16).fill(100));
		generateVariation(pattern, { type: "halftime" }, 16);
		expect(pattern.grid.every((v) => v === 100)).toBe(true);
	});
});

// ── generateVariation — ghostNotes ───────────────────────────

describe("generateVariation — ghostNotes", () => {
	it("adds low-velocity hits on off-beat empty steps", () => {
		// Pattern with only downbeats active
		const grid = new Array(16).fill(0);
		grid[0] = 100;
		grid[4] = 100;
		grid[8] = 100;
		grid[12] = 100;
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "ghostNotes", density: 80 };
		const result = generateVariation(pattern, config, 16);
		// Off-beat steps that were 0 should have some ghost notes added
		const ghostsAdded = result.grid.some((v, i) => grid[i] === 0 && v > 0 && v < 60);
		expect(ghostsAdded).toBe(true);
	});

	it("ghost velocities are in low range (20-50)", () => {
		const grid = new Array(16).fill(0);
		grid[0] = 100;
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "ghostNotes", density: 100 };
		const result = generateVariation(pattern, config, 16);
		for (let i = 0; i < 16; i++) {
			if (grid[i] === 0 && result.grid[i] > 0) {
				expect(result.grid[i]).toBeGreaterThanOrEqual(20);
				expect(result.grid[i]).toBeLessThanOrEqual(50);
			}
		}
	});
});

// ── generateVariation — shift ─────────────────────────────────

describe("generateVariation — shift", () => {
	it("circular-shifts grid by shiftAmount", () => {
		const grid = [100, 0, 0, 0, 80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "shift", shiftAmount: 1 };
		const result = generateVariation(pattern, config, 16);
		// Each element should be at (original_index + 1) % 16
		for (let i = 0; i < 16; i++) {
			expect(result.grid[(i + 1) % 16]).toBe(grid[i]);
		}
	});

	it("shift by 0 produces same grid", () => {
		const grid = [100, 0, 80, 0, 60, 0, 0, 0];
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "shift", shiftAmount: 0 };
		const result = generateVariation(pattern, config, 8);
		expect(result.grid).toEqual(grid);
	});

	it("shift wraps around correctly with negative shift", () => {
		const grid = [0, 100, 0, 0];
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "shift", shiftAmount: -1 };
		const result = generateVariation(pattern, config, 4);
		expect(result.grid[0]).toBe(100);
	});
});

// ── generateVariation — invert ────────────────────────────────

describe("generateVariation — invert", () => {
	it("swaps hits and rests", () => {
		const grid = [100, 0, 80, 0, 60, 0, 0, 0];
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "invert" };
		const result = generateVariation(pattern, config, 8);
		// Original hits become 0
		expect(result.grid[0]).toBe(0);
		expect(result.grid[2]).toBe(0);
		expect(result.grid[4]).toBe(0);
		// Original rests get filled
		expect(result.grid[1]).toBeGreaterThan(0);
		expect(result.grid[3]).toBeGreaterThan(0);
	});

	it("rests get average velocity of active steps", () => {
		const grid = [100, 0, 60, 0];
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "invert" };
		const result = generateVariation(pattern, config, 4);
		// Average of 100 and 60 = 80
		expect(result.grid[1]).toBe(80);
		expect(result.grid[3]).toBe(80);
	});

	it("all-rest pattern inverted with default velocity", () => {
		const pattern = makePattern([0, 0, 0, 0]);
		const config: VariationConfig = { type: "invert" };
		const result = generateVariation(pattern, config, 4);
		for (const v of result.grid) {
			expect(v).toBeGreaterThan(0);
		}
	});
});

// ── generateVariation — accent ────────────────────────────────

describe("generateVariation — accent", () => {
	it("boosts every 4th step (downbeats)", () => {
		const grid = new Array(16).fill(80);
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "accent" };
		const result = generateVariation(pattern, config, 16);
		// Downbeats (0, 4, 8, 12) should be boosted by +20%
		expect(result.grid[0]).toBeCloseTo(Math.min(127, Math.round(80 * 1.2)), 0);
		expect(result.grid[4]).toBeCloseTo(Math.min(127, Math.round(80 * 1.2)), 0);
	});

	it("softens upbeats (index % 4 === 2)", () => {
		const grid = new Array(16).fill(80);
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "accent" };
		const result = generateVariation(pattern, config, 16);
		// Upbeats (2, 6, 10, 14) should be reduced by -15%
		expect(result.grid[2]).toBeCloseTo(Math.max(1, Math.round(80 * 0.85)), 0);
	});

	it("does not modify silent steps", () => {
		const grid = new Array(16).fill(0);
		grid[0] = 80;
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "accent" };
		const result = generateVariation(pattern, config, 16);
		// Step 4 is silent, accent should not activate it
		expect(result.grid[4]).toBe(0);
	});
});

// ── generateVariation — stripDown ────────────────────────────

describe("generateVariation — stripDown", () => {
	it("removes some hits (density controls survival rate)", () => {
		const pattern = makePattern(new Array(16).fill(100));
		// density=0 means nothing survives
		const config: VariationConfig = { type: "stripDown", density: 0 };
		const result = generateVariation(pattern, config, 16);
		expect(result.grid.every((v) => v === 0)).toBe(true);
	});

	it("density=100 keeps all hits", () => {
		const pattern = makePattern(new Array(16).fill(100));
		const config: VariationConfig = { type: "stripDown", density: 100 };
		const result = generateVariation(pattern, config, 16);
		// All hits should survive
		expect(result.grid.every((v) => v === 100)).toBe(true);
	});

	it("partial density removes some but not all", () => {
		const pattern = makePattern(new Array(32).fill(100));
		const config: VariationConfig = { type: "stripDown", density: 50 };
		const result = generateVariation(pattern, config, 32);
		const activeCount = result.grid.filter((v) => v > 0).length;
		expect(activeCount).toBeGreaterThan(0);
		expect(activeCount).toBeLessThan(32);
	});
});

// ── generateVariation — doubletime ───────────────────────────

describe("generateVariation — doubletime", () => {
	it("interpolates hits between existing steps at ~70% velocity", () => {
		// Hits on every 4th step
		const grid = new Array(16).fill(0);
		grid[0] = 100;
		grid[4] = 100;
		grid[8] = 100;
		grid[12] = 100;
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "doubletime" };
		const result = generateVariation(pattern, config, 16);
		// Interpolated steps (midpoints) should have ~70 velocity
		expect(result.grid[2]).toBeCloseTo(70, 0);
		expect(result.grid[6]).toBeCloseTo(70, 0);
	});

	it("preserves existing hits", () => {
		const grid = [100, 0, 0, 0, 80, 0, 0, 0];
		const pattern = makePattern(grid);
		const config: VariationConfig = { type: "doubletime" };
		const result = generateVariation(pattern, config, 8);
		expect(result.grid[0]).toBe(100);
		expect(result.grid[4]).toBe(80);
	});
});
