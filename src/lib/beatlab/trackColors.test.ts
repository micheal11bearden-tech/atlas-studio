import { describe, it, expect } from "vitest";
import { TRACK_COLORS, trackColor, trackColorAlpha } from "./trackColors";

describe("TRACK_COLORS", () => {
	it("has exactly 16 colors", () => {
		expect(TRACK_COLORS).toHaveLength(16);
	});

	it("every color is a valid hex #RRGGBB string", () => {
		for (const color of TRACK_COLORS) {
			expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
		}
	});
});

describe("trackColor", () => {
	it("returns the first color for index 0", () => {
		expect(trackColor(0)).toBe(TRACK_COLORS[0]);
	});

	it("returns the correct color for index 5", () => {
		expect(trackColor(5)).toBe(TRACK_COLORS[5]);
	});

	it("wraps around at 16", () => {
		expect(trackColor(16)).toBe(TRACK_COLORS[0]);
		expect(trackColor(17)).toBe(TRACK_COLORS[1]);
		expect(trackColor(32)).toBe(TRACK_COLORS[0]);
	});

	it("returns last color for index 15", () => {
		expect(trackColor(15)).toBe(TRACK_COLORS[15]);
	});
});

describe("trackColorAlpha", () => {
	it("produces a valid rgba string", () => {
		const result = trackColorAlpha(0, 0.5);
		expect(result).toMatch(/^rgba\(\d+,\d+,\d+,[\d.]+\)$/);
	});

	it("uses the correct alpha value", () => {
		const result = trackColorAlpha(0, 0.75);
		expect(result).toContain(",0.75)");
	});

	it("converts hex to correct RGB values for first color (#e74c3c)", () => {
		const result = trackColorAlpha(0, 1);
		expect(result).toBe("rgba(231,76,60,1)");
	});

	it("wraps index the same as trackColor", () => {
		const direct = trackColorAlpha(0, 0.5);
		const wrapped = trackColorAlpha(16, 0.5);
		expect(direct).toBe(wrapped);
	});

	it("handles alpha of 0", () => {
		const result = trackColorAlpha(0, 0);
		expect(result).toContain(",0)");
	});
});
