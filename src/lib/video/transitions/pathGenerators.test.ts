import { describe, it, expect } from "vitest";
import {
	circlePath,
	rectanglePath,
	starPath,
	polygonPath,
	heartPath,
	arrowPath,
	diamondPath,
} from "./pathGenerators";

function parsePath(d: string) {
	return d.match(/[MLCQAZ][^MLCQAZ]*/gi) ?? [];
}

describe("circlePath", () => {
	it("creates a circle at center with radius", () => {
		const path = circlePath(100, 100, 50);
		expect(path).toContain("M");
		expect(path).toContain("A");
		const parsed = parsePath(path);
		expect(parsed.length).toBeGreaterThanOrEqual(3);
	});
});

describe("rectanglePath", () => {
	it("creates a closed rectangle", () => {
		const path = rectanglePath(10, 10, 100, 50);
		expect(path).toContain("M");
		expect(path).toContain("L");
		expect(path).toContain("Z");
	});

	it("supports corner radius", () => {
		const sharp = rectanglePath(0, 0, 100, 100, 0);
		const rounded = rectanglePath(0, 0, 100, 100, 10);
		expect(rounded).toContain("A");
		expect(sharp).not.toContain("A");
	});
});

describe("starPath", () => {
	it("creates a 5-point star", () => {
		const path = starPath(100, 100, 50, 25, 5);
		expect(path).toContain("M");
		expect(path).toContain("Z");
		const segments = parsePath(path);
		expect(segments.length).toBeGreaterThanOrEqual(10);
	});

	it("point count controls number of outer points", () => {
		const star3 = starPath(100, 100, 50, 25, 3);
		const star8 = starPath(100, 100, 50, 25, 8);
		const segments3 = parsePath(star3).filter((s) => s.startsWith("L"));
		const segments8 = parsePath(star8).filter((s) => s.startsWith("L"));
		expect(segments8.length).toBeGreaterThan(segments3.length);
	});
});

describe("polygonPath", () => {
	it("creates a hexagon with 6 sides", () => {
		const path = polygonPath(100, 100, 50, 6);
		expect(path).toContain("Z");
		const lineSegments = parsePath(path).filter((s) => s.startsWith("L"));
		expect(lineSegments).toHaveLength(5);
	});

	it("creates a triangle with 3 sides", () => {
		const path = polygonPath(100, 100, 50, 3);
		const lineSegments = parsePath(path).filter((s) => s.startsWith("L"));
		expect(lineSegments).toHaveLength(2);
	});
});

describe("heartPath", () => {
	it("produces a closed path with curves", () => {
		const path = heartPath(100, 100, 50);
		expect(path).toContain("C");
		expect(path).toContain("Z");
	});
});

describe("arrowPath", () => {
	it("produces a closed polygon", () => {
		const path = arrowPath(100, 100, 80, 50);
		expect(path).toContain("Z");
	});
});

describe("diamondPath", () => {
	it("produces a closed 4-point shape", () => {
		const path = diamondPath(100, 100, 80, 60);
		expect(path).toContain("Z");
		const lineSegments = parsePath(path).filter((s) => s.startsWith("L"));
		expect(lineSegments).toHaveLength(3);
	});
});
