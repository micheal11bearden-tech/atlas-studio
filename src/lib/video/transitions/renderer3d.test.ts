import { describe, it, expect } from "vitest";
import { toCssTransform3d, toCanvasMatrix, sortByDepth } from "./renderer3d";
import { DEFAULT_TRANSFORM_3D } from "./types";
import type { Transform3D } from "./types";

describe("toCssTransform3d", () => {
	it("returns 'none' for default transform", () => {
		expect(toCssTransform3d(DEFAULT_TRANSFORM_3D)).toBe("none");
	});

	it("includes translateX for non-zero x", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, x: 50 };
		const css = toCssTransform3d(t);
		expect(css).toContain("translate3d(50px");
	});

	it("includes perspective when non-default", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, perspective: 500 };
		const css = toCssTransform3d(t);
		expect(css).toContain("perspective(500px)");
	});

	it("includes rotateX for non-zero pitch", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, rotateX: 45 };
		const css = toCssTransform3d(t);
		expect(css).toContain("rotateX(45deg)");
	});

	it("includes scale for non-1 scale", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, scale: 2 };
		const css = toCssTransform3d(t);
		expect(css).toContain("scale3d(2");
	});
});

describe("toCanvasMatrix", () => {
	it("returns identity-like values for default transform", () => {
		const matrix = toCanvasMatrix(DEFAULT_TRANSFORM_3D, 1920, 1080);
		expect(matrix.tx).toBeCloseTo(960);
		expect(matrix.ty).toBeCloseTo(540);
		expect(matrix.scaleX).toBeCloseTo(1);
		expect(matrix.scaleY).toBeCloseTo(1);
		expect(matrix.rotation).toBeCloseTo(0);
	});

	it("applies translation offset", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, x: 100, y: -50 };
		const matrix = toCanvasMatrix(t, 1920, 1080);
		expect(matrix.tx).toBeCloseTo(1060);
		expect(matrix.ty).toBeCloseTo(490);
	});

	it("applies scale", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, scale: 0.5 };
		const matrix = toCanvasMatrix(t, 1920, 1080);
		expect(matrix.scaleX).toBeCloseTo(0.5);
		expect(matrix.scaleY).toBeCloseTo(0.5);
	});
});

describe("sortByDepth", () => {
	it("sorts nodes by z value ascending (far to near)", () => {
		const nodes = [
			{ id: "a", z: 100 },
			{ id: "b", z: -50 },
			{ id: "c", z: 0 },
		];
		const sorted = sortByDepth(nodes);
		expect(sorted.map((n) => n.id)).toEqual(["b", "c", "a"]);
	});
});
