import { describe, it, expect } from "vitest";
import { defaultParams, getParamRange, clampParams } from "./params";
import { EFFECT_TYPES, type EffectType } from "./types";

const ALL_TYPES: EffectType[] = [...EFFECT_TYPES];

describe("defaultParams", () => {
	it.each(ALL_TYPES)("returns an object with at least one key for %s", (type) => {
		const params = defaultParams(type);
		expect(Object.keys(params).length).toBeGreaterThan(0);
	});

	it.each(ALL_TYPES)("all default values are within their ranges for %s", (type) => {
		const params = defaultParams(type);
		for (const [key, value] of Object.entries(params)) {
			const [min, max] = getParamRange(type, key);
			expect(value).toBeGreaterThanOrEqual(min);
			expect(value).toBeLessThanOrEqual(max);
		}
	});

	it("returns expected keys for filter", () => {
		const params = defaultParams("filter");
		expect(params).toHaveProperty("frequency");
		expect(params).toHaveProperty("Q");
		expect(params).toHaveProperty("type");
	});

	it("returns expected keys for compressor", () => {
		const params = defaultParams("compressor");
		expect(params).toHaveProperty("threshold");
		expect(params).toHaveProperty("ratio");
		expect(params).toHaveProperty("attack");
		expect(params).toHaveProperty("release");
	});
});

describe("getParamRange", () => {
	it("returns [20, 20000] for filter frequency", () => {
		expect(getParamRange("filter", "frequency")).toEqual([20, 20000]);
	});

	it("returns [0, 1] for delay mix", () => {
		expect(getParamRange("delay", "mix")).toEqual([0, 1]);
	});

	it("returns [-60, 0] for compressor threshold", () => {
		expect(getParamRange("compressor", "threshold")).toEqual([-60, 0]);
	});

	it("falls back to [0, 1] for unknown param", () => {
		expect(getParamRange("filter", "nonexistent")).toEqual([0, 1]);
	});

	it("returns correct range for bitcrusher bits", () => {
		expect(getParamRange("bitcrusher", "bits")).toEqual([1, 16]);
	});
});

describe("clampParams", () => {
	it("preserves in-range values", () => {
		const params = defaultParams("delay");
		const clamped = clampParams("delay", params);
		expect(clamped).toEqual(params);
	});

	it("clips values that exceed the maximum", () => {
		const params = { time: 100, feedback: 5, mix: 3 };
		const clamped = clampParams("delay", params);
		expect(clamped.time).toBe(2);
		expect(clamped.feedback).toBe(0.95);
		expect(clamped.mix).toBe(1);
	});

	it("clips values that go below the minimum", () => {
		const params = { time: -10, feedback: -1, mix: -5 };
		const clamped = clampParams("delay", params);
		expect(clamped.time).toBe(0.01);
		expect(clamped.feedback).toBe(0);
		expect(clamped.mix).toBe(0);
	});

	it("handles unknown params by clamping to [0, 1]", () => {
		const params = { mystery: 5 };
		const clamped = clampParams("filter", params);
		expect(clamped.mystery).toBe(1);
	});

	it("clamps negative threshold for compressor correctly", () => {
		const params = { threshold: -100, ratio: 50, attack: 5, release: 10 };
		const clamped = clampParams("compressor", params);
		expect(clamped.threshold).toBe(-60);
		expect(clamped.ratio).toBe(20);
		expect(clamped.attack).toBe(1);
		expect(clamped.release).toBe(1);
	});

	it.each(ALL_TYPES)("clamping default params for %s returns same values", (type) => {
		const params = defaultParams(type);
		const clamped = clampParams(type, params);
		for (const key of Object.keys(params)) {
			expect(clamped[key]).toBe(params[key]);
		}
	});
});
