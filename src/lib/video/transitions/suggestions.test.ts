import { describe, it, expect } from "vitest";
import { suggestTransitions } from "./suggestions";

describe("suggestTransitions", () => {
	it("returns suggestions for a given context", () => {
		const results = suggestTransitions({ durationMs: 800, mood: "energetic" });
		expect(results.length).toBeGreaterThan(0);
		expect(results.length).toBeLessThanOrEqual(8);
	});

	it("each suggestion has required fields", () => {
		const results = suggestTransitions({ durationMs: 1000, mood: "calm", genre: "vlog" });
		for (const s of results) {
			expect(s.presetId).toBeTruthy();
			expect(s.label).toBeTruthy();
			expect(s.reason).toBeTruthy();
			expect(s.confidence).toBeGreaterThan(0);
			expect(s.confidence).toBeLessThanOrEqual(1);
		}
	});

	it("sorts by confidence descending", () => {
		const results = suggestTransitions({ durationMs: 600, mood: "dramatic", genre: "cinematic" });
		for (let i = 1; i < results.length; i++) {
			expect(results[i].confidence).toBeLessThanOrEqual(results[i - 1].confidence);
		}
	});

	it("returns results even without mood/genre (duration-based)", () => {
		const results = suggestTransitions({ durationMs: 500 });
		expect(results.length).toBeGreaterThan(0);
	});

	it("prefers dynamic/3d for energetic high-tempo context", () => {
		const results = suggestTransitions({ durationMs: 1000, mood: "energetic", tempo: 140 });
		const topCategories = results.slice(0, 4).map((r) => r.category);
		const hasDynamicOr3d = topCategories.some((c) => c === "dynamic" || c === "3d");
		expect(hasDynamicOr3d).toBe(true);
	});
});
