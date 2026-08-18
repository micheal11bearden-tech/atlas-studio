import { describe, it, expect } from "vitest";
import {
	PPQ,
	ticksPerStep,
	tickToBeat,
	beatToTick,
	stepToTick,
	tickToStep,
	snapTick,
	patternTicks,
	tickToSeconds,
	secondsToTick,
	SNAP_VALUES,
} from "./ticks";

describe("ticks", () => {
	it("PPQ is 480", () => {
		expect(PPQ).toBe(480);
	});

	it("ticksPerStep calculates correctly for 16 steps", () => {
		expect(ticksPerStep(16)).toBe(120);
	});

	it("ticksPerStep calculates correctly for 32 steps", () => {
		expect(ticksPerStep(32)).toBe(120);
	});

	it("tickToBeat converts correctly", () => {
		expect(tickToBeat(0)).toBe(0);
		expect(tickToBeat(480)).toBe(1);
		expect(tickToBeat(960)).toBe(2);
		expect(tickToBeat(240)).toBe(0.5);
	});

	it("beatToTick converts correctly", () => {
		expect(beatToTick(0)).toBe(0);
		expect(beatToTick(1)).toBe(480);
		expect(beatToTick(0.5)).toBe(240);
	});

	it("stepToTick converts correctly", () => {
		expect(stepToTick(0, 16)).toBe(0);
		expect(stepToTick(1, 16)).toBe(120);
		expect(stepToTick(4, 16)).toBe(480);
	});

	it("tickToStep converts correctly", () => {
		expect(tickToStep(0, 16)).toBe(0);
		expect(tickToStep(120, 16)).toBe(1);
		expect(tickToStep(480, 16)).toBe(4);
	});

	it("snapTick snaps to nearest grid value", () => {
		expect(snapTick(100, "1/4")).toBe(0);
		expect(snapTick(300, "1/4")).toBe(480);
		expect(snapTick(480, "1/4")).toBe(480);
	});

	it("snapTick with 1/16 snap", () => {
		expect(snapTick(50, "1/16")).toBe(0);
		expect(snapTick(80, "1/16")).toBe(120);
		expect(snapTick(120, "1/16")).toBe(120);
	});

	it("snapTick with none returns original", () => {
		expect(snapTick(123, "none")).toBe(123);
	});

	it("patternTicks returns total ticks for pattern", () => {
		expect(patternTicks(16)).toBe(16 * 120);
		expect(patternTicks(32)).toBe(32 * 120);
		expect(patternTicks(64)).toBe(64 * 120);
	});

	it("tickToSeconds converts correctly at 120 BPM", () => {
		// At 120 BPM, one beat = 0.5s, one tick = 0.5/480
		expect(tickToSeconds(0, 120)).toBe(0);
		expect(tickToSeconds(480, 120)).toBeCloseTo(0.5);
		expect(tickToSeconds(960, 120)).toBeCloseTo(1.0);
	});

	it("secondsToTick converts correctly at 120 BPM", () => {
		expect(secondsToTick(0, 120)).toBe(0);
		expect(secondsToTick(0.5, 120)).toBe(480);
		expect(secondsToTick(1.0, 120)).toBe(960);
	});

	it("SNAP_VALUES contains expected entries", () => {
		expect(SNAP_VALUES).toContain("1/4");
		expect(SNAP_VALUES).toContain("1/8");
		expect(SNAP_VALUES).toContain("1/16");
		expect(SNAP_VALUES).toContain("1/32");
		expect(SNAP_VALUES).toContain("none");
	});
});
