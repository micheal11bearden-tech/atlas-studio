import { describe, it, expect } from "vitest";
import {
	sine,
	sawtooth,
	square,
	triangle,
	noteToFreq,
	expDecay,
	linAttackDecay,
	adsr,
	expRamp,
	renderOsc,
	renderNoise,
	applyFilter,
	mixBuffers,
	normalize,
	SAMPLE_RATE,
} from "./synthMath";

describe("oscillator waveforms", () => {
	it("sine returns 0 at phase 0", () => {
		expect(sine(0)).toBeCloseTo(0, 10);
	});

	it("sine returns 1 at phase 0.25", () => {
		expect(sine(0.25)).toBeCloseTo(1, 10);
	});

	it("sawtooth ranges from -1 to 1", () => {
		expect(sawtooth(0)).toBeCloseTo(-1, 1);
		expect(sawtooth(0.5)).toBeCloseTo(0, 1);
		expect(sawtooth(0.99)).toBeCloseTo(0.98, 1);
	});

	it("square returns 1 or -1", () => {
		expect(square(0.1)).toBe(1);
		expect(square(0.6)).toBe(-1);
	});

	it("triangle peaks at 0 and troughs at 0.5", () => {
		expect(triangle(0)).toBeCloseTo(1, 5);
		expect(triangle(0.5)).toBeCloseTo(-1, 5);
		expect(triangle(0.25)).toBeCloseTo(0, 5);
	});
});

describe("noteToFreq", () => {
	it("A4 (MIDI 69) is 440Hz", () => {
		expect(noteToFreq(69)).toBeCloseTo(440, 1);
	});

	it("C4 (MIDI 60) is ~261.63Hz", () => {
		expect(noteToFreq(60)).toBeCloseTo(261.63, 0);
	});

	it("octave up doubles frequency", () => {
		expect(noteToFreq(72)).toBeCloseTo(noteToFreq(60) * 2, 0);
	});
});

describe("envelope functions", () => {
	it("expDecay starts at gain and decays toward 0", () => {
		expect(expDecay(0, 0.5, 0.8)).toBeCloseTo(0.8, 2);
		const mid = expDecay(0.25, 0.5, 0.8);
		expect(mid).toBeLessThan(0.8);
		expect(mid).toBeGreaterThan(0);
		expect(expDecay(0.5, 0.5, 0.8)).toBe(0);
	});

	it("linAttackDecay ramps up then down", () => {
		expect(linAttackDecay(0, 0.1, 0.5, 1.0)).toBe(0);
		expect(linAttackDecay(0.1, 0.1, 0.5, 1.0)).toBeCloseTo(1.0, 2);
		expect(linAttackDecay(0.3, 0.1, 0.5, 1.0)).toBeLessThan(1.0);
		expect(linAttackDecay(0.3, 0.1, 0.5, 1.0)).toBeGreaterThan(0);
	});

	it("adsr follows attack-decay-sustain-release stages", () => {
		const a = 0.01, d = 0.1, s = 0.5, r = 0.2;
		expect(adsr(0, 1, a, d, s, r)).toBeCloseTo(0, 1);
		expect(adsr(a, 1, a, d, s, r)).toBeCloseTo(1, 1);
		expect(adsr(a + d, 1, a, d, s, r)).toBeCloseTo(s, 1);
		expect(adsr(0.5, 1, a, d, s, r)).toBeCloseTo(s, 1);
		expect(adsr(1, 1, a, d, s, r)).toBeCloseTo(s, 1);
		expect(adsr(1 + r, 1, a, d, s, r)).toBeCloseTo(0, 10);
	});
});

describe("expRamp", () => {
	it("returns start at t=0", () => {
		expect(expRamp(100, 1000, 0, 1)).toBeCloseTo(100, 0);
	});

	it("returns end at t=duration", () => {
		expect(expRamp(100, 1000, 1, 1)).toBeCloseTo(1000, 0);
	});

	it("returns end past duration", () => {
		expect(expRamp(100, 1000, 2, 1)).toBe(1000);
	});
});

describe("render functions", () => {
	it("renderOsc produces correct length", () => {
		const buf = renderOsc("sine", 440, 0.5);
		expect(buf.length).toBe(Math.ceil(0.5 * SAMPLE_RATE));
	});

	it("renderNoise produces non-zero samples", () => {
		const buf = renderNoise(0.1);
		const nonZero = Array.from(buf).filter((s) => s !== 0);
		expect(nonZero.length).toBeGreaterThan(buf.length * 0.9);
	});

	it("applyFilter lowpass reduces high-frequency content", () => {
		const high = renderOsc("sine", 10000, 0.1);
		const filtered = applyFilter(high, "lowpass", 500, 1);
		const maxRaw = Math.max(...Array.from(high).map(Math.abs));
		const maxFiltered = Math.max(...Array.from(filtered).map(Math.abs));
		expect(maxFiltered).toBeLessThan(maxRaw);
	});
});

describe("utility functions", () => {
	it("mixBuffers sums two signals", () => {
		const a = new Float32Array([0.5, 0.3]);
		const b = new Float32Array([0.2, 0.4]);
		const mixed = mixBuffers(a, b);
		expect(mixed[0]).toBeCloseTo(0.7, 5);
		expect(mixed[1]).toBeCloseTo(0.7, 5);
	});

	it("mixBuffers handles different lengths", () => {
		const a = new Float32Array([0.5, 0.3, 0.1]);
		const b = new Float32Array([0.2]);
		const mixed = mixBuffers(a, b);
		expect(mixed.length).toBe(3);
		expect(mixed[0]).toBeCloseTo(0.7, 5);
		expect(mixed[2]).toBeCloseTo(0.1, 5);
	});

	it("normalize scales to peak", () => {
		const raw = new Float32Array([0.5, -0.25, 0.1]);
		const normed = normalize(raw, 1.0);
		expect(Math.max(...Array.from(normed).map(Math.abs))).toBeCloseTo(1.0, 5);
	});

	it("normalize handles silent buffer", () => {
		const raw = new Float32Array([0, 0, 0]);
		const normed = normalize(raw);
		expect(normed[0]).toBe(0);
	});
});
