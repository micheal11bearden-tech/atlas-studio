import { describe, it, expect } from "vitest";
import type { MediaItem } from "../../components/MediaPool";
import type { ClipEffects, ClipTrim, TimelineClipInstance } from "../encoding/types";
import { DEFAULT_EFFECTS, DEFAULT_IMAGE_DURATION } from "../encoding/types";
import { buildVideoTimeline } from "./buildVideoTimeline";

function media(partial: Partial<MediaItem> & Pick<MediaItem, "id" | "type">): MediaItem {
	return {
		id: partial.id,
		name: partial.name ?? "f",
		path: partial.path ?? "/x",
		src: partial.src ?? "asset://x",
		type: partial.type,
	};
}

function clip(
	id: string,
	mediaItemId: string,
	overrides?: Partial<TimelineClipInstance>,
): TimelineClipInstance {
	return {
		id,
		mediaItemId,
		trim: overrides?.trim ?? { inPoint: 0, outPoint: 10 },
		effects: overrides?.effects ?? { ...DEFAULT_EFFECTS },
		loopCount: overrides?.loopCount ?? 1,
		...overrides,
	};
}

describe("buildVideoTimeline", () => {
	it("includes images and excludes audio", () => {
		const items: MediaItem[] = [
			media({ id: "i1", type: "image", name: "a.png" }),
			media({ id: "a1", type: "audio", name: "b.mp3" }),
		];
		const clips = [
			clip("c1", "i1", { trim: { inPoint: 0, outPoint: DEFAULT_IMAGE_DURATION } }),
			clip("c2", "a1"),
		];
		const t = buildVideoTimeline(clips, items, {});
		expect(t.clips).toHaveLength(1);
		expect(t.durationSeconds).toBe(DEFAULT_IMAGE_DURATION);
	});

	it("builds one clip for a single video", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const clips = [clip("c1", "v1", { trim: { inPoint: 0, outPoint: 5.5 } })];
		const t = buildVideoTimeline(clips, items, { v1: 5.5 });
		expect(t.clips).toHaveLength(1);
		expect(t.clips[0]!.trim.outPoint).toBe(5.5);
		expect(t.clips[0]!.startOnTimeline).toBe(0);
		expect(t.durationSeconds).toBe(5.5);
	});

	it("orders all non-audio clips and sums duration", () => {
		const items: MediaItem[] = [
			media({ id: "v1", type: "video", name: "a.mp4" }),
			media({ id: "i1", type: "image", name: "x.png" }),
			media({ id: "v2", type: "video", name: "b.mp4" }),
		];
		const clips = [
			clip("c1", "v1", { trim: { inPoint: 0, outPoint: 2 } }),
			clip("c2", "i1", { trim: { inPoint: 0, outPoint: DEFAULT_IMAGE_DURATION } }),
			clip("c3", "v2", { trim: { inPoint: 0, outPoint: 3 } }),
		];
		const t = buildVideoTimeline(clips, items, { v1: 2, v2: 3 });
		expect(t.clips).toHaveLength(3);
		expect(t.clips[0]!.startOnTimeline).toBe(0);
		expect(t.clips[1]!.startOnTimeline).toBe(2);
		expect(t.clips[2]!.startOnTimeline).toBe(2 + DEFAULT_IMAGE_DURATION);
		expect(t.durationSeconds).toBe(2 + DEFAULT_IMAGE_DURATION + 3);
	});

	it("applies custom effects from clip instance", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const effects: ClipEffects = { brightness: 1.5, contrast: 2.0, saturation: 0.5, speed: 1.0 };
		const clips = [clip("c1", "v1", { effects })];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		const chain = t.clips[0]!.effects;
		expect(chain.find((e) => e.type === "brightness")?.params.amount).toBe(1.5);
		expect(chain.find((e) => e.type === "contrast")?.params.amount).toBe(2.0);
		expect(chain.find((e) => e.type === "saturation")?.params.amount).toBe(0.5);
	});

	it("applies custom trim from clip instance", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const trim: ClipTrim = { inPoint: 2, outPoint: 8 };
		const clips = [clip("c1", "v1", { trim })];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		expect(t.clips[0]!.trim.inPoint).toBe(2);
		expect(t.clips[0]!.trim.outPoint).toBe(8);
		expect(t.durationSeconds).toBe(6);
	});

	it("speed 2x halves timeline duration", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const effects: ClipEffects = { brightness: 1, contrast: 1, saturation: 1, speed: 2 };
		const clips = [clip("c1", "v1", { trim: { inPoint: 0, outPoint: 10 }, effects })];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		expect(t.durationSeconds).toBe(5);
	});

	it("speed and trim combine correctly", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const effects: ClipEffects = { brightness: 1, contrast: 1, saturation: 1, speed: 2 };
		const trim: ClipTrim = { inPoint: 5, outPoint: 15 };
		const clips = [clip("c1", "v1", { trim, effects })];
		const t = buildVideoTimeline(clips, items, { v1: 20 });
		expect(t.durationSeconds).toBe(5);
	});

	it("same source can appear multiple times as separate instances", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const clips = [
			clip("c1", "v1", { trim: { inPoint: 0, outPoint: 5 } }),
			clip("c2", "v1", { trim: { inPoint: 10, outPoint: 15 } }),
		];
		const t = buildVideoTimeline(clips, items, { v1: 20 });
		expect(t.clips).toHaveLength(2);
		expect(t.clips[0]!.trim.inPoint).toBe(0);
		expect(t.clips[1]!.trim.inPoint).toBe(10);
		expect(t.durationSeconds).toBe(10);
	});

	it("loopCount 3 expands to three timeline entries", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const clips = [clip("c1", "v1", { trim: { inPoint: 0, outPoint: 4 }, loopCount: 3 })];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		expect(t.clips).toHaveLength(3);
		expect(t.durationSeconds).toBe(12);
		expect(t.clips[0]!.startOnTimeline).toBe(0);
		expect(t.clips[1]!.startOnTimeline).toBe(4);
		expect(t.clips[2]!.startOnTimeline).toBe(8);
	});

	it("loopCount with speed combines correctly", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const effects: ClipEffects = { brightness: 1, contrast: 1, saturation: 1, speed: 2 };
		const clips = [clip("c1", "v1", { trim: { inPoint: 0, outPoint: 10 }, effects, loopCount: 2 })];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		expect(t.clips).toHaveLength(2);
		expect(t.durationSeconds).toBe(10);
	});

	it("section loop region expands within clip", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const clips = [clip("c1", "v1", {
			trim: { inPoint: 0, outPoint: 10 },
			loopRegions: [{ inPointMs: 2000, outPointMs: 4000, repeatCount: 3 }],
		})];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		// pre (0-2) + 3x loop (2-4) + tail (4-10) = 5 segments
		expect(t.clips).toHaveLength(5);
		expect(t.durationSeconds).toBe(2 + 3 * 2 + 6);
	});

	it("section loop at start has no pre segment", () => {
		const items: MediaItem[] = [media({ id: "v1", type: "video", name: "c.mp4" })];
		const clips = [clip("c1", "v1", {
			trim: { inPoint: 0, outPoint: 10 },
			loopRegions: [{ inPointMs: 0, outPointMs: 3000, repeatCount: 2 }],
		})];
		const t = buildVideoTimeline(clips, items, { v1: 10 });
		// 2x loop (0-3) + tail (3-10) = 3 segments
		expect(t.clips).toHaveLength(3);
		expect(t.durationSeconds).toBe(2 * 3 + 7);
	});
});
