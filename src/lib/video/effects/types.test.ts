import { describe, it, expect } from "vitest";
import {
	EFFECT_PARAM_DEFS,
	createEffectInstance,
	clampEffectParams,
	ALL_EFFECT_TYPES,
} from "./types";

describe("EFFECT_PARAM_DEFS", () => {
	it("has a definition for every effect type", () => {
		for (const type of ALL_EFFECT_TYPES) {
			expect(EFFECT_PARAM_DEFS[type]).toBeDefined();
			expect(EFFECT_PARAM_DEFS[type].length).toBeGreaterThan(0);
		}
	});

	it("every param def has valid min <= default <= max", () => {
		for (const type of ALL_EFFECT_TYPES) {
			for (const p of EFFECT_PARAM_DEFS[type]) {
				expect(p.min).toBeLessThanOrEqual(p.defaultValue);
				expect(p.defaultValue).toBeLessThanOrEqual(p.max);
			}
		}
	});
});

describe("createEffectInstance", () => {
	it("creates an instance with default params", () => {
		const inst = createEffectInstance("blur");
		expect(inst.type).toBe("blur");
		expect(inst.enabled).toBe(true);
		expect(inst.params.radius).toBe(EFFECT_PARAM_DEFS.blur[0].defaultValue);
	});

	it("generates unique IDs", () => {
		const a = createEffectInstance("blur");
		const b = createEffectInstance("blur");
		expect(a.id).not.toBe(b.id);
	});
});

describe("clampEffectParams", () => {
	it("clamps out-of-range values", () => {
		const clamped = clampEffectParams("brightness", { amount: 999 });
		const def = EFFECT_PARAM_DEFS.brightness[0];
		expect(clamped.amount).toBe(def.max);
	});

	it("ignores unknown param keys", () => {
		const clamped = clampEffectParams("brightness", { amount: 1.0, bogus: 42 });
		expect("bogus" in clamped).toBe(false);
	});
});
