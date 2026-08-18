import { describe, it, expect } from "vitest";
import { computeSegmentKey, toSegmentIdentity } from "./segmentKey";

describe("computeSegmentKey", () => {
	const baseParams = {
		mediaItemId: "m1",
		sourcePath: "C:\\media\\clip.mp4",
		trim: { inPoint: 0, outPoint: 10 },
		effects: [] as import("../video/effects/types").EffectInstance[],
	};

	it("returns a 64-char hex digest", async () => {
		const key = await computeSegmentKey(baseParams);
		expect(key).toMatch(/^[0-9a-f]{64}$/);
	});

	it("is deterministic for identical params", async () => {
		const a = await computeSegmentKey(baseParams);
		const b = await computeSegmentKey({ ...baseParams });
		expect(a).toBe(b);
	});

	it("changes when trim changes", async () => {
		const a = await computeSegmentKey(baseParams);
		const b = await computeSegmentKey({
			...baseParams,
			trim: { inPoint: 0, outPoint: 11 },
		});
		expect(a).not.toBe(b);
	});

	it("changes when effects change", async () => {
		const a = await computeSegmentKey(baseParams);
		const b = await computeSegmentKey({
			...baseParams,
			effects: [{ id: "1", type: "brightness" as const, params: { amount: 0.9 }, enabled: true }],
		});
		expect(a).not.toBe(b);
	});

	it("changes when source path changes", async () => {
		const a = await computeSegmentKey(baseParams);
		const b = await computeSegmentKey({
			...baseParams,
			sourcePath: "D:\\other\\clip.mp4",
		});
		expect(a).not.toBe(b);
	});

	it("changes when speed changes", async () => {
		const a = await computeSegmentKey(baseParams);
		const b = await computeSegmentKey({
			...baseParams,
			effects: [{ id: "1", type: "speed" as const, params: { amount: 2.0 }, enabled: true }],
		});
		expect(a).not.toBe(b);
	});
});

describe("toSegmentIdentity", () => {
	it("converts seconds to milliseconds", () => {
		const identity = toSegmentIdentity({
			mediaItemId: "m1",
			sourcePath: "/video.mp4",
			trim: { inPoint: 1.5, outPoint: 10.25 },
			effects: [],
		});
		expect(identity.in_point_ms).toBe(1500);
		expect(identity.out_point_ms).toBe(10250);
	});

	it("extracts effects via bridge", () => {
		const identity = toSegmentIdentity({
			mediaItemId: "m1",
			sourcePath: "/video.mp4",
			trim: { inPoint: 0, outPoint: 5 },
			effects: [
				{ id: "1", type: "brightness" as const, params: { amount: 1.2 }, enabled: true },
				{ id: "2", type: "speed" as const, params: { amount: 2.0 }, enabled: true },
			],
		});
		expect(identity.effects.brightness).toBe(1.2);
		expect(identity.effects.speed).toBe(2.0);
		expect(identity.effects.contrast).toBe(1);
		expect(identity.effects.saturation).toBe(1);
	});
});
