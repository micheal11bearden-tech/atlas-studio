import { describe, it, expect } from "vitest";
import {
	BUILT_IN_PRESETS,
	getPreset,
	getPresetsByCategory,
	buildPresetScene,
} from "./presets";

describe("BUILT_IN_PRESETS", () => {
	it("has at least 30 presets", () => {
		expect(BUILT_IN_PRESETS.length).toBeGreaterThanOrEqual(30);
	});

	it("every preset has a unique id", () => {
		const ids = BUILT_IN_PRESETS.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("every preset has a category", () => {
		for (const preset of BUILT_IN_PRESETS) {
			expect(preset.category).toBeTruthy();
		}
	});
});

describe("getPreset", () => {
	it("returns a preset by id", () => {
		const first = BUILT_IN_PRESETS[0];
		expect(getPreset(first.id)?.id).toBe(first.id);
	});

	it("returns undefined for unknown id", () => {
		expect(getPreset("nonexistent")).toBeUndefined();
	});
});

describe("getPresetsByCategory", () => {
	it("filters presets by category", () => {
		const reveals = getPresetsByCategory("reveal");
		expect(reveals.length).toBeGreaterThan(0);
		for (const p of reveals) {
			expect(p.category).toBe("reveal");
		}
	});
});

describe("buildPresetScene", () => {
	it("creates a full TransitionScene from a preset id", () => {
		const first = BUILT_IN_PRESETS[0];
		const scene = buildPresetScene(first.id, 1000);
		expect(scene).toBeDefined();
		expect(scene!.nodes.length).toBeGreaterThan(0);
		expect(scene!.durationMs).toBe(1000);
		expect(scene!.presetMotion).toBe(first.id);
	});

	it("returns undefined for unknown preset", () => {
		expect(buildPresetScene("nope", 1000)).toBeUndefined();
	});
});
