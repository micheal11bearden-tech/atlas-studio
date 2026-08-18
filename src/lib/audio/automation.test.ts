import { describe, it, expect } from "vitest";
import {
	createAutomationLane,
	getValueAtTick,
	addBreakpoint,
	removeBreakpoint,
	moveBreakpoint,
	TARGET_RANGES,
} from "./automation";

describe("automation", () => {
	describe("createAutomationLane", () => {
		it("creates lane with defaults", () => {
			const lane = createAutomationLane({ trackId: "trk-1", target: "volume" });
			expect(lane.id).toMatch(/^auto-/);
			expect(lane.trackId).toBe("trk-1");
			expect(lane.target).toBe("volume");
			expect(lane.breakpoints).toEqual([]);
			expect(lane.enabled).toBe(true);
			expect(lane.color).toBeTruthy();
		});
	});

	describe("getValueAtTick", () => {
		it("returns null for empty lane", () => {
			const lane = createAutomationLane({ trackId: "t", target: "volume" });
			expect(getValueAtTick(lane, 100)).toBeNull();
		});

		it("returns first breakpoint value before first tick", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 100, 0.5);
			expect(getValueAtTick(lane, 0)).toBe(0.5);
			expect(getValueAtTick(lane, 50)).toBe(0.5);
		});

		it("returns last breakpoint value after last tick", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 0, 0);
			lane = addBreakpoint(lane, 100, 1);
			expect(getValueAtTick(lane, 200)).toBe(1);
		});

		it("interpolates linearly between breakpoints", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 0, 0, "linear");
			lane = addBreakpoint(lane, 100, 1, "linear");
			expect(getValueAtTick(lane, 50)).toBeCloseTo(0.5);
			expect(getValueAtTick(lane, 25)).toBeCloseTo(0.25);
			expect(getValueAtTick(lane, 75)).toBeCloseTo(0.75);
		});

		it("uses step interpolation", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 0, 0.2, "step");
			lane = addBreakpoint(lane, 100, 0.8, "linear");
			expect(getValueAtTick(lane, 50)).toBe(0.2);
			expect(getValueAtTick(lane, 99)).toBe(0.2);
			expect(getValueAtTick(lane, 100)).toBe(0.8);
		});

		it("uses exponential interpolation", () => {
			let lane = createAutomationLane({ trackId: "t", target: "filterFrequency" });
			lane = addBreakpoint(lane, 0, 100, "exponential");
			lane = addBreakpoint(lane, 100, 10000, "exponential");
			const mid = getValueAtTick(lane, 50)!;
			expect(mid).toBeGreaterThan(100);
			expect(mid).toBeLessThan(10000);
			expect(mid).toBeCloseTo(1000, -1);
		});
	});

	describe("addBreakpoint", () => {
		it("adds and sorts breakpoints", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 200, 0.8);
			lane = addBreakpoint(lane, 50, 0.2);
			lane = addBreakpoint(lane, 100, 0.5);
			expect(lane.breakpoints.map((b) => b.tick)).toEqual([50, 100, 200]);
		});

		it("replaces breakpoint at same tick", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 100, 0.5);
			lane = addBreakpoint(lane, 100, 0.9);
			expect(lane.breakpoints).toHaveLength(1);
			expect(lane.breakpoints[0].value).toBe(0.9);
		});
	});

	describe("removeBreakpoint", () => {
		it("removes breakpoint at tick", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 0, 0);
			lane = addBreakpoint(lane, 100, 1);
			lane = removeBreakpoint(lane, 0);
			expect(lane.breakpoints).toHaveLength(1);
			expect(lane.breakpoints[0].tick).toBe(100);
		});
	});

	describe("moveBreakpoint", () => {
		it("moves breakpoint to new position and re-sorts", () => {
			let lane = createAutomationLane({ trackId: "t", target: "volume" });
			lane = addBreakpoint(lane, 0, 0);
			lane = addBreakpoint(lane, 100, 0.5);
			lane = addBreakpoint(lane, 200, 1);
			lane = moveBreakpoint(lane, 100, 150, 0.7);
			expect(lane.breakpoints.map((b) => b.tick)).toEqual([0, 150, 200]);
			expect(lane.breakpoints[1].value).toBe(0.7);
		});
	});

	describe("TARGET_RANGES", () => {
		it("has ranges for all targets", () => {
			const targets = Object.keys(TARGET_RANGES);
			expect(targets.length).toBeGreaterThanOrEqual(10);
			for (const t of targets) {
				const [min, max] = TARGET_RANGES[t as keyof typeof TARGET_RANGES];
				expect(min).toBeLessThan(max);
			}
		});
	});
});
