import { describe, it, expect } from "vitest";
import {
	EFFECT_TYPES,
	defaultParams,
	clampParams,
	getParamRange,
} from "./index";

const NEW_TYPES = ["eq", "chorus", "phaser", "gate", "limiter", "sidechain", "bitcrusher"] as const;

describe("EFFECT_TYPES includes new effects", () => {
	for (const type of NEW_TYPES) {
		it(`contains "${type}"`, () => {
			expect(EFFECT_TYPES).toContain(type);
		});
	}
});

describe("defaultParams — new effects", () => {
	it("returns correct shape for eq", () => {
		const p = defaultParams("eq");
		expect(p).toHaveProperty("lowFreq", 200);
		expect(p).toHaveProperty("lowGain", 0);
		expect(p).toHaveProperty("lowQ", 1);
		expect(p).toHaveProperty("midFreq", 1000);
		expect(p).toHaveProperty("midGain", 0);
		expect(p).toHaveProperty("midQ", 1);
		expect(p).toHaveProperty("highFreq", 5000);
		expect(p).toHaveProperty("highGain", 0);
		expect(p).toHaveProperty("highQ", 1);
	});

	it("returns correct shape for chorus", () => {
		const p = defaultParams("chorus");
		expect(p).toHaveProperty("rate", 1.5);
		expect(p).toHaveProperty("depth", 0.5);
		expect(p).toHaveProperty("mix", 0.5);
	});

	it("returns correct shape for phaser", () => {
		const p = defaultParams("phaser");
		expect(p).toHaveProperty("rate", 0.5);
		expect(p).toHaveProperty("depth", 0.7);
		expect(p).toHaveProperty("stages", 4);
		expect(p).toHaveProperty("mix", 0.5);
	});

	it("returns correct shape for gate", () => {
		const p = defaultParams("gate");
		expect(p).toHaveProperty("threshold", -40);
		expect(p).toHaveProperty("attack", 0.005);
		expect(p).toHaveProperty("release", 0.1);
	});

	it("returns correct shape for limiter", () => {
		const p = defaultParams("limiter");
		expect(p).toHaveProperty("ceiling", -1);
		expect(p).toHaveProperty("release", 0.05);
	});

	it("returns correct shape for sidechain", () => {
		const p = defaultParams("sidechain");
		expect(p).toHaveProperty("rate", 2);
		expect(p).toHaveProperty("depth", 0.8);
		expect(p).toHaveProperty("attack", 0.005);
		expect(p).toHaveProperty("release", 0.2);
	});

	it("returns correct shape for bitcrusher", () => {
		const p = defaultParams("bitcrusher");
		expect(p).toHaveProperty("bits", 8);
		expect(p).toHaveProperty("downsample", 1);
		expect(p).toHaveProperty("mix", 1);
	});
});

describe("clampParams — new effects", () => {
	it("clamps eq lowFreq below 20 to 20", () => {
		const result = clampParams("eq", { ...defaultParams("eq"), lowFreq: 5 });
		expect(result.lowFreq).toBe(20);
	});

	it("clamps eq lowFreq above 500 to 500", () => {
		const result = clampParams("eq", { ...defaultParams("eq"), lowFreq: 1000 });
		expect(result.lowFreq).toBe(500);
	});

	it("clamps eq lowGain below -12 to -12", () => {
		const result = clampParams("eq", { ...defaultParams("eq"), lowGain: -20 });
		expect(result.lowGain).toBe(-12);
	});

	it("clamps eq highFreq above 20000 to 20000", () => {
		const result = clampParams("eq", { ...defaultParams("eq"), highFreq: 30000 });
		expect(result.highFreq).toBe(20000);
	});

	it("clamps chorus rate below 0.1 to 0.1", () => {
		const result = clampParams("chorus", { ...defaultParams("chorus"), rate: 0 });
		expect(result.rate).toBe(0.1);
	});

	it("clamps chorus rate above 10 to 10", () => {
		const result = clampParams("chorus", { ...defaultParams("chorus"), rate: 50 });
		expect(result.rate).toBe(10);
	});

	it("clamps phaser stages below 1 to 1", () => {
		const result = clampParams("phaser", { ...defaultParams("phaser"), stages: 0 });
		expect(result.stages).toBe(1);
	});

	it("clamps phaser stages above 6 to 6", () => {
		const result = clampParams("phaser", { ...defaultParams("phaser"), stages: 10 });
		expect(result.stages).toBe(6);
	});

	it("clamps gate threshold below -80 to -80", () => {
		const result = clampParams("gate", { ...defaultParams("gate"), threshold: -100 });
		expect(result.threshold).toBe(-80);
	});

	it("clamps gate threshold above 0 to 0", () => {
		const result = clampParams("gate", { ...defaultParams("gate"), threshold: 10 });
		expect(result.threshold).toBe(0);
	});

	it("clamps gate attack below 0.001 to 0.001", () => {
		const result = clampParams("gate", { ...defaultParams("gate"), attack: 0 });
		expect(result.attack).toBe(0.001);
	});

	it("clamps limiter ceiling below -20 to -20", () => {
		const result = clampParams("limiter", { ...defaultParams("limiter"), ceiling: -30 });
		expect(result.ceiling).toBe(-20);
	});

	it("clamps limiter ceiling above 0 to 0", () => {
		const result = clampParams("limiter", { ...defaultParams("limiter"), ceiling: 5 });
		expect(result.ceiling).toBe(0);
	});

	it("clamps sidechain rate below 0.5 to 0.5", () => {
		const result = clampParams("sidechain", { ...defaultParams("sidechain"), rate: 0.1 });
		expect(result.rate).toBe(0.5);
	});

	it("clamps sidechain rate above 8 to 8", () => {
		const result = clampParams("sidechain", { ...defaultParams("sidechain"), rate: 20 });
		expect(result.rate).toBe(8);
	});

	it("clamps bitcrusher bits below 1 to 1", () => {
		const result = clampParams("bitcrusher", { ...defaultParams("bitcrusher"), bits: 0 });
		expect(result.bits).toBe(1);
	});

	it("clamps bitcrusher bits above 16 to 16", () => {
		const result = clampParams("bitcrusher", { ...defaultParams("bitcrusher"), bits: 32 });
		expect(result.bits).toBe(16);
	});

	it("clamps bitcrusher downsample below 1 to 1", () => {
		const result = clampParams("bitcrusher", { ...defaultParams("bitcrusher"), downsample: 0 });
		expect(result.downsample).toBe(1);
	});

	it("clamps bitcrusher downsample above 40 to 40", () => {
		const result = clampParams("bitcrusher", { ...defaultParams("bitcrusher"), downsample: 100 });
		expect(result.downsample).toBe(40);
	});

	it("does not clamp in-range defaults for new effects", () => {
		for (const type of NEW_TYPES) {
			const p = defaultParams(type);
			const result = clampParams(type, p);
			for (const [key, value] of Object.entries(p)) {
				expect(result[key]).toBe(value);
			}
		}
	});
});

describe("getParamRange — new effects", () => {
	it("returns [20, 500] for eq lowFreq", () => {
		expect(getParamRange("eq", "lowFreq")).toEqual([20, 500]);
	});

	it("returns [-12, 12] for eq midGain", () => {
		expect(getParamRange("eq", "midGain")).toEqual([-12, 12]);
	});

	it("returns [2000, 20000] for eq highFreq", () => {
		expect(getParamRange("eq", "highFreq")).toEqual([2000, 20000]);
	});

	it("returns [0.1, 10] for chorus rate", () => {
		expect(getParamRange("chorus", "rate")).toEqual([0.1, 10]);
	});

	it("returns [0, 1] for chorus depth", () => {
		expect(getParamRange("chorus", "depth")).toEqual([0, 1]);
	});

	it("returns [1, 6] for phaser stages", () => {
		expect(getParamRange("phaser", "stages")).toEqual([1, 6]);
	});

	it("returns [-80, 0] for gate threshold", () => {
		expect(getParamRange("gate", "threshold")).toEqual([-80, 0]);
	});

	it("returns [0.001, 0.1] for gate attack", () => {
		expect(getParamRange("gate", "attack")).toEqual([0.001, 0.1]);
	});

	it("returns [-20, 0] for limiter ceiling", () => {
		expect(getParamRange("limiter", "ceiling")).toEqual([-20, 0]);
	});

	it("returns [0.01, 1] for limiter release", () => {
		expect(getParamRange("limiter", "release")).toEqual([0.01, 1]);
	});

	it("returns [0.5, 8] for sidechain rate", () => {
		expect(getParamRange("sidechain", "rate")).toEqual([0.5, 8]);
	});

	it("returns [0.001, 0.1] for sidechain attack", () => {
		expect(getParamRange("sidechain", "attack")).toEqual([0.001, 0.1]);
	});

	it("returns [1, 16] for bitcrusher bits", () => {
		expect(getParamRange("bitcrusher", "bits")).toEqual([1, 16]);
	});

	it("returns [1, 40] for bitcrusher downsample", () => {
		expect(getParamRange("bitcrusher", "downsample")).toEqual([1, 40]);
	});

	it("returns [0, 1] for bitcrusher mix", () => {
		expect(getParamRange("bitcrusher", "mix")).toEqual([0, 1]);
	});

	it("falls back to [0, 1] for unknown param on new effects", () => {
		for (const type of NEW_TYPES) {
			expect(getParamRange(type, "unknownParam")).toEqual([0, 1]);
		}
	});
});
