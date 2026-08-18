import { describe, it, expect } from "vitest";
import { BEAT_STARTERS, getStarterByGenre, loadStarter } from "./starters";

describe("starters", () => {
	it("exports 6 starters", () => {
		expect(BEAT_STARTERS).toHaveLength(6);
	});

	it("each starter has required fields", () => {
		for (const s of BEAT_STARTERS) {
			expect(s.id).toBeTruthy();
			expect(s.name).toBeTruthy();
			expect(s.genre).toBeTruthy();
			expect(s.bpm).toBeGreaterThanOrEqual(40);
			expect(s.bpm).toBeLessThanOrEqual(300);
			expect(s.tracks.length).toBeGreaterThan(0);
			expect(Object.keys(s.pattern).length).toBeGreaterThan(0);
		}
	});

	it("each starter has pattern data for every track", () => {
		for (const s of BEAT_STARTERS) {
			for (const track of s.tracks) {
				expect(s.pattern[track.id]).toBeDefined();
				const data = s.pattern[track.id]!;
				expect(data.grid.length).toBe(16);
			}
		}
	});

	it("getStarterByGenre finds Trap", () => {
		const starter = getStarterByGenre("Trap");
		expect(starter).toBeDefined();
		expect(starter!.genre).toBe("Trap");
	});

	it("loadStarter returns tracks and scene", () => {
		const result = loadStarter(BEAT_STARTERS[0]);
		expect(result.tracks.length).toBeGreaterThan(0);
		expect(Object.keys(result.scene.trackData).length).toBeGreaterThan(0);
		expect(result.bpm).toBeGreaterThan(0);
	});
});
