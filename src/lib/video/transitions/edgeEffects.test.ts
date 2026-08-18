import { describe, it, expect } from "vitest";
import {
	applyFeather,
	applyGlow,
	applyShadow,
	applyStroke,
	applyChromaticAberration,
	buildEdgeEffectOperations,
} from "./edgeEffects";
import { DEFAULT_EDGE_EFFECTS } from "./types";
import type { EdgeEffects } from "./types";

describe("buildEdgeEffectOperations", () => {
	it("returns empty array for default (all disabled) effects", () => {
		const ops = buildEdgeEffectOperations(DEFAULT_EDGE_EFFECTS);
		expect(ops).toEqual([]);
	});

	it("includes feather when > 0", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			feather: 10,
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "feather")).toBe(true);
	});

	it("includes glow when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			glow: { enabled: true, color: "#ff0000", intensity: 0.8, radius: 10 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "glow")).toBe(true);
	});

	it("includes shadow when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			shadow: { enabled: true, color: "#000000", offsetX: 5, offsetY: 5, blur: 10 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "shadow")).toBe(true);
	});

	it("includes stroke when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			stroke: { enabled: true, color: "#ffffff", width: 3 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "stroke")).toBe(true);
	});

	it("includes chromatic aberration when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			chromaticAberration: { enabled: true, intensity: 5 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "chromatic_aberration")).toBe(true);
	});

	it("returns multiple ops when multiple effects enabled", () => {
		const effects: EdgeEffects = {
			feather: 5,
			glow: { enabled: true, color: "#fff", intensity: 1, radius: 10 },
			shadow: { enabled: true, color: "#000", offsetX: 2, offsetY: 2, blur: 5 },
			stroke: { enabled: false, color: "#fff", width: 0 },
			chromaticAberration: { enabled: false, intensity: 0 },
			distortion: { enabled: false, type: "ripple", intensity: 0, frequency: 0 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.length).toBe(3);
	});
});

describe("applyFeather", () => {
	it("returns a canvas filter blur string", () => {
		const result = applyFeather(10);
		expect(result).toBe("blur(10px)");
	});
});

describe("applyGlow", () => {
	it("returns shadow CSS with color and radius", () => {
		const result = applyGlow("#ff0000", 0.8, 15);
		expect(result.color).toBe("#ff0000");
		expect(result.blur).toBe(15);
	});
});

describe("applyShadow", () => {
	it("returns shadow config", () => {
		const result = applyShadow("#000", 5, 5, 10);
		expect(result).toEqual({ color: "#000", offsetX: 5, offsetY: 5, blur: 10 });
	});
});

describe("applyStroke", () => {
	it("returns stroke config", () => {
		const result = applyStroke("#fff", 3);
		expect(result).toEqual({ color: "#fff", width: 3 });
	});
});

describe("applyChromaticAberration", () => {
	it("returns RGB channel offsets", () => {
		const result = applyChromaticAberration(5);
		expect(result.redOffset).toBe(-5);
		expect(result.blueOffset).toBe(5);
		expect(result.greenOffset).toBe(0);
	});
});
