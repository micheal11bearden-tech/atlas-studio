import { describe, it, expect } from "vitest";
import {
	DRUM_PRESETS,
	getPresetsByKit,
	getPresetByName,
	KIT_NAMES,
} from "./samplePresets";

describe("samplePresets", () => {
	it("exports all 5 kit names", () => {
		expect(KIT_NAMES).toEqual(["808", "Trap", "Lo-Fi", "Acoustic", "Electronic"]);
	});

	it("each kit has 8 drum presets", () => {
		for (const kit of KIT_NAMES) {
			const presets = getPresetsByKit(kit);
			expect(presets.length).toBe(8);
		}
	});

	it("each preset has id, name, kit, category, and synthRecipe", () => {
		const presets = getPresetsByKit("808");
		for (const p of presets) {
			expect(p.id).toBeTruthy();
			expect(p.name).toBeTruthy();
			expect(p.kit).toBe("808");
			expect(p.category).toBeTruthy();
			expect(p.synthRecipe).toBeDefined();
		}
	});

	it("getPresetByName finds a preset", () => {
		const preset = getPresetByName("808 Kick");
		expect(preset).toBeDefined();
		expect(preset!.kit).toBe("808");
		expect(preset!.category).toBe("kick");
	});

	it("getPresetByName returns undefined for unknown", () => {
		expect(getPresetByName("Nonexistent")).toBeUndefined();
	});

	it("total presets = 5 kits × 8 = 40", () => {
		expect(DRUM_PRESETS.length).toBe(40);
	});
});
