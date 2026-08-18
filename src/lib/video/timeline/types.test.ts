import { describe, it, expect } from "vitest";
import {
	createVideoTrack,
	createAudioTrack,
	createTextTrack,
	createOverlayTrack,
	createVideoClip,
	isVideoTrack,
	isAudioTrack,
	isTextTrack,
	isOverlayTrack,
} from "./types";

describe("track factory functions", () => {
	it("creates a video track with correct type", () => {
		const t = createVideoTrack("V1");
		expect(t.type).toBe("video");
		expect(t.name).toBe("V1");
		expect(t.clips).toEqual([]);
		expect(t.visible).toBe(true);
		expect(t.locked).toBe(false);
	});

	it("creates audio, text, overlay tracks", () => {
		expect(createAudioTrack("A1").type).toBe("audio");
		expect(createTextTrack("T1").type).toBe("text");
		expect(createOverlayTrack("O1").type).toBe("overlay");
	});

	it("generates unique IDs per track", () => {
		const a = createVideoTrack("V1");
		const b = createVideoTrack("V2");
		expect(a.id).not.toBe(b.id);
	});
});

describe("type guards", () => {
	it("isVideoTrack returns true for video tracks", () => {
		expect(isVideoTrack(createVideoTrack("V1"))).toBe(true);
		expect(isVideoTrack(createAudioTrack("A1"))).toBe(false);
	});

	it("isAudioTrack returns true for audio tracks", () => {
		expect(isAudioTrack(createAudioTrack("A1"))).toBe(true);
		expect(isAudioTrack(createVideoTrack("V1"))).toBe(false);
	});

	it("isTextTrack returns true for text tracks", () => {
		expect(isTextTrack(createTextTrack("T1"))).toBe(true);
	});

	it("isOverlayTrack returns true for overlay tracks", () => {
		expect(isOverlayTrack(createOverlayTrack("O1"))).toBe(true);
	});
});

describe("createVideoClip", () => {
	it("creates a clip with default effects", () => {
		const clip = createVideoClip("media-1", 10);
		expect(clip.mediaItemId).toBe("media-1");
		expect(clip.trim).toEqual({ inPoint: 0, outPoint: 10 });
		expect(clip.effects).toEqual([]);
		expect(clip.loopCount).toBe(1);
	});
});
