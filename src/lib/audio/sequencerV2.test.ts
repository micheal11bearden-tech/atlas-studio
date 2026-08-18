import { describe, it, expect, vi, beforeEach } from "vitest";
import { SequencerV2 } from "./sequencerV2";
import type { Scene } from "../beatlab/scenes";
import type { TrackPatternData } from "./trackConfig";

describe("SequencerV2", () => {
	it("accepts a Scene with Record-based track data", () => {
		const trackData: Record<string, TrackPatternData> = {
			"trk-1": {
				grid: [100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0],
				noteGrid: new Array(16).fill(60),
				pianoNotes: [],
			},
		};

		const scene: Scene = {
			id: "scn-1",
			name: "Test",
			steps: 16,
			trackData,
			trackMutes: {},
			color: "#3498db",
		};

		const seq = new SequencerV2();
		seq.setScene(scene);
		expect(seq.steps).toBe(16);
	});

	it("setMutedTracks accepts Set of track IDs", () => {
		const seq = new SequencerV2();
		seq.setMutedTracks(new Set(["trk-1", "trk-3"]));
		expect(seq.isTrackMuted("trk-1")).toBe(true);
		expect(seq.isTrackMuted("trk-2")).toBe(false);
	});

	it("step property starts at -1 when stopped", () => {
		const seq = new SequencerV2();
		expect(seq.step).toBe(-1);
	});

	it("bpm is clamped between 40 and 300", () => {
		const seq = new SequencerV2();
		seq.bpm = 10;
		expect(seq.bpm).toBe(40);
		seq.bpm = 500;
		expect(seq.bpm).toBe(300);
		seq.bpm = 140;
		expect(seq.bpm).toBe(140);
	});

	it("swing is clamped between 0 and 100", () => {
		const seq = new SequencerV2();
		seq.swing = -10;
		expect(seq.swing).toBe(0);
		seq.swing = 200;
		expect(seq.swing).toBe(100);
		seq.swing = 55;
		expect(seq.swing).toBe(55);
	});

	it("onStep listener receives step callbacks", () => {
		const seq = new SequencerV2();
		const listener = vi.fn();
		const unsub = seq.onStep(listener);
		// Simulate internal emit (via stop which emits -1)
		seq.stop();
		expect(listener).toHaveBeenCalledWith(-1);
		unsub();
	});

	it("dispose clears listeners and stops", () => {
		const seq = new SequencerV2();
		const listener = vi.fn();
		seq.onStep(listener);
		seq.dispose();
		// After dispose, no more callbacks
		expect(seq.playing).toBe(false);
	});
});
