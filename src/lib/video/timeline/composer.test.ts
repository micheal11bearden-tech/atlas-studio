import { describe, it, expect } from "vitest";
import { composeTimeline } from "./composer";
import { createVideoTrack, createVideoClip, type VideoClipInstance } from "./types";
import { addClipToTrack } from "./operations";
import type { MediaItem } from "../../../components/MediaPool";

function makeMedia(id: string): MediaItem {
	return { id, name: `clip-${id}`, type: "video", path: `/tmp/${id}.mp4`, src: `file:///tmp/${id}.mp4` };
}

function clipAt(mediaId: string, startMs: number, durationSec: number): VideoClipInstance {
	const c = createVideoClip(mediaId, durationSec, startMs);
	return c;
}

describe("composeTimeline", () => {
	it("returns empty timeline for no tracks", () => {
		const result = composeTimeline([], [], {});
		expect(result.clips).toEqual([]);
		expect(result.durationSeconds).toBe(0);
	});

	it("composes a single track with one clip", () => {
		let t = createVideoTrack("V1");
		t = addClipToTrack(t, clipAt("m1", 0, 5));
		const media = [makeMedia("m1")];
		const result = composeTimeline([t], media, {});
		expect(result.clips).toHaveLength(1);
		expect(result.durationSeconds).toBe(5);
	});

	it("composes two clips sequentially by startMs", () => {
		let t = createVideoTrack("V1");
		t = addClipToTrack(t, clipAt("m1", 0, 3));
		t = addClipToTrack(t, clipAt("m2", 3000, 4));
		const media = [makeMedia("m1"), makeMedia("m2")];
		const result = composeTimeline([t], media, {});
		expect(result.clips).toHaveLength(2);
		expect(result.durationSeconds).toBe(7);
		expect(result.clips[0].startOnTimeline).toBe(0);
		expect(result.clips[1].startOnTimeline).toBe(3);
	});

	it("assigns trackIndex to clips from different tracks", () => {
		let v1 = createVideoTrack("V1");
		v1 = addClipToTrack(v1, clipAt("m1", 0, 5));
		let v2 = createVideoTrack("V2");
		v2 = addClipToTrack(v2, clipAt("m2", 1000, 3));
		const media = [makeMedia("m1"), makeMedia("m2")];
		const result = composeTimeline([v1, v2], media, {});
		expect(result.clips).toHaveLength(2);
		expect(result.clips[0].trackIndex).toBe(0);
		expect(result.clips[1].trackIndex).toBe(1);
	});

	it("skips invisible tracks", () => {
		let t = createVideoTrack("V1");
		t = addClipToTrack(t, clipAt("m1", 0, 5));
		t.visible = false;
		const media = [makeMedia("m1")];
		const result = composeTimeline([t], media, {});
		expect(result.clips).toHaveLength(0);
	});
});
