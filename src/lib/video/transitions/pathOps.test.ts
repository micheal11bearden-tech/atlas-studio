import { describe, it, expect } from "vitest";
import { offsetPath, interpolateMorphTargets, normalizePath } from "./pathOps";
import type { MorphTarget } from "./types";

describe("normalizePath", () => {
	it("parses an SVG path into point arrays", () => {
		const segments = normalizePath("M 0 0 L 100 0 L 100 100 Z");
		expect(segments.length).toBeGreaterThan(0);
		expect(segments[0]).toEqual({ x: 0, y: 0 });
	});

	it("handles move and line commands", () => {
		const segments = normalizePath("M 10 20 L 30 40 L 50 60");
		expect(segments).toEqual([
			{ x: 10, y: 20 },
			{ x: 30, y: 40 },
			{ x: 50, y: 60 },
		]);
	});
});

describe("offsetPath", () => {
	it("grows a simple rectangle outward", () => {
		const original = "M 10 10 L 90 10 L 90 90 L 10 90 Z";
		const grown = offsetPath(original, 5);
		expect(grown).not.toBe(original);
		expect(grown).toContain("M");
	});

	it("shrinks a shape with negative offset", () => {
		const original = "M 10 10 L 90 10 L 90 90 L 10 90 Z";
		const shrunk = offsetPath(original, -5);
		expect(shrunk).toContain("M");
	});
});

describe("interpolateMorphTargets", () => {
	const targets: MorphTarget[] = [
		{ path: "M 0 0 L 100 0 L 100 100 Z", timeMs: 0 },
		{ path: "M 0 0 L 200 0 L 200 200 Z", timeMs: 1000 },
	];

	it("returns the first path at t=0", () => {
		const result = interpolateMorphTargets(targets, 0);
		expect(result).toBe(targets[0].path);
	});

	it("returns the last path at t=durationMs", () => {
		const result = interpolateMorphTargets(targets, 1000);
		expect(result).toBe(targets[1].path);
	});

	it("interpolates point values at midpoint", () => {
		const result = interpolateMorphTargets(targets, 500);
		expect(result).toContain("150");
	});

	it("returns empty string for empty targets", () => {
		expect(interpolateMorphTargets([], 500)).toBe("");
	});

	it("clamps before first target", () => {
		const result = interpolateMorphTargets(targets, -100);
		expect(result).toBe(targets[0].path);
	});
});
