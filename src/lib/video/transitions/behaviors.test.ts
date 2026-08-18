import { describe, it, expect } from "vitest";
import { evaluateBehavior, applyBehaviors } from "./behaviors";
import type { Behavior, SpinBehavior, OscillateBehavior, PulseBehavior, OrbitBehavior, ThrowBehavior, WiggleBehavior } from "./types";
import { DEFAULT_TRANSFORM_3D } from "./types";

describe("evaluateBehavior", () => {
	it("returns zero delta for disabled behavior", () => {
		const spin: SpinBehavior = {
			id: "s1", type: "spin", enabled: false,
			startMs: 0, endMs: null, axis: "z", speed: 360,
		};
		const delta = evaluateBehavior(spin, 500, 1000);
		expect(delta.rotateZ).toBe(0);
	});

	it("spin produces rotation proportional to elapsed time", () => {
		const spin: SpinBehavior = {
			id: "s1", type: "spin", enabled: true,
			startMs: 0, endMs: null, axis: "z", speed: 360,
		};
		const delta = evaluateBehavior(spin, 1000, 2000);
		expect(delta.rotateZ).toBe(360);
	});

	it("spin respects startMs offset", () => {
		const spin: SpinBehavior = {
			id: "s1", type: "spin", enabled: true,
			startMs: 500, endMs: null, axis: "z", speed: 360,
		};
		const delta = evaluateBehavior(spin, 250, 1000);
		expect(delta.rotateZ).toBe(0);
	});

	it("oscillate produces sine wave on property", () => {
		const osc: OscillateBehavior = {
			id: "o1", type: "oscillate", enabled: true,
			startMs: 0, endMs: null,
			property: "x", amplitude: 100, frequency: 1, phase: 0,
		};
		const atQuarter = evaluateBehavior(osc, 250, 1000);
		expect(atQuarter.x).toBeCloseTo(100, 0);

		const atHalf = evaluateBehavior(osc, 500, 1000);
		expect(atHalf.x).toBeCloseTo(0, 0);
	});

	it("pulse oscillates scale between min and max", () => {
		const pulse: PulseBehavior = {
			id: "p1", type: "pulse", enabled: true,
			startMs: 0, endMs: null,
			scaleMin: 0.5, scaleMax: 1.5, frequency: 1,
		};
		const atStart = evaluateBehavior(pulse, 0, 1000);
		expect(atStart.scale).toBeCloseTo(0, 1);

		const atQuarter = evaluateBehavior(pulse, 250, 1000);
		expect(atQuarter.scale).toBeCloseTo(0.5, 1);
	});

	it("orbit produces circular motion", () => {
		const orbit: OrbitBehavior = {
			id: "orb1", type: "orbit", enabled: true,
			startMs: 0, endMs: null,
			radiusX: 100, radiusY: 50, speed: 1, phase: 0,
		};
		const atStart = evaluateBehavior(orbit, 0, 1000);
		expect(atStart.x).toBeCloseTo(100, 0);
		expect(atStart.y).toBeCloseTo(0, 0);
	});

	it("throw decelerates over time", () => {
		const thr: ThrowBehavior = {
			id: "t1", type: "throw", enabled: true,
			startMs: 0, endMs: null,
			velocityX: 100, velocityY: 0, deceleration: 5,
		};
		const at100 = evaluateBehavior(thr, 100, 1000);
		const at200 = evaluateBehavior(thr, 200, 1000);
		const at800 = evaluateBehavior(thr, 800, 1000);
		const at900 = evaluateBehavior(thr, 900, 1000);
		const earlyGain = at200.x - at100.x;
		const lateGain = at900.x - at800.x;
		expect(lateGain).toBeLessThan(earlyGain);
	});

	it("wiggle produces non-zero values", () => {
		const wig: WiggleBehavior = {
			id: "w1", type: "wiggle", enabled: true,
			startMs: 0, endMs: null,
			property: "x", amount: 50, frequency: 10, seed: 42,
		};
		const delta = evaluateBehavior(wig, 500, 1000);
		expect(delta.x).not.toBe(0);
	});
});

describe("applyBehaviors", () => {
	it("adds behavior deltas to base transform", () => {
		const behaviors: Behavior[] = [
			{ id: "s1", type: "spin", enabled: true, startMs: 0, endMs: null, axis: "z", speed: 180 },
		];
		const result = applyBehaviors(behaviors, { ...DEFAULT_TRANSFORM_3D }, 1000, 2000);
		expect(result.rotateZ).toBeCloseTo(180, 0);
	});

	it("stacks multiple behaviors", () => {
		const behaviors: Behavior[] = [
			{ id: "s1", type: "spin", enabled: true, startMs: 0, endMs: null, axis: "z", speed: 90 },
			{ id: "o1", type: "oscillate", enabled: true, startMs: 0, endMs: null, property: "x", amplitude: 50, frequency: 1, phase: 0 },
		];
		const result = applyBehaviors(behaviors, { ...DEFAULT_TRANSFORM_3D }, 250, 1000);
		expect(result.rotateZ).toBeCloseTo(22.5, 0);
		expect(result.x).toBeCloseTo(50, 0);
	});

	it("clamps opacity to [0, 1]", () => {
		const behaviors: Behavior[] = [
			{ id: "o1", type: "oscillate", enabled: true, startMs: 0, endMs: null, property: "opacity", amplitude: 2, frequency: 1, phase: 0 },
		];
		const result = applyBehaviors(behaviors, { ...DEFAULT_TRANSFORM_3D }, 250, 1000);
		expect(result.opacity).toBeLessThanOrEqual(1);
		expect(result.opacity).toBeGreaterThanOrEqual(0);
	});
});
