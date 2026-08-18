import { describe, it, expect } from "vitest";
import { TEMPLATES, matchTemplates, type FillTemplate } from "./fillTemplates";

// ── Structural tests ──────────────────────────────────────────

describe("TEMPLATES", () => {
	it("has at least 15 entries", () => {
		expect(TEMPLATES.length).toBeGreaterThanOrEqual(15);
	});

	it("each template has required fields", () => {
		for (const t of TEMPLATES) {
			expect(t.id).toBeTruthy();
			expect(t.genre).toBeTruthy();
			expect(t.name).toBeTruthy();
			expect(t.trackRoles.length).toBeGreaterThan(0);
			expect(Object.keys(t.grids).length).toBeGreaterThan(0);
			expect([1, 2, 4]).toContain(t.lengthBeats);
		}
	});

	it("every grid has exactly 16 elements", () => {
		for (const t of TEMPLATES) {
			for (const [role, grid] of Object.entries(t.grids)) {
				expect(grid).toHaveLength(16);
				for (const vel of grid) {
					expect(vel).toBeGreaterThanOrEqual(0);
					expect(vel).toBeLessThanOrEqual(127);
				}
			}
		}
	});

	it("covers all 6 genres", () => {
		const genres = new Set(TEMPLATES.map((t) => t.genre));
		for (const g of ["trap", "house", "lofi", "breakbeat", "drill", "dnb"]) {
			expect(genres.has(g)).toBe(true);
		}
	});
});

// ── matchTemplates — genre filter ─────────────────────────────

describe("matchTemplates — genre filter", () => {
	it("returns only trap templates when genre='trap' and trap track names given", () => {
		const results = matchTemplates(["Snare", "Hi-Hat", "808 Bass"], "trap");
		expect(results.length).toBeGreaterThan(0);
		for (const t of results) {
			expect(t.genre).toBe("trap");
		}
	});

	it("returns only house templates when genre='house' and matching tracks given", () => {
		const results = matchTemplates(["Kick", "Snare", "Clap"], "house");
		expect(results.length).toBeGreaterThan(0);
		for (const t of results) {
			expect(t.genre).toBe("house");
		}
	});

	it("returns only drill templates when genre='drill'", () => {
		const results = matchTemplates(["Snare", "Hi-Hat", "808 Bass"], "drill");
		expect(results.length).toBeGreaterThan(0);
		for (const t of results) {
			expect(t.genre).toBe("drill");
		}
	});
});

// ── matchTemplates — no genre filter ─────────────────────────

describe("matchTemplates — no genre filter", () => {
	it("returns multiple genres when no genre specified", () => {
		const results = matchTemplates(["Kick", "Snare", "Hi-Hat", "808 Bass", "Clap"]);
		const genres = new Set(results.map((t) => t.genre));
		expect(genres.size).toBeGreaterThan(1);
	});

	it("returns empty array when no track names match any template", () => {
		const results = matchTemplates(["Guitar", "Violin", "Trumpet"]);
		expect(results).toHaveLength(0);
	});
});

// ── matchTemplates — fuzzy/normalisation matching ────────────

describe("matchTemplates — fuzzy matching", () => {
	it("matches '808 Bass' to bass/808 roles", () => {
		const results = matchTemplates(["808 Bass"], "trap");
		expect(results.length).toBeGreaterThan(0);
		const has808Role = results.some(
			(t) => t.trackRoles.includes("bass") || t.trackRoles.includes("808"),
		);
		expect(has808Role).toBe(true);
	});

	it("matches 'Open Hat' to openhat role (house)", () => {
		const results = matchTemplates(["Open Hat"], "house");
		expect(results.length).toBeGreaterThan(0);
		const hasOpenHat = results.some((t) =>
			t.trackRoles.some((r) => r.includes("hat") || r.includes("open")),
		);
		expect(hasOpenHat).toBe(true);
	});

	it("matches 'Clap' to clap role", () => {
		const results = matchTemplates(["Clap"], "trap");
		expect(results.length).toBeGreaterThan(0);
		const hasClap = results.some((t) => t.trackRoles.includes("clap"));
		expect(hasClap).toBe(true);
	});

	it("normalizes 'Hi-Hat' to match hihat role", () => {
		const results = matchTemplates(["Hi-Hat"]);
		expect(results.length).toBeGreaterThan(0);
	});

	it("normalizes 'SNARE DRUM' to match snare role", () => {
		const results = matchTemplates(["SNARE DRUM"]);
		expect(results.length).toBeGreaterThan(0);
	});

	it("normalizes 'kick_01' to match kick role", () => {
		const results = matchTemplates(["kick_01"]);
		expect(results.length).toBeGreaterThan(0);
	});

	it("matches mixed-case track list across genres", () => {
		const results = matchTemplates(["KICK", "snare", "hi-hat"]);
		const genres = new Set(results.map((t) => t.genre));
		expect(genres.size).toBeGreaterThan(1);
	});
});

// ── matchTemplates — edge cases ───────────────────────────────

describe("matchTemplates — edge cases", () => {
	it("handles empty track names array", () => {
		const results = matchTemplates([]);
		expect(results).toHaveLength(0);
	});

	it("returns FillTemplate objects with all required fields", () => {
		const results = matchTemplates(["Kick", "Snare"]);
		for (const t of results) {
			expect(t).toHaveProperty("id");
			expect(t).toHaveProperty("genre");
			expect(t).toHaveProperty("name");
			expect(t).toHaveProperty("trackRoles");
			expect(t).toHaveProperty("grids");
			expect(t).toHaveProperty("lengthBeats");
		}
	});

	it("unknown genre returns no results (all roles still checked)", () => {
		// An unknown genre means the genre filter excludes everything
		const results = matchTemplates(["Kick", "Snare"], "jazz");
		expect(results).toHaveLength(0);
	});
});
