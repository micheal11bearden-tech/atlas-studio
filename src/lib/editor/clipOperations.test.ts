import { describe, it, expect } from "vitest";
import type { TimelineClipInstance } from "../encoding/types";
import { DEFAULT_EFFECTS } from "../encoding/types";
import { splitClip, duplicateClip, removeClip, moveClip, flattenSpeedMap } from "./clipOperations";

function makeClip(overrides?: Partial<TimelineClipInstance>): TimelineClipInstance {
	return {
		id: "c1",
		mediaItemId: "m1",
		trim: { inPoint: 0, outPoint: 10 },
		effects: { ...DEFAULT_EFFECTS },
		loopCount: 1,
		...overrides,
	};
}

describe("splitClip", () => {
	it("splits at the given second", () => {
		const clip = makeClip({ trim: { inPoint: 2, outPoint: 8 } });
		const [left, right] = splitClip(clip, 5);

		expect(left.trim.inPoint).toBe(2);
		expect(left.trim.outPoint).toBe(5);
		expect(right.trim.inPoint).toBe(5);
		expect(right.trim.outPoint).toBe(8);
	});

	it("assigns new IDs to both halves", () => {
		const clip = makeClip();
		const [left, right] = splitClip(clip, 5);

		expect(left.id).not.toBe(clip.id);
		expect(right.id).not.toBe(clip.id);
		expect(left.id).not.toBe(right.id);
	});

	it("preserves mediaItemId and effects", () => {
		const clip = makeClip({ mediaItemId: "src1", effects: { brightness: 1.5, contrast: 1, saturation: 1, speed: 2 } });
		const [left, right] = splitClip(clip, 5);

		expect(left.mediaItemId).toBe("src1");
		expect(right.mediaItemId).toBe("src1");
		expect(left.effects.brightness).toBe(1.5);
		expect(right.effects.speed).toBe(2);
	});

	it("clamps split point to within trim bounds", () => {
		const clip = makeClip({ trim: { inPoint: 2, outPoint: 8 } });
		const [left, right] = splitClip(clip, 0);

		expect(left.trim.outPoint).toBeGreaterThan(clip.trim.inPoint);
		expect(right.trim.inPoint).toBeLessThan(clip.trim.outPoint);
	});
});

describe("duplicateClip", () => {
	it("creates a copy with a new ID", () => {
		const clip = makeClip();
		const copy = duplicateClip(clip);

		expect(copy.id).not.toBe(clip.id);
		expect(copy.mediaItemId).toBe(clip.mediaItemId);
		expect(copy.trim).toEqual(clip.trim);
		expect(copy.effects).toEqual(clip.effects);
	});

	it("deep-copies trim so edits are independent", () => {
		const clip = makeClip();
		const copy = duplicateClip(clip);
		copy.trim.inPoint = 5;

		expect(clip.trim.inPoint).toBe(0);
	});
});

describe("removeClip", () => {
	it("removes the clip by ID", () => {
		const clips = [makeClip({ id: "a" }), makeClip({ id: "b" }), makeClip({ id: "c" })];
		const result = removeClip(clips, "b");

		expect(result).toHaveLength(2);
		expect(result.map((c) => c.id)).toEqual(["a", "c"]);
	});

	it("returns same array contents when ID not found", () => {
		const clips = [makeClip({ id: "a" })];
		const result = removeClip(clips, "z");

		expect(result).toHaveLength(1);
	});
});

describe("moveClip", () => {
	it("moves a clip forward in the list", () => {
		const clips = [makeClip({ id: "a" }), makeClip({ id: "b" }), makeClip({ id: "c" })];
		const result = moveClip(clips, 0, 2);

		expect(result.map((c) => c.id)).toEqual(["b", "c", "a"]);
	});

	it("moves a clip backward in the list", () => {
		const clips = [makeClip({ id: "a" }), makeClip({ id: "b" }), makeClip({ id: "c" })];
		const result = moveClip(clips, 2, 0);

		expect(result.map((c) => c.id)).toEqual(["c", "a", "b"]);
	});

	it("returns same order when from equals to", () => {
		const clips = [makeClip({ id: "a" }), makeClip({ id: "b" })];
		const result = moveClip(clips, 1, 1);

		expect(result.map((c) => c.id)).toEqual(["a", "b"]);
	});
});

describe("flattenSpeedMap", () => {
	it("returns single segment with no keyframes", () => {
		const segments = flattenSpeedMap(0, 10, [], 1.0);
		expect(segments).toHaveLength(1);
		expect(segments[0].speed).toBe(1.0);
		expect(segments[0].inPointSec).toBe(0);
		expect(segments[0].outPointSec).toBe(10);
	});

	it("splits into segments at keyframes", () => {
		const segments = flattenSpeedMap(0, 10, [
			{ timeMs: 0, speed: 1.0 },
			{ timeMs: 5000, speed: 2.0 },
		], 1.0);
		expect(segments).toHaveLength(2);
		expect(segments[0].speed).toBe(1.0);
		expect(segments[0].outPointSec).toBe(5);
		expect(segments[1].speed).toBe(2.0);
		expect(segments[1].inPointSec).toBe(5);
		expect(segments[1].outPointSec).toBe(10);
	});

	it("creates freeze frame segment for speed 0", () => {
		const segments = flattenSpeedMap(0, 10, [
			{ timeMs: 0, speed: 1.0 },
			{ timeMs: 3000, speed: 0 },
			{ timeMs: 5000, speed: 1.0 },
		], 1.0);
		expect(segments).toHaveLength(3);
		expect(segments[1].isFreezeFrame).toBe(true);
		expect(segments[1].freezeDurationSec).toBe(2);
	});

	it("prepends base-speed segment when first keyframe is not at 0", () => {
		const segments = flattenSpeedMap(0, 10, [
			{ timeMs: 3000, speed: 2.0 },
		], 1.0);
		expect(segments).toHaveLength(2);
		expect(segments[0].speed).toBe(1.0);
		expect(segments[0].outPointSec).toBe(3);
		expect(segments[1].speed).toBe(2.0);
	});

	it("handles trim offset correctly", () => {
		const segments = flattenSpeedMap(5, 15, [
			{ timeMs: 0, speed: 0.5 },
		], 1.0);
		expect(segments).toHaveLength(1);
		expect(segments[0].inPointSec).toBe(5);
		expect(segments[0].outPointSec).toBe(15);
		expect(segments[0].speed).toBe(0.5);
	});
});
