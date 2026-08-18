import { describe, it, expect } from "vitest";
import { buildFilterString } from "./renderer";
import type { ImageFilters } from "./types";

const defaultFilters: ImageFilters = {
	brightness: 100,
	contrast: 100,
	saturation: 100,
	blur: 0,
	grayscale: 0,
	sepia: 0,
};

describe("buildFilterString", () => {
	it("returns 'none' for default (unmodified) filters", () => {
		expect(buildFilterString(defaultFilters)).toBe("none");
	});

	it("includes brightness when not 100", () => {
		const result = buildFilterString({ ...defaultFilters, brightness: 150 });
		expect(result).toContain("brightness(150%)");
	});

	it("includes contrast when not 100", () => {
		const result = buildFilterString({ ...defaultFilters, contrast: 80 });
		expect(result).toContain("contrast(80%)");
	});

	it("includes saturate when saturation is not 100", () => {
		const result = buildFilterString({ ...defaultFilters, saturation: 120 });
		expect(result).toContain("saturate(120%)");
	});

	it("includes blur in px", () => {
		const result = buildFilterString({ ...defaultFilters, blur: 4 });
		expect(result).toContain("blur(4px)");
	});

	it("includes grayscale percentage", () => {
		const result = buildFilterString({ ...defaultFilters, grayscale: 100 });
		expect(result).toContain("grayscale(100%)");
	});

	it("includes sepia percentage", () => {
		const result = buildFilterString({ ...defaultFilters, sepia: 50 });
		expect(result).toContain("sepia(50%)");
	});

	it("combines multiple filters", () => {
		const result = buildFilterString({
			brightness: 120,
			contrast: 90,
			saturation: 110,
			blur: 2,
			grayscale: 0,
			sepia: 0,
		});
		expect(result).toContain("brightness(120%)");
		expect(result).toContain("contrast(90%)");
		expect(result).toContain("saturate(110%)");
		expect(result).toContain("blur(2px)");
	});

	it("omits filters at their neutral values", () => {
		const result = buildFilterString({
			brightness: 100,
			contrast: 80,
			saturation: 100,
			blur: 0,
			grayscale: 0,
			sepia: 0,
		});
		expect(result).not.toContain("brightness");
		expect(result).toContain("contrast(80%)");
		expect(result).not.toContain("saturate");
		expect(result).not.toContain("blur");
	});
});
