import { describe, it, expect } from "vitest";
import {
	createTrackConfig,
	createTrackState,
	createTrackPatternData,
	type TrackConfig,
	type TrackState,
} from "./trackConfig";

describe("trackConfig", () => {
	it("createTrackConfig produces valid defaults", () => {
		const config = createTrackConfig({ name: "Kick" });
		expect(config.id).toMatch(/^trk-/);
		expect(config.name).toBe("Kick");
		expect(config.mode).toBe("rhythm");
		expect(config.source).toBe("sample");
		expect(config.color).toBeTruthy();
	});

	it("createTrackConfig accepts overrides", () => {
		const config = createTrackConfig({
			name: "Bass",
			mode: "melody",
			source: "synth",
			color: "#ff0000",
		});
		expect(config.mode).toBe("melody");
		expect(config.source).toBe("synth");
		expect(config.color).toBe("#ff0000");
	});

	it("createTrackState wraps config with default controls", () => {
		const state = createTrackState({ name: "Lead" });
		expect(state.config.name).toBe("Lead");
		expect(state.control.volume).toBe(0.8);
		expect(state.control.pan).toBe(0);
		expect(state.control.muted).toBe(false);
		expect(state.control.solo).toBe(false);
	});

	it("createTrackPatternData produces empty arrays for given step count", () => {
		const data = createTrackPatternData(16);
		expect(data.grid).toHaveLength(16);
		expect(data.grid.every((v) => v === 0)).toBe(true);
		expect(data.noteGrid).toHaveLength(16);
		expect(data.pianoNotes).toHaveLength(0);
	});

	it("createTrackPatternData with 32 steps", () => {
		const data = createTrackPatternData(32);
		expect(data.grid).toHaveLength(32);
		expect(data.noteGrid).toHaveLength(32);
	});
});
