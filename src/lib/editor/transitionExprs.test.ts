import { describe, it, expect } from "vitest";
import { TRANSITION_EXPR_MAP, combineEasingAndTransition, hasTransitionExpr } from "./transitionExprs";
import { EASING_CATALOG } from "./easings";
import { XFADE_MAP } from "./transitions";

describe("TRANSITION_EXPR_MAP", () => {
	it("every expression uses ld(0) for eased progress", () => {
		for (const [name, expr] of Object.entries(TRANSITION_EXPR_MAP)) {
			expect(expr, `${name} should reference ld(0)`).toContain("ld(0)");
		}
	});

	it("covers most xfade transitions", () => {
		const xfadeNames = new Set(Object.values(XFADE_MAP));
		const exprNames = new Set(Object.keys(TRANSITION_EXPR_MAP));
		const missing = [...xfadeNames].filter((n) => !exprNames.has(n));
		// hblur and distance are NATIVE (no expression equivalent)
		expect(missing).toEqual(expect.arrayContaining(["hblur", "distance"]));
		expect(missing.length).toBeLessThanOrEqual(2);
	});
});

describe("EASING_CATALOG", () => {
	it("every easing expression stores progress in st(0,...)", () => {
		for (const easing of EASING_CATALOG) {
			expect(easing.expr, `${easing.type} should use st(0,`).toContain("st(0,");
		}
	});

	it("has no duplicate types", () => {
		const types = EASING_CATALOG.map((e) => e.type);
		expect(new Set(types).size).toBe(types.length);
	});
});

describe("combineEasingAndTransition", () => {
	it("joins easing and transition with semicolon", () => {
		const result = combineEasingAndTransition("st(0,P*P)", "A*ld(0)+B*(1-ld(0))");
		expect(result).toBe("st(0,P*P);A*ld(0)+B*(1-ld(0))");
	});
});

describe("hasTransitionExpr", () => {
	it("returns true for transitions with expressions", () => {
		expect(hasTransitionExpr("fade")).toBe(true);
		expect(hasTransitionExpr("wipeleft")).toBe(true);
		expect(hasTransitionExpr("zoomin")).toBe(true);
	});

	it("returns false for NATIVE transitions", () => {
		expect(hasTransitionExpr("hblur")).toBe(false);
		expect(hasTransitionExpr("distance")).toBe(false);
	});
});
