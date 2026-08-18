import { describe, it, expect } from "vitest";
import { FILTER_PRESETS } from "./filters";
import { ALL_EFFECT_TYPES } from "./types";

describe("FILTER_PRESETS", () => {
	it("has at least 15 presets", () => {
		expect(FILTER_PRESETS.length).toBeGreaterThanOrEqual(15);
	});

	it("every preset has a unique ID", () => {
		const ids = FILTER_PRESETS.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("every effect in every preset references a valid EffectType", () => {
		const validTypes = new Set(ALL_EFFECT_TYPES);
		for (const preset of FILTER_PRESETS) {
			for (const fx of preset.effects) {
				expect(validTypes.has(fx.type)).toBe(true);
			}
		}
	});

	it("every preset has a name and category", () => {
		for (const preset of FILTER_PRESETS) {
			expect(preset.name.length).toBeGreaterThan(0);
			expect(preset.category.length).toBeGreaterThan(0);
		}
	});
});
