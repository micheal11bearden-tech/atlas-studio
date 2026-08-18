import { describe, it, expect } from "vitest";
import { simplifyPoints, fitCubicBezier, smoothPath } from "./pathSmoothing";

describe("simplifyPoints (Ramer-Douglas-Peucker)", () => {
	it("keeps endpoints of a straight line", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 50, y: 0 },
			{ x: 100, y: 0 },
		];
		const result = simplifyPoints(points, 1);
		expect(result).toEqual([
			{ x: 0, y: 0 },
			{ x: 100, y: 0 },
		]);
	});

	it("keeps a corner point", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 50, y: 50 },
			{ x: 100, y: 0 },
		];
		const result = simplifyPoints(points, 1);
		expect(result).toHaveLength(3);
	});

	it("returns original when only 2 points", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 100, y: 100 },
		];
		expect(simplifyPoints(points, 1)).toEqual(points);
	});

	it("reduces a noisy circle to fewer points", () => {
		const points: { x: number; y: number }[] = [];
		for (let i = 0; i <= 100; i++) {
			const angle = (i / 100) * Math.PI * 2;
			const noise = Math.sin(i * 7) * 0.5;
			points.push({
				x: Math.cos(angle) * 100 + noise,
				y: Math.sin(angle) * 100 + noise,
			});
		}
		const simplified = simplifyPoints(points, 5);
		expect(simplified.length).toBeLessThan(points.length);
		expect(simplified.length).toBeGreaterThan(4);
	});
});

describe("fitCubicBezier", () => {
	it("returns an SVG path string with cubic bezier commands", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 30, y: 40 },
			{ x: 70, y: 60 },
			{ x: 100, y: 100 },
		];
		const path = fitCubicBezier(points);
		expect(path).toMatch(/^M /);
		expect(path).toContain("C ");
	});

	it("returns a moveto for a single point", () => {
		const path = fitCubicBezier([{ x: 10, y: 20 }]);
		expect(path).toBe("M 10 20");
	});

	it("returns a lineto for two points", () => {
		const path = fitCubicBezier([
			{ x: 0, y: 0 },
			{ x: 100, y: 100 },
		]);
		expect(path).toBe("M 0 0 L 100 100");
	});
});

describe("smoothPath", () => {
	it("with smoothing=0, keeps all points as line segments", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 50, y: 50 },
			{ x: 100, y: 0 },
		];
		const path = smoothPath(points, 0);
		expect(path).toContain("L ");
		expect(path).not.toContain("C ");
	});

	it("with smoothing=1, produces a simplified bezier curve", () => {
		const points: { x: number; y: number }[] = [];
		for (let i = 0; i <= 50; i++) {
			points.push({ x: i * 2, y: Math.sin(i / 5) * 30 });
		}
		const path = smoothPath(points, 1);
		expect(path).toContain("C ");
	});

	it("returns empty string for empty input", () => {
		expect(smoothPath([], 0.5)).toBe("");
	});
});
