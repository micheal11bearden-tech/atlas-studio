import { describe, it, expect } from "vitest";
import { migrateV1toV2 } from "./migration";
import type { LegacyEditorStateV1 } from "../../editor/types";
import { DEFAULT_EFFECTS } from "../../encoding/types";
import { isVideoTrack } from "./types";

describe("migrateV1toV2", () => {
	it("converts flat timelineClips to a single video track", () => {
		const legacy: LegacyEditorStateV1 = {
			mediaItems: [{ id: "m1", name: "test.mp4", type: "video", path: "/tmp/test.mp4", src: "file:///tmp/test.mp4" }],
			timelineClips: [
				{
					id: "clip-1",
					mediaItemId: "m1",
					trim: { inPoint: 0, outPoint: 10 },
					effects: { brightness: 1.2, contrast: 1.0, saturation: 0.8, speed: 1.0 },
					loopCount: 1,
				},
			],
			selectedClipId: "clip-1",
			clipTransitions: {},
			clipDurations: { m1: 10 },
			clipFps: { m1: 30 },
		};

		const v2 = migrateV1toV2(legacy);
		expect(v2.tracks).toHaveLength(1);
		expect(isVideoTrack(v2.tracks[0])).toBe(true);

		if (isVideoTrack(v2.tracks[0])) {
			expect(v2.tracks[0].clips).toHaveLength(1);
			const clip = v2.tracks[0].clips[0];
			expect(clip.mediaItemId).toBe("m1");
			expect(clip.effects).toHaveLength(2);
			expect(clip.effects.find((e) => e.type === "brightness")?.params.amount).toBe(1.2);
			expect(clip.effects.find((e) => e.type === "saturation")?.params.amount).toBe(0.8);
		}
	});

	it("preserves mediaItems, transitions, durations, fps", () => {
		const legacy: LegacyEditorStateV1 = {
			mediaItems: [{ id: "m1", name: "test.mp4", type: "video", path: "/tmp/test.mp4", src: "file:///tmp/test.mp4" }],
			timelineClips: [],
			selectedClipId: null,
			clipTransitions: { "c1": { type: "crossfade", durationMs: 500 } },
			clipDurations: { m1: 10 },
			clipFps: { m1: 30 },
		};

		const v2 = migrateV1toV2(legacy);
		expect(v2.mediaItems).toEqual(legacy.mediaItems);
		expect(v2.clipTransitions).toEqual(legacy.clipTransitions);
		expect(v2.clipDurations).toEqual(legacy.clipDurations);
		expect(v2.clipFps).toEqual(legacy.clipFps);
	});

	it("omits effects at default values during migration", () => {
		const legacy: LegacyEditorStateV1 = {
			mediaItems: [],
			timelineClips: [
				{
					id: "clip-1",
					mediaItemId: "m1",
					trim: { inPoint: 0, outPoint: 5 },
					effects: { ...DEFAULT_EFFECTS },
					loopCount: 1,
				},
			],
			selectedClipId: null,
			clipTransitions: {},
			clipDurations: {},
			clipFps: {},
		};

		const v2 = migrateV1toV2(legacy);
		if (isVideoTrack(v2.tracks[0])) {
			expect(v2.tracks[0].clips[0].effects).toEqual([]);
		}
	});
});
