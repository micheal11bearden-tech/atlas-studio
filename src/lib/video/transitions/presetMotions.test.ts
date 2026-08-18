import { describe, it, expect } from "vitest";
import {
	generateMotionKeyframes,
	MOTION_PRESET_CATALOG,
	type MotionPresetType,
} from "./presetMotions";

describe("MOTION_PRESET_CATALOG", () => {
	it("has entries for all categories", () => {
		const categories = new Set(MOTION_PRESET_CATALOG.map((p) => p.category));
		expect(categories.has("reveal")).toBe(true);
		expect(categories.has("directional")).toBe(true);
		expect(categories.has("dynamic")).toBe(true);
		expect(categories.has("3d")).toBe(true);
		expect(categories.has("stylized")).toBe(true);
	});

	it("has at least 20 presets", () => {
		expect(MOTION_PRESET_CATALOG.length).toBeGreaterThanOrEqual(20);
	});
});

describe("generateMotionKeyframes", () => {
	it("generates keyframe tracks for iris_open", () => {
		const tracks = generateMotionKeyframes("iris_open", 1000);
		expect(tracks.length).toBeGreaterThan(0);
		expect(tracks[0].keyframes.length).toBeGreaterThanOrEqual(2);
	});

	it("generates keyframe tracks for slide_left", () => {
		const tracks = generateMotionKeyframes("slide_left", 800);
		expect(tracks.length).toBeGreaterThan(0);
		const xTrack = tracks.find((t) => t.property.includes("x"));
		expect(xTrack).toBeDefined();
	});

	it("generates keyframe tracks for flip_toward", () => {
		const tracks = generateMotionKeyframes("flip_toward", 1000);
		const rotateTrack = tracks.find((t) => t.property.includes("rotateY"));
		expect(rotateTrack).toBeDefined();
	});

	it("uses the provided duration for keyframe timing", () => {
		const tracks = generateMotionKeyframes("iris_open", 2000);
		const lastKeyframe = tracks[0].keyframes[tracks[0].keyframes.length - 1];
		expect(lastKeyframe.timeMs).toBe(2000);
	});

	it("generates tracks for glitch_reveal", () => {
		const tracks = generateMotionKeyframes("glitch_reveal", 1000);
		expect(tracks.length).toBeGreaterThan(0);
	});

	it("all catalog entries produce valid keyframes", () => {
		for (const preset of MOTION_PRESET_CATALOG) {
			const tracks = generateMotionKeyframes(preset.type, 1000);
			expect(tracks.length).toBeGreaterThan(0);
			for (const track of tracks) {
				expect(track.keyframes.length).toBeGreaterThanOrEqual(2);
				for (const kf of track.keyframes) {
					expect(typeof kf.timeMs).toBe("number");
					expect(typeof kf.value).toBe("number");
				}
			}
		}
	});
});
