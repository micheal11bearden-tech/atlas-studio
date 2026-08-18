import { describe, it, expect } from "vitest";
import {
	SYNTH_PRESETS,
	PRESET_CATEGORIES,
	getPresetByName,
} from "./synthPresets";
import type { SynthPatch } from "./synth";

function validatePatch(patch: SynthPatch) {
	expect(patch.name).toBeTruthy();
	expect(patch.oscillators.length).toBeGreaterThanOrEqual(1);
	expect(patch.oscillators.length).toBeLessThanOrEqual(3);

	for (const osc of patch.oscillators) {
		expect(["sine", "square", "sawtooth", "triangle"]).toContain(osc.type);
		expect(osc.detune).toBeGreaterThanOrEqual(-100);
		expect(osc.detune).toBeLessThanOrEqual(100);
		expect(osc.gain).toBeGreaterThanOrEqual(0);
		expect(osc.gain).toBeLessThanOrEqual(1);
		expect(osc.octaveOffset).toBeGreaterThanOrEqual(-2);
		expect(osc.octaveOffset).toBeLessThanOrEqual(2);
	}

	expect(["lowpass", "highpass", "bandpass", "notch"]).toContain(patch.filter.type);
	expect(patch.filter.frequency).toBeGreaterThanOrEqual(20);
	expect(patch.filter.frequency).toBeLessThanOrEqual(20000);
	expect(patch.filter.resonance).toBeGreaterThanOrEqual(0.1);
	expect(patch.filter.resonance).toBeLessThanOrEqual(30);

	for (const env of [patch.ampEnvelope, patch.filterEnvelope]) {
		expect(env.attack).toBeGreaterThanOrEqual(0.001);
		expect(env.attack).toBeLessThanOrEqual(5);
		expect(env.decay).toBeGreaterThanOrEqual(0.001);
		expect(env.decay).toBeLessThanOrEqual(5);
		expect(env.sustain).toBeGreaterThanOrEqual(0);
		expect(env.sustain).toBeLessThanOrEqual(1);
		expect(env.release).toBeGreaterThanOrEqual(0.001);
		expect(env.release).toBeLessThanOrEqual(10);
	}

	expect(["sine", "square", "sawtooth", "triangle"]).toContain(patch.lfo.type);
	expect(patch.lfo.rate).toBeGreaterThanOrEqual(0.01);
	expect(patch.lfo.rate).toBeLessThanOrEqual(50);
	expect(patch.lfo.depth).toBeGreaterThanOrEqual(0);
	expect(patch.lfo.depth).toBeLessThanOrEqual(1);
	expect(["pitch", "filter", "amplitude"]).toContain(patch.lfo.target);
}

describe("SYNTH_PRESETS", () => {
	it("has at least 20 presets", () => {
		expect(SYNTH_PRESETS.length).toBeGreaterThanOrEqual(20);
	});

	it("all presets have unique names", () => {
		const names = SYNTH_PRESETS.map((p) => p.name);
		expect(new Set(names).size).toBe(names.length);
	});

	it.each(
		SYNTH_PRESETS.map((p) => [p.name, p]),
	)("preset '%s' has valid structure", (_name, patch) => {
		validatePatch(patch as SynthPatch);
	});
});

describe("PRESET_CATEGORIES", () => {
	it("has all expected categories", () => {
		expect(Object.keys(PRESET_CATEGORIES)).toEqual(
			expect.arrayContaining(["Bass", "Lead", "Pad", "Pluck", "Keys", "FX"]),
		);
	});

	it("every category preset exists in SYNTH_PRESETS", () => {
		const allNames = SYNTH_PRESETS.map((p) => p.name);
		for (const [, names] of Object.entries(PRESET_CATEGORIES)) {
			for (const name of names) {
				expect(allNames).toContain(name);
			}
		}
	});

	it("every preset is in exactly one category", () => {
		const allCategorized = Object.values(PRESET_CATEGORIES).flat();
		const presetNames = SYNTH_PRESETS.map((p) => p.name);
		for (const name of presetNames) {
			expect(allCategorized.filter((n) => n === name)).toHaveLength(1);
		}
	});
});

describe("getPresetByName", () => {
	it("returns preset for valid name", () => {
		const preset = getPresetByName("Acid Bass");
		expect(preset).toBeDefined();
		expect(preset!.name).toBe("Acid Bass");
	});

	it("returns undefined for unknown name", () => {
		expect(getPresetByName("Nonexistent")).toBeUndefined();
	});
});
