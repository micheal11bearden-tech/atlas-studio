import { describe, it, expect } from "vitest";
import { buildCssFilter, buildCanvasOperations } from "./apply";
import type { EffectInstance } from "./types";

describe("buildCssFilter", () => {
	it("returns 'none' for empty chain", () => {
		expect(buildCssFilter([])).toBe("none");
	});

	it("maps brightness to CSS filter", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("brightness(1.5)");
	});

	it("chains multiple CSS-filter effects", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
			{ id: "2", type: "contrast", params: { amount: 0.8 }, enabled: true },
			{ id: "3", type: "saturation", params: { amount: 1.5 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("brightness(1.2) contrast(0.8) saturate(1.5)");
	});

	it("skips disabled effects", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: false },
			{ id: "2", type: "contrast", params: { amount: 0.8 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("contrast(0.8)");
	});

	it("handles hue_rotate", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "hue_rotate", params: { degrees: 90 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("hue-rotate(90deg)");
	});

	it("handles blur", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "blur", params: { radius: 5 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("blur(5px)");
	});
});

describe("buildCanvasOperations", () => {
	it("returns empty for effects that are purely CSS-filterable", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
		];
		const ops = buildCanvasOperations(chain);
		expect(ops).toEqual([]);
	});

	it("returns vignette operation for vignette effect", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "vignette", params: { amount: 0.5, radius: 0.7 }, enabled: true },
		];
		const ops = buildCanvasOperations(chain);
		expect(ops).toHaveLength(1);
		expect(ops[0].type).toBe("vignette");
	});

	it("returns opacity operation", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "opacity", params: { amount: 0.5 }, enabled: true },
		];
		const ops = buildCanvasOperations(chain);
		expect(ops).toHaveLength(1);
		expect(ops[0].type).toBe("opacity");
	});
});
