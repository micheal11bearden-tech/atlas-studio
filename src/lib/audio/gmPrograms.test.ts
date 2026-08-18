import { describe, it, expect } from "vitest";
import { getProgram, getCategory, getCategories, getProgramsByCategory } from "./gmPrograms";

describe("gmPrograms", () => {
	it("returns program name for valid number", () => {
		expect(getProgram(0).name).toBe("Acoustic Grand Piano");
		expect(getProgram(32).name).toBe("Acoustic Bass");
		expect(getProgram(127).name).toBe("Gunshot");
	});

	it("returns category for program", () => {
		expect(getCategory(0)).toBe("Piano");
		expect(getCategory(32)).toBe("Bass");
		expect(getCategory(80)).toBe("Synth Lead");
	});

	it("lists all categories", () => {
		const cats = getCategories();
		expect(cats).toContain("Piano");
		expect(cats).toContain("Bass");
		expect(cats).toContain("Strings");
		expect(cats.length).toBe(16);
	});

	it("filters programs by category", () => {
		const pianos = getProgramsByCategory("Piano");
		expect(pianos.length).toBe(8);
		expect(pianos[0].program).toBe(0);
		expect(pianos[7].program).toBe(7);
	});
});
