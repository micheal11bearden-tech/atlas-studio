import { describe, it, expect } from "vitest";
import {
	EFFECT_TYPES,
	defaultParams,
	clampParams,
	getParamRange,
} from "./effects";

describe("EFFECT_TYPES", () => {
	it("has 12 entries", () => {
		expect(EFFECT_TYPES.length).toBe(12);
	});

	it("contains all expected types", () => {
		expect(EFFECT_TYPES).toContain("filter");
		expect(EFFECT_TYPES).toContain("delay");
		expect(EFFECT_TYPES).toContain("reverb");
		expect(EFFECT_TYPES).toContain("distortion");
		expect(EFFECT_TYPES).toContain("compressor");
	});
});

describe("defaultParams", () => {
	it("returns correct shape for filter", () => {
		const p = defaultParams("filter");
		expect(p).toHaveProperty("frequency", 2000);
		expect(p).toHaveProperty("Q", 1);
		expect(p).toHaveProperty("type", 0);
	});

	it("returns correct shape for delay", () => {
		const p = defaultParams("delay");
		expect(p).toHaveProperty("time", 0.25);
		expect(p).toHaveProperty("feedback", 0.3);
		expect(p).toHaveProperty("mix", 0.3);
	});

	it("returns correct shape for reverb", () => {
		const p = defaultParams("reverb");
		expect(p).toHaveProperty("decay", 1.5);
		expect(p).toHaveProperty("mix", 0.25);
	});

	it("returns correct shape for distortion", () => {
		const p = defaultParams("distortion");
		expect(p).toHaveProperty("amount", 0.5);
		expect(p).toHaveProperty("mix", 0.5);
	});

	it("returns correct shape for compressor", () => {
		const p = defaultParams("compressor");
		expect(p).toHaveProperty("threshold", -24);
		expect(p).toHaveProperty("ratio", 4);
		expect(p).toHaveProperty("attack", 0.003);
		expect(p).toHaveProperty("release", 0.25);
	});
});

describe("clampParams", () => {
	it("clamps filter frequency above 20000 to 20000", () => {
		const result = clampParams("filter", { frequency: 99999, Q: 1, type: 0 });
		expect(result.frequency).toBe(20000);
	});

	it("clamps filter frequency below 20 to 20", () => {
		const result = clampParams("filter", { frequency: 0, Q: 1, type: 0 });
		expect(result.frequency).toBe(20);
	});

	it("clamps delay feedback above 0.95 to 0.95", () => {
		const result = clampParams("delay", { time: 0.25, feedback: 1.5, mix: 0.3 });
		expect(result.feedback).toBe(0.95);
	});

	it("clamps delay feedback below 0 to 0", () => {
		const result = clampParams("delay", { time: 0.25, feedback: -0.5, mix: 0.3 });
		expect(result.feedback).toBe(0);
	});

	it("clamps reverb decay above 10 to 10", () => {
		const result = clampParams("reverb", { decay: 100, mix: 0.25 });
		expect(result.decay).toBe(10);
	});

	it("clamps compressor threshold below -60 to -60", () => {
		const result = clampParams("compressor", { threshold: -100, ratio: 4, attack: 0.003, release: 0.25 });
		expect(result.threshold).toBe(-60);
	});

	it("clamps compressor threshold above 0 to 0", () => {
		const result = clampParams("compressor", { threshold: 10, ratio: 4, attack: 0.003, release: 0.25 });
		expect(result.threshold).toBe(0);
	});

	it("does not clamp in-range values", () => {
		const p = defaultParams("filter");
		const result = clampParams("filter", p);
		expect(result.frequency).toBe(p.frequency);
		expect(result.Q).toBe(p.Q);
	});
});

describe("getParamRange", () => {
	it("returns [20, 20000] for filter frequency", () => {
		expect(getParamRange("filter", "frequency")).toEqual([20, 20000]);
	});

	it("returns [0, 0.95] for delay feedback", () => {
		expect(getParamRange("delay", "feedback")).toEqual([0, 0.95]);
	});

	it("returns [-60, 0] for compressor threshold", () => {
		expect(getParamRange("compressor", "threshold")).toEqual([-60, 0]);
	});

	it("falls back to [0, 1] for unknown param", () => {
		expect(getParamRange("reverb", "unknownParam")).toEqual([0, 1]);
	});
});
