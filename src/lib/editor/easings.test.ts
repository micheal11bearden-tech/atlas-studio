import { describe, it, expect } from "vitest";
import { EASING_CATALOG, EASING_BY_TYPE, ALL_EASING_CATEGORIES, type EasingType } from "./easings";

describe("EASING_CATALOG", () => {
	it("has exactly 31 entries", () => {
		expect(EASING_CATALOG).toHaveLength(31);
	});

	it("has all unique types", () => {
		const types = EASING_CATALOG.map((e) => e.type);
		expect(new Set(types).size).toBe(types.length);
	});

	it("every entry has a non-empty label", () => {
		for (const entry of EASING_CATALOG) {
			expect(entry.label.length).toBeGreaterThan(0);
		}
	});

	it("every entry has a non-empty expr", () => {
		for (const entry of EASING_CATALOG) {
			expect(entry.expr.length).toBeGreaterThan(0);
		}
	});

	it("every entry has a valid category", () => {
		const validCategories = new Set(ALL_EASING_CATEGORIES);
		for (const entry of EASING_CATALOG) {
			expect(validCategories.has(entry.category)).toBe(true);
		}
	});

	it("covers all three categories", () => {
		const usedCategories = new Set(EASING_CATALOG.map((e) => e.category));
		for (const cat of ALL_EASING_CATEGORIES) {
			expect(usedCategories.has(cat)).toBe(true);
		}
	});
});

describe("EASING_BY_TYPE", () => {
	it("has the same size as the catalog", () => {
		expect(EASING_BY_TYPE.size).toBe(EASING_CATALOG.length);
	});

	it("contains every catalog entry", () => {
		for (const entry of EASING_CATALOG) {
			expect(EASING_BY_TYPE.get(entry.type)).toBe(entry);
		}
	});

	it("returns the correct entry for 'linear'", () => {
		const linear = EASING_BY_TYPE.get("linear");
		expect(linear).toBeDefined();
		expect(linear!.label).toBe("Linear");
		expect(linear!.category).toBe("smooth");
	});

	it("returns the correct entry for 'bounce_out'", () => {
		const bounce = EASING_BY_TYPE.get("bounce_out");
		expect(bounce).toBeDefined();
		expect(bounce!.label).toBe("Bounce Out");
		expect(bounce!.category).toBe("playful");
	});
});

describe("ALL_EASING_CATEGORIES", () => {
	it("has exactly 3 categories", () => {
		expect(ALL_EASING_CATEGORIES).toHaveLength(3);
	});

	it("contains smooth, sharp, playful", () => {
		expect(ALL_EASING_CATEGORIES).toContain("smooth");
		expect(ALL_EASING_CATEGORIES).toContain("sharp");
		expect(ALL_EASING_CATEGORIES).toContain("playful");
	});
});
