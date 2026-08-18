import { describe, it, expect } from "vitest";
import {
	generateBeatGrid,
	detectBeats,
	snapCutsToBeats,
	suggestCutPoints,
	estimateBpm,
} from "./beatSync";

// ── generateBeatGrid ──────────────────────────────────────

describe("generateBeatGrid", () => {
	it("generates correct beats at 120 BPM for 2 seconds", () => {
		const beats = generateBeatGrid(120, 2);
		// 120 BPM → interval = 0.5s → [0, 0.5, 1.0, 1.5, 2.0]
		expect(beats).toHaveLength(5);
		expect(beats[0]).toBeCloseTo(0, 5);
		expect(beats[1]).toBeCloseTo(0.5, 5);
		expect(beats[2]).toBeCloseTo(1.0, 5);
		expect(beats[3]).toBeCloseTo(1.5, 5);
		expect(beats[4]).toBeCloseTo(2.0, 5);
	});

	it("generates correct beats at 60 BPM for 3 seconds", () => {
		const beats = generateBeatGrid(60, 3);
		// 60 BPM → interval = 1s → [0, 1, 2, 3]
		expect(beats).toHaveLength(4);
		expect(beats[0]).toBeCloseTo(0, 5);
		expect(beats[1]).toBeCloseTo(1, 5);
		expect(beats[2]).toBeCloseTo(2, 5);
		expect(beats[3]).toBeCloseTo(3, 5);
	});

	it("starts from offset when provided", () => {
		const beats = generateBeatGrid(120, 2, 0.25);
		// Starts at 0.25, interval 0.5 → [0.25, 0.75, 1.25, 1.75]
		expect(beats[0]).toBeCloseTo(0.25, 5);
		expect(beats[1]).toBeCloseTo(0.75, 5);
		// All beats should be >= offset
		beats.forEach((b) => expect(b).toBeGreaterThanOrEqual(0.25));
	});

	it("returns empty array for BPM of 0", () => {
		expect(generateBeatGrid(0, 2)).toEqual([]);
	});

	it("returns empty array for negative BPM", () => {
		expect(generateBeatGrid(-120, 2)).toEqual([]);
	});

	it("returns empty array for zero duration", () => {
		expect(generateBeatGrid(120, 0)).toEqual([]);
	});

	it("returns empty array for negative duration", () => {
		expect(generateBeatGrid(120, -1)).toEqual([]);
	});

	it("returns a single beat at offset=0 for very short duration", () => {
		const beats = generateBeatGrid(60, 0.5); // interval=1s, only beat at 0 fits
		expect(beats).toHaveLength(1);
		expect(beats[0]).toBeCloseTo(0, 5);
	});

	it("handles high BPM (200 BPM, 1 second)", () => {
		const beats = generateBeatGrid(200, 1);
		// 200 BPM → interval = 0.3s → ~4 beats: [0, 0.3, 0.6, 0.9]
		expect(beats.length).toBeGreaterThanOrEqual(4);
		expect(beats[0]).toBeCloseTo(0, 5);
	});
});

// ── detectBeats ───────────────────────────────────────────

describe("detectBeats", () => {
	it("returns no beats for a silent signal", () => {
		const silent = new Float32Array(44100); // 1 second of silence
		const beats = detectBeats(silent, 44100);
		expect(beats).toHaveLength(0);
	});

	it("returns empty array for empty audio data", () => {
		const beats = detectBeats(new Float32Array(0), 44100);
		expect(beats).toHaveLength(0);
	});

	it("detects beats in a synthetic impulse train", () => {
		// Build 2 seconds of audio with sharp impulses every 0.5s (120 BPM)
		const sampleRate = 44100;
		const duration = 2;
		const data = new Float32Array(sampleRate * duration);
		const impulseInterval = Math.round(sampleRate * 0.5); // every 0.5s

		// Place impulse bursts (short bursts of energy) at each beat position
		for (let beat = 0; beat < 4; beat++) {
			const pos = beat * impulseInterval;
			for (let j = 0; j < 256; j++) {
				if (pos + j < data.length) {
					data[pos + j] = 0.9; // high energy burst
				}
			}
		}

		const beats = detectBeats(data, sampleRate, { threshold: 1.3 });
		// Should detect at least 3 of the 4 impulses
		expect(beats.length).toBeGreaterThanOrEqual(3);
	});

	it("minimum interval filtering prevents double-triggers", () => {
		// Place two very close impulses (50ms apart) — only one should be detected
		const sampleRate = 44100;
		const data = new Float32Array(sampleRate);

		// Impulse 1 at 0ms
		for (let j = 0; j < 256; j++) data[j] = 0.9;
		// Impulse 2 at 50ms (2205 samples) — within default minIntervalSec=0.15
		const pos2 = Math.round(sampleRate * 0.05);
		for (let j = 0; j < 256; j++) {
			if (pos2 + j < data.length) data[pos2 + j] = 0.9;
		}

		const beats = detectBeats(data, sampleRate, { threshold: 1.3, minIntervalSec: 0.15 });
		// Should not produce two beats within 150ms of each other
		for (let i = 1; i < beats.length; i++) {
			expect(beats[i] - beats[i - 1]).toBeGreaterThanOrEqual(0.15 - 1e-6);
		}
	});

	it("uses custom window and hop sizes", () => {
		const data = new Float32Array(44100);
		// Just confirm it runs without error with custom options
		const beats = detectBeats(data, 44100, { windowSize: 512, hopSize: 256 });
		expect(Array.isArray(beats)).toBe(true);
	});

	it("returns valid timestamps (all in seconds, within audio duration)", () => {
		const sampleRate = 44100;
		const duration = 2;
		const data = new Float32Array(sampleRate * duration);
		// Add some energy bursts
		for (let i = 0; i < 4; i++) {
			const pos = i * Math.round(sampleRate * 0.5);
			for (let j = 0; j < 128; j++) {
				if (pos + j < data.length) data[pos + j] = 0.8;
			}
		}
		const beats = detectBeats(data, sampleRate, { threshold: 1.3 });
		beats.forEach((b) => {
			expect(b).toBeGreaterThanOrEqual(0);
			expect(b).toBeLessThanOrEqual(duration);
		});
	});
});

// ── snapCutsToBeats ───────────────────────────────────────

describe("snapCutsToBeats", () => {
	it("snaps a cut close to a beat", () => {
		// Cut at 990ms, beat at 1000ms — within default 200ms tolerance
		const result = snapCutsToBeats([990], [1000]);
		expect(result).toEqual([1000]);
	});

	it("does not snap when cut is outside maxSnapMs", () => {
		// Cut at 500ms, beat at 1000ms — 500ms apart, maxSnap=200
		const result = snapCutsToBeats([500], [1000], 200);
		expect(result).toEqual([500]);
	});

	it("snaps to the nearest beat among multiple options", () => {
		// Cut at 950ms, beats at [500, 1000, 1500]
		const result = snapCutsToBeats([950], [500, 1000, 1500]);
		expect(result).toEqual([1000]);
	});

	it("handles multiple cuts and beats correctly", () => {
		const cuts = [490, 995, 1510, 2300];
		const beats = [500, 1000, 1500, 2000];
		const result = snapCutsToBeats(cuts, beats, 200);
		expect(result[0]).toBe(500);  // 490 → 500 (10ms off)
		expect(result[1]).toBe(1000); // 995 → 1000 (5ms off)
		expect(result[2]).toBe(1500); // 1510 → 1500 (10ms off)
		expect(result[3]).toBe(2300); // 2300 → too far from 2000 (300ms > 200ms), stays
	});

	it("returns empty array when cuts are empty", () => {
		expect(snapCutsToBeats([], [1000, 2000])).toEqual([]);
	});

	it("returns original cuts when beats are empty", () => {
		expect(snapCutsToBeats([500, 1000], [])).toEqual([500, 1000]);
	});

	it("uses default maxSnapMs of 200", () => {
		// 199ms away — should snap
		expect(snapCutsToBeats([801], [1000])).toEqual([1000]);
		// 201ms away — should not snap
		expect(snapCutsToBeats([799], [1000])).toEqual([799]);
	});

	it("snaps exactly on tolerance boundary (inclusive)", () => {
		// Exactly 200ms away — should snap (<=)
		expect(snapCutsToBeats([800], [1000], 200)).toEqual([1000]);
	});
});

// ── suggestCutPoints ──────────────────────────────────────

describe("suggestCutPoints", () => {
	// 4-beat bar at 120BPM in ms: beats at 0, 500, 1000, 1500, 2000, 2500, 3000, 3500ms
	const beatsAt120Bpm = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500];

	it("cutsPerBar=1 suggests every 4th beat (every bar)", () => {
		const cuts = suggestCutPoints(beatsAt120Bpm, 4000, 1);
		// stride=4 → beats[0]=0, beats[4]=2000
		expect(cuts).toEqual([0, 2000]);
	});

	it("cutsPerBar=2 suggests every 2 beats", () => {
		const cuts = suggestCutPoints(beatsAt120Bpm, 4000, 2);
		// stride=2 → beats[0]=0, beats[2]=1000, beats[4]=2000, beats[6]=3000
		expect(cuts).toEqual([0, 1000, 2000, 3000]);
	});

	it("cutsPerBar=4 suggests every beat", () => {
		const cuts = suggestCutPoints(beatsAt120Bpm, 4000, 4);
		// stride=1 → all 8 beats, but 3500 <= 4000 so all included
		expect(cuts).toEqual([0, 500, 1000, 1500, 2000, 2500, 3000, 3500]);
	});

	it("respects clipDurationMs limit", () => {
		// Only beats up to 1000ms
		const cuts = suggestCutPoints(beatsAt120Bpm, 1000, 4);
		expect(cuts).toEqual([0, 500, 1000]);
	});

	it("returns empty array when beats are empty", () => {
		expect(suggestCutPoints([], 4000)).toEqual([]);
	});

	it("returns empty array when clipDurationMs is 0", () => {
		expect(suggestCutPoints(beatsAt120Bpm, 0)).toEqual([]);
	});

	it("returns empty array when clipDurationMs is negative", () => {
		expect(suggestCutPoints(beatsAt120Bpm, -100)).toEqual([]);
	});

	it("includes beat at time 0", () => {
		const cuts = suggestCutPoints([0, 500, 1000], 2000, 1);
		expect(cuts[0]).toBe(0);
	});

	it("includes a beat exactly at clipDurationMs", () => {
		const cuts = suggestCutPoints([0, 500, 1000], 1000, 4);
		expect(cuts).toContain(1000);
	});
});

// ── estimateBpm ───────────────────────────────────────────

describe("estimateBpm", () => {
	it("returns 0 BPM and 0 confidence for fewer than 2 beats", () => {
		expect(estimateBpm([])).toEqual({ bpm: 0, confidence: 0 });
		expect(estimateBpm([1.0])).toEqual({ bpm: 0, confidence: 0 });
	});

	it("estimates 120 BPM from perfectly regular intervals", () => {
		// Beats every 0.5s → 120 BPM
		const beats = [0, 0.5, 1.0, 1.5, 2.0, 2.5];
		const { bpm, confidence } = estimateBpm(beats);
		expect(bpm).toBeCloseTo(120, 1);
		expect(confidence).toBeCloseTo(1, 1); // perfectly regular → confidence ~1
	});

	it("estimates 60 BPM from regular 1-second intervals", () => {
		const beats = [0, 1, 2, 3, 4];
		const { bpm } = estimateBpm(beats);
		expect(bpm).toBeCloseTo(60, 1);
	});

	it("estimates 90 BPM from regular intervals", () => {
		// 90 BPM → interval ≈ 0.6667s
		const interval = 60 / 90;
		const beats = Array.from({ length: 9 }, (_, i) => i * interval);
		const { bpm } = estimateBpm(beats);
		expect(bpm).toBeCloseTo(90, 0);
	});

	it("returns lower confidence for irregular intervals", () => {
		// Jittered beat times
		const beats = [0, 0.48, 1.05, 1.43, 2.1, 2.55];
		const { confidence } = estimateBpm(beats);
		// Confidence should be less than 1 due to irregularity
		expect(confidence).toBeLessThan(1);
		expect(confidence).toBeGreaterThanOrEqual(0);
	});

	it("clamps confidence to [0, 1] even for very irregular intervals", () => {
		// Wildly irregular
		const beats = [0, 0.1, 1.9, 2.0, 5.0];
		const { confidence } = estimateBpm(beats);
		expect(confidence).toBeGreaterThanOrEqual(0);
		expect(confidence).toBeLessThanOrEqual(1);
	});

	it("works with exactly 2 beats", () => {
		const { bpm, confidence } = estimateBpm([0, 0.5]);
		expect(bpm).toBeCloseTo(120, 1);
		// With only 1 interval, stddev = 0 → confidence = 1
		expect(confidence).toBeCloseTo(1, 5);
	});

	it("returns BPM > 0 for any valid beat sequence", () => {
		const { bpm } = estimateBpm([0, 0.25, 0.5, 0.75]);
		expect(bpm).toBeGreaterThan(0);
	});
});
