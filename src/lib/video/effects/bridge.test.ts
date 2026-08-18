import { describe, it, expect } from "vitest";
import { effectChainToSegmentEffects, effectChainToLegacy } from "./bridge";
import type { EffectInstance } from "./types";

describe("effectChainToSegmentEffects", () => {
	it("returns defaults for empty chain", () => {
		const result = effectChainToSegmentEffects([]);
		expect(result).toEqual({ brightness: 1, contrast: 1, saturation: 1, speed: 1 });
	});

	it("extracts brightness/contrast/saturation/speed from chain", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: true },
			{ id: "2", type: "contrast", params: { amount: 0.8 }, enabled: true },
			{ id: "3", type: "speed", params: { amount: 2.0 }, enabled: true },
		];
		const result = effectChainToSegmentEffects(chain);
		expect(result.brightness).toBe(1.5);
		expect(result.contrast).toBe(0.8);
		expect(result.saturation).toBe(1);
		expect(result.speed).toBe(2.0);
	});

	it("skips disabled effects", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: false },
		];
		const result = effectChainToSegmentEffects(chain);
		expect(result.brightness).toBe(1);
	});
});

describe("effectChainToLegacy", () => {
	it("converts chain to old ClipEffects shape", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
			{ id: "2", type: "saturation", params: { amount: 0.9 }, enabled: true },
		];
		const legacy = effectChainToLegacy(chain);
		expect(legacy.brightness).toBe(1.2);
		expect(legacy.saturation).toBe(0.9);
		expect(legacy.contrast).toBe(1);
		expect(legacy.speed).toBe(1);
	});
});
