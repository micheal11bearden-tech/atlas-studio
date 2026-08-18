import { describe, it, expect } from "vitest";
import {
	addClipToTrack,
	removeClipFromTrack,
	moveClipInTrack,
	splitVideoClip,
	addTrack,
	removeTrack,
	moveTrack,
} from "./operations";
import { createVideoTrack, createVideoClip, type Track } from "./types";

describe("addClipToTrack", () => {
	it("appends a clip to the track", () => {
		const track = createVideoTrack("V1");
		const clip = createVideoClip("m1", 5);
		const updated = addClipToTrack(track, clip);
		expect(updated.clips).toHaveLength(1);
		expect(updated.clips[0].id).toBe(clip.id);
	});

	it("does not mutate original track", () => {
		const track = createVideoTrack("V1");
		const clip = createVideoClip("m1", 5);
		addClipToTrack(track, clip);
		expect(track.clips).toHaveLength(0);
	});
});

describe("removeClipFromTrack", () => {
	it("removes the clip by ID", () => {
		const track = createVideoTrack("V1");
		const clip = createVideoClip("m1", 5);
		const withClip = addClipToTrack(track, clip);
		const removed = removeClipFromTrack(withClip, clip.id);
		expect(removed.clips).toHaveLength(0);
	});
});

describe("moveClipInTrack", () => {
	it("moves a clip from one index to another", () => {
		const track = createVideoTrack("V1");
		const c1 = createVideoClip("m1", 5);
		const c2 = createVideoClip("m2", 5);
		const c3 = createVideoClip("m3", 5);
		let t = addClipToTrack(track, c1);
		t = addClipToTrack(t, c2);
		t = addClipToTrack(t, c3);
		const moved = moveClipInTrack(t, 0, 2);
		expect(moved.clips[0].id).toBe(c2.id);
		expect(moved.clips[2].id).toBe(c1.id);
	});
});

describe("splitVideoClip", () => {
	it("splits a clip at the given second", () => {
		const clip = createVideoClip("m1", 10);
		const [left, right] = splitVideoClip(clip, 4);
		expect(left.trim.outPoint).toBe(4);
		expect(right.trim.inPoint).toBe(4);
		expect(left.id).not.toBe(right.id);
		expect(left.id).not.toBe(clip.id);
	});
});

describe("track list operations", () => {
	it("addTrack appends a track", () => {
		const tracks: Track[] = [createVideoTrack("V1")];
		const newTrack = createVideoTrack("V2");
		const updated = addTrack(tracks, newTrack);
		expect(updated).toHaveLength(2);
		expect(updated[1].name).toBe("V2");
	});

	it("removeTrack removes by ID", () => {
		const t1 = createVideoTrack("V1");
		const t2 = createVideoTrack("V2");
		const updated = removeTrack([t1, t2], t1.id);
		expect(updated).toHaveLength(1);
		expect(updated[0].id).toBe(t2.id);
	});

	it("moveTrack reorders", () => {
		const t1 = createVideoTrack("V1");
		const t2 = createVideoTrack("V2");
		const t3 = createVideoTrack("V3");
		const moved = moveTrack([t1, t2, t3], 0, 2);
		expect(moved[0].id).toBe(t2.id);
		expect(moved[2].id).toBe(t1.id);
	});
});
