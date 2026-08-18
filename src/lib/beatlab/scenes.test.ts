import { describe, it, expect } from "vitest";
import {
	createScene,
	addTrackToScene,
	removeTrackFromScene,
	duplicateScene,
	getTrackData,
	type Scene,
} from "./scenes";

describe("scenes", () => {
	it("createScene produces empty scene with given name and steps", () => {
		const scene = createScene("Verse", 16);
		expect(scene.id).toMatch(/^scn-/);
		expect(scene.name).toBe("Verse");
		expect(scene.steps).toBe(16);
		expect(Object.keys(scene.trackData).length).toBe(0);
		expect(Object.keys(scene.trackMutes).length).toBe(0);
	});

	it("addTrackToScene inserts empty pattern data", () => {
		const scene = createScene("A", 16);
		const updated = addTrackToScene(scene, "trk-1");
		expect(updated.trackData["trk-1"]).toBeDefined();
		const data = updated.trackData["trk-1"]!;
		expect(data.grid).toHaveLength(16);
		expect(data.noteGrid).toHaveLength(16);
		expect(data.pianoNotes).toHaveLength(0);
	});

	it("removeTrackFromScene removes track data and mute", () => {
		let scene = createScene("A", 16);
		scene = addTrackToScene(scene, "trk-1");
		scene = { ...scene, trackMutes: { ...scene.trackMutes, "trk-1": true } };
		const updated = removeTrackFromScene(scene, "trk-1");
		expect(updated.trackData["trk-1"]).toBeUndefined();
		expect(updated.trackMutes["trk-1"]).toBeUndefined();
	});

	it("duplicateScene deep-copies all data with new ID", () => {
		let scene = createScene("Original", 16);
		scene = addTrackToScene(scene, "trk-1");
		scene.trackData["trk-1"]!.grid[0] = 100;

		const copy = duplicateScene(scene, "Copy");
		expect(copy.id).not.toBe(scene.id);
		expect(copy.name).toBe("Copy");
		expect(copy.trackData["trk-1"]!.grid[0]).toBe(100);

		// Verify deep copy — mutation doesn't propagate
		copy.trackData["trk-1"]!.grid[0] = 50;
		expect(scene.trackData["trk-1"]!.grid[0]).toBe(100);
	});

	it("getTrackData returns empty data for unknown track", () => {
		const scene = createScene("A", 32);
		const data = getTrackData(scene, "nonexistent");
		expect(data.grid).toHaveLength(32);
		expect(data.grid.every((v) => v === 0)).toBe(true);
	});
});
