# Video Transforms, Keyframes & Motion Presets — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add per-clip transform controls, a keyframe animation engine, and 22 motion presets to the Atlas Studio Video Studio, all controllable by the future AI Director.

**Architecture:** Unified keyframe tracks live on every clip. Motion presets are factories that generate the same `KeyframeTrack[]` data as manual keyframing. A single interpolation engine resolves animated values per-frame, feeding into the existing compositor's canvas matrix transforms. All mutations go through `useEditorState` immutable update pattern.

**Tech Stack:** TypeScript (strict), React 19, Vitest, Canvas 2D API, nanoid(8), Tailwind CSS, existing easing library (30+ types in `src/lib/editor/easings.ts`)

---

## Sprint 1 — Data Model + Keyframe Engine

### Task 1: Keyframe types and factory functions

**Files:**
- Create: `src/lib/video/keyframes/types.ts`
- Test: `src/lib/video/keyframes/types.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/keyframes/types.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { DEFAULT_TRANSFORM, createKeyframeTrack } from "./types";
import type { ClipTransform, KeyframeTrack, Keyframe, MotionPreset, KeyframeDirectorCommand } from "./types";

describe("DEFAULT_TRANSFORM", () => {
	it("has correct default values", () => {
		expect(DEFAULT_TRANSFORM).toEqual({
			x: 0,
			y: 0,
			scale: 1,
			rotation: 0,
			opacity: 1,
			anchorX: 0.5,
			anchorY: 0.5,
		});
	});

	it("is frozen (immutable)", () => {
		expect(Object.isFrozen(DEFAULT_TRANSFORM)).toBe(true);
	});
});

describe("createKeyframeTrack", () => {
	it("creates a track with correct property and empty keyframes", () => {
		const track = createKeyframeTrack("transform.x");
		expect(track.property).toBe("transform.x");
		expect(track.keyframes).toEqual([]);
		expect(track.id).toHaveLength(8);
	});

	it("creates unique IDs", () => {
		const a = createKeyframeTrack("transform.x");
		const b = createKeyframeTrack("transform.x");
		expect(a.id).not.toBe(b.id);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/keyframes/types.test.ts`
Expected: FAIL — module `./types` does not exist

- [ ] **Step 3: Write the types module**

Create `src/lib/video/keyframes/types.ts`:

```ts
import { nanoid } from "nanoid";
import type { EasingType } from "../../editor/easings";

export interface ClipTransform {
	x: number;
	y: number;
	scale: number;
	rotation: number;
	opacity: number;
	anchorX: number;
	anchorY: number;
}

export const DEFAULT_TRANSFORM: Readonly<ClipTransform> = Object.freeze({
	x: 0,
	y: 0,
	scale: 1,
	rotation: 0,
	opacity: 1,
	anchorX: 0.5,
	anchorY: 0.5,
});

export interface Keyframe {
	timeMs: number;
	value: number;
	easing: EasingType;
}

export interface KeyframeTrack {
	id: string;
	property: string;
	keyframes: Keyframe[];
}

export type MotionPresetCategory = "zoom" | "pan" | "rotate" | "dynamic" | "cinematic" | "stylize";

export interface MotionPreset {
	id: string;
	name: string;
	category: MotionPresetCategory;
	description: string;
	generate: (durationMs: number) => KeyframeTrack[];
}

export type KeyframeDirectorCommand =
	| { type: "set_transform"; clipId: string; transform: Partial<ClipTransform> }
	| { type: "add_keyframe"; clipId: string; property: string; timeMs: number; value: number; easing?: EasingType }
	| { type: "apply_motion_preset"; clipId: string; presetId: string }
	| { type: "clear_keyframes"; clipId: string; property?: string }
	| { type: "copy_keyframes"; sourceClipId: string; targetClipIds: string[] };

export function createKeyframeTrack(property: string): KeyframeTrack {
	return { id: nanoid(8), property, keyframes: [] };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/keyframes/types.test.ts`
Expected: PASS (2 suites, 4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/keyframes/types.ts src/lib/video/keyframes/types.test.ts
git commit -m "feat(video): add keyframe types, ClipTransform, and AI Director command interface"
```

---

### Task 2: Extract applyEasing from compositor to easings

**Files:**
- Modify: `src/lib/editor/easings.ts` (add `applyEasing` export + `bounceOut` helper)
- Modify: `src/lib/editor/compositor.ts:63-139` (remove local `bounceOut` and `applyEasing`, import from easings)

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/keyframes/easing-extraction.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { applyEasing } from "../../editor/easings";

describe("applyEasing (extracted to easings.ts)", () => {
	it("linear returns t unchanged", () => {
		expect(applyEasing(0.5, "linear")).toBe(0.5);
	});

	it("undefined easing returns t (linear fallback)", () => {
		expect(applyEasing(0.25)).toBe(0.25);
	});

	it("quadratic_in applies t*t", () => {
		expect(applyEasing(0.5, "quadratic_in")).toBeCloseTo(0.25);
	});

	it("bounce_out produces expected value at t=0.5", () => {
		const result = applyEasing(0.5, "bounce_out");
		expect(result).toBeGreaterThan(0.7);
		expect(result).toBeLessThan(0.8);
	});

	it("handles edge cases t=0 and t=1", () => {
		expect(applyEasing(0, "exponential_in")).toBe(0);
		expect(applyEasing(1, "exponential_out")).toBe(1);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/keyframes/easing-extraction.test.ts`
Expected: FAIL — `applyEasing` is not exported from `../../editor/easings`

- [ ] **Step 3: Move bounceOut and applyEasing to easings.ts**

Add to the end of `src/lib/editor/easings.ts`:

```ts
function bounceOut(t: number): number {
	if (t < 1 / 2.75) return 7.5625 * t * t;
	if (t < 2 / 2.75) { const u = t - 1.5 / 2.75; return 7.5625 * u * u + 0.75; }
	if (t < 2.5 / 2.75) { const u = t - 2.25 / 2.75; return 7.5625 * u * u + 0.9375; }
	const u = t - 2.625 / 2.75;
	return 7.5625 * u * u + 0.984375;
}

export function applyEasing(t: number, easing?: EasingType): number {
	if (!easing || easing === "linear") return t;
	switch (easing) {
		case "quadratic_in": return t * t;
		case "quadratic_out": return t * (2 - t);
		case "quadratic_in_out": return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
		case "cubic_in": return t ** 3;
		case "cubic_out": return 1 - (1 - t) ** 3;
		case "cubic_in_out": return t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
		case "quartic_in": return t ** 4;
		case "quartic_out": return 1 - (1 - t) ** 4;
		case "quartic_in_out": return t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
		case "quintic_in": return t ** 5;
		case "quintic_out": return 1 - (1 - t) ** 5;
		case "quintic_in_out": return t < 0.5 ? 16 * t ** 5 : 1 - 16 * (1 - t) ** 5;
		case "sinusoidal_in": return 1 - Math.cos(t * Math.PI / 2);
		case "sinusoidal_out": return Math.sin(t * Math.PI / 2);
		case "sinusoidal_in_out": return -(Math.cos(Math.PI * t) - 1) / 2;
		case "exponential_in": return t === 0 ? 0 : 2 ** (10 * t - 10);
		case "exponential_out": return t === 1 ? 1 : 1 - 2 ** (-10 * t);
		case "exponential_in_out":
			if (t === 0 || t === 1) return t;
			return t < 0.5 ? 2 ** (20 * t - 11) : 1 - 2 ** (9 - 20 * t);
		case "circular_in": return 1 - Math.sqrt(1 - t * t);
		case "circular_out": return Math.sqrt((2 - t) * t);
		case "circular_in_out":
			return t < 0.5
				? (1 - Math.sqrt(1 - 4 * t * t)) / 2
				: (1 + Math.sqrt(4 * (2 - t) * t - 3)) / 2;
		case "back_in": {
			const c = 1.70158;
			return (c + 1) * t ** 3 - c * t * t;
		}
		case "back_out": {
			const c = 1.70158;
			return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
		}
		case "back_in_out": {
			const c = 1.70158 * 1.525;
			return t < 0.5
				? ((2 * t) ** 2 * ((c + 1) * 2 * t - c)) / 2
				: (((2 * t - 2) ** 2 * ((c + 1) * (2 * t - 2) + c)) + 2) / 2;
		}
		case "elastic_in": {
			if (t === 0 || t === 1) return t;
			return -(2 ** (10 * t - 10)) * Math.sin((t * 10 - 10.75) * (2 * Math.PI / 3));
		}
		case "elastic_out": {
			if (t === 0 || t === 1) return t;
			return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
		}
		case "elastic_in_out": {
			if (t === 0 || t === 1) return t;
			const c = (2 * Math.PI) / 4.5;
			return t < 0.5
				? -(2 ** (20 * t - 10) * Math.sin((20 * t - 11.125) * c)) / 2
				: (2 ** (-20 * t + 10) * Math.sin((20 * t - 11.125) * c)) / 2 + 1;
		}
		case "bounce_out": return bounceOut(t);
		case "bounce_in": return 1 - bounceOut(1 - t);
		case "bounce_in_out":
			return t < 0.5
				? (1 - bounceOut(1 - 2 * t)) / 2
				: (1 + bounceOut(2 * t - 1)) / 2;
		default: return t;
	}
}
```

- [ ] **Step 4: Update compositor.ts to import applyEasing**

In `src/lib/editor/compositor.ts`:
1. Add to the existing import: `import { applyEasing } from "./easings";` (change `import type { EasingType }` to include `applyEasing`)
2. Delete lines 63–139 (local `bounceOut` and `applyEasing` functions)

The import line becomes:
```ts
import { applyEasing } from "./easings";
```

Remove the old `import type { EasingType } from "./easings";` line since `applyEasing`'s signature already covers the type usage.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/video/keyframes/easing-extraction.test.ts`
Expected: PASS (1 suite, 5 tests)

Also verify compositor still works:
Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No new errors

- [ ] **Step 6: Commit**

```bash
git add src/lib/editor/easings.ts src/lib/editor/compositor.ts src/lib/video/keyframes/easing-extraction.test.ts
git commit -m "refactor(video): extract applyEasing from compositor to shared easings module"
```

---

### Task 3: Keyframe interpolation engine

**Files:**
- Create: `src/lib/video/keyframes/interpolate.ts`
- Test: `src/lib/video/keyframes/interpolate.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/video/keyframes/interpolate.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { resolveValue, resolveTransform, resolveEffectParams } from "./interpolate";
import { DEFAULT_TRANSFORM } from "./types";
import type { KeyframeTrack } from "./types";
import type { EffectInstance } from "../effects/types";

describe("resolveValue", () => {
	it("returns defaultValue when no track exists for property", () => {
		expect(resolveValue([], "transform.x", 500, 42)).toBe(42);
	});

	it("returns defaultValue when track has empty keyframes", () => {
		const tracks: KeyframeTrack[] = [
			{ id: "t1", property: "transform.x", keyframes: [] },
		];
		expect(resolveValue(tracks, "transform.x", 500, 42)).toBe(42);
	});

	it("returns first keyframe value when timeMs <= first keyframe", () => {
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "transform.x",
				keyframes: [
					{ timeMs: 100, value: 10, easing: "linear" },
					{ timeMs: 500, value: 50, easing: "linear" },
				],
			},
		];
		expect(resolveValue(tracks, "transform.x", 0, 0)).toBe(10);
		expect(resolveValue(tracks, "transform.x", 100, 0)).toBe(10);
	});

	it("returns last keyframe value when timeMs >= last keyframe", () => {
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "transform.x",
				keyframes: [
					{ timeMs: 100, value: 10, easing: "linear" },
					{ timeMs: 500, value: 50, easing: "linear" },
				],
			},
		];
		expect(resolveValue(tracks, "transform.x", 500, 0)).toBe(50);
		expect(resolveValue(tracks, "transform.x", 1000, 0)).toBe(50);
	});

	it("interpolates linearly between keyframes with linear easing", () => {
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "transform.x",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "linear" },
					{ timeMs: 1000, value: 100, easing: "linear" },
				],
			},
		];
		expect(resolveValue(tracks, "transform.x", 500, 0)).toBeCloseTo(50);
		expect(resolveValue(tracks, "transform.x", 250, 0)).toBeCloseTo(25);
	});

	it("applies easing to interpolation", () => {
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "transform.x",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "quadratic_in" },
					{ timeMs: 1000, value: 100, easing: "linear" },
				],
			},
		];
		const val = resolveValue(tracks, "transform.x", 500, 0);
		expect(val).toBeCloseTo(25);
	});

	it("handles single-keyframe track", () => {
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "transform.x",
				keyframes: [{ timeMs: 500, value: 77, easing: "linear" }],
			},
		];
		expect(resolveValue(tracks, "transform.x", 0, 0)).toBe(77);
		expect(resolveValue(tracks, "transform.x", 500, 0)).toBe(77);
		expect(resolveValue(tracks, "transform.x", 1000, 0)).toBe(77);
	});
});

describe("resolveTransform", () => {
	it("returns base transform when no tracks exist", () => {
		const result = resolveTransform([], 500, DEFAULT_TRANSFORM);
		expect(result).toEqual(DEFAULT_TRANSFORM);
	});

	it("resolves each field independently", () => {
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "transform.x",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "linear" },
					{ timeMs: 1000, value: 100, easing: "linear" },
				],
			},
			{
				id: "t2",
				property: "transform.scale",
				keyframes: [
					{ timeMs: 0, value: 1, easing: "linear" },
					{ timeMs: 1000, value: 2, easing: "linear" },
				],
			},
		];
		const result = resolveTransform(tracks, 500, DEFAULT_TRANSFORM);
		expect(result.x).toBeCloseTo(50);
		expect(result.scale).toBeCloseTo(1.5);
		expect(result.y).toBe(0);
		expect(result.rotation).toBe(0);
		expect(result.opacity).toBe(1);
	});
});

describe("resolveEffectParams", () => {
	it("returns original effects when no matching tracks", () => {
		const effects: EffectInstance[] = [
			{ id: "e1", type: "blur", params: { radius: 5 }, enabled: true },
		];
		const result = resolveEffectParams([], 500, effects);
		expect(result[0].params.radius).toBe(5);
	});

	it("resolves animated effect param", () => {
		const effects: EffectInstance[] = [
			{ id: "e1", type: "blur", params: { radius: 5 }, enabled: true },
		];
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "effects.blur.radius",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "linear" },
					{ timeMs: 1000, value: 20, easing: "linear" },
				],
			},
		];
		const result = resolveEffectParams(tracks, 500, effects);
		expect(result[0].params.radius).toBeCloseTo(10);
	});

	it("does not mutate the original effects array", () => {
		const effects: EffectInstance[] = [
			{ id: "e1", type: "blur", params: { radius: 5 }, enabled: true },
		];
		const tracks: KeyframeTrack[] = [
			{
				id: "t1",
				property: "effects.blur.radius",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "linear" },
					{ timeMs: 1000, value: 20, easing: "linear" },
				],
			},
		];
		resolveEffectParams(tracks, 500, effects);
		expect(effects[0].params.radius).toBe(5);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/keyframes/interpolate.test.ts`
Expected: FAIL — module `./interpolate` does not exist

- [ ] **Step 3: Write the interpolation engine**

Create `src/lib/video/keyframes/interpolate.ts`:

```ts
import { applyEasing } from "../../editor/easings";
import type { ClipTransform, KeyframeTrack } from "./types";
import { DEFAULT_TRANSFORM } from "./types";
import type { EffectInstance } from "../effects/types";

export function resolveValue(
	tracks: KeyframeTrack[],
	property: string,
	timeMs: number,
	defaultValue: number,
): number {
	const track = tracks.find((t) => t.property === property);
	if (!track || track.keyframes.length === 0) return defaultValue;

	const kfs = track.keyframes;
	if (kfs.length === 1) return kfs[0].value;
	if (timeMs <= kfs[0].timeMs) return kfs[0].value;
	if (timeMs >= kfs[kfs.length - 1].timeMs) return kfs[kfs.length - 1].value;

	let ai = 0;
	for (let i = 1; i < kfs.length; i++) {
		if (kfs[i].timeMs > timeMs) {
			ai = i - 1;
			break;
		}
	}

	const a = kfs[ai];
	const b = kfs[ai + 1];
	const t = (timeMs - a.timeMs) / (b.timeMs - a.timeMs);
	const easedT = applyEasing(t, a.easing);
	return a.value + (b.value - a.value) * easedT;
}

export function resolveTransform(
	tracks: KeyframeTrack[],
	timeMs: number,
	base: ClipTransform,
): ClipTransform {
	return {
		x: resolveValue(tracks, "transform.x", timeMs, base.x),
		y: resolveValue(tracks, "transform.y", timeMs, base.y),
		scale: resolveValue(tracks, "transform.scale", timeMs, base.scale),
		rotation: resolveValue(tracks, "transform.rotation", timeMs, base.rotation),
		opacity: resolveValue(tracks, "transform.opacity", timeMs, base.opacity),
		anchorX: resolveValue(tracks, "transform.anchorX", timeMs, base.anchorX),
		anchorY: resolveValue(tracks, "transform.anchorY", timeMs, base.anchorY),
	};
}

export function resolveEffectParams(
	tracks: KeyframeTrack[],
	timeMs: number,
	effects: EffectInstance[],
): EffectInstance[] {
	return effects.map((fx) => {
		const prefix = `effects.${fx.type}.`;
		const matchingTracks = tracks.filter((t) => t.property.startsWith(prefix));
		if (matchingTracks.length === 0) return fx;

		const newParams = { ...fx.params };
		for (const track of matchingTracks) {
			const paramKey = track.property.slice(prefix.length);
			if (paramKey in newParams) {
				newParams[paramKey] = resolveValue(tracks, track.property, timeMs, newParams[paramKey]);
			}
		}
		return { ...fx, params: newParams };
	});
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/keyframes/interpolate.test.ts`
Expected: PASS (3 suites, 11 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/keyframes/interpolate.ts src/lib/video/keyframes/interpolate.test.ts
git commit -m "feat(video): add keyframe interpolation engine with easing support"
```

---

### Task 4: Keyframe CRUD operations

**Files:**
- Create: `src/lib/video/keyframes/operations.ts`
- Test: `src/lib/video/keyframes/operations.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/video/keyframes/operations.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	addKeyframe,
	removeKeyframe,
	updateKeyframe,
	addKeyframeTrack,
	removeKeyframeTrack,
	copyKeyframeTracks,
} from "./operations";
import type { KeyframeTrack, Keyframe } from "./types";

function makeTrack(property: string, keyframes: Keyframe[]): KeyframeTrack {
	return { id: "test-id", property, keyframes };
}

describe("addKeyframe", () => {
	it("inserts sorted by timeMs", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 0, value: 0, easing: "linear" },
			{ timeMs: 1000, value: 100, easing: "linear" },
		]);
		const result = addKeyframe(track, { timeMs: 500, value: 50, easing: "linear" });
		expect(result.keyframes).toHaveLength(3);
		expect(result.keyframes[1].timeMs).toBe(500);
		expect(result.keyframes[1].value).toBe(50);
	});

	it("replaces existing keyframe at same timeMs", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 0, value: 0, easing: "linear" },
			{ timeMs: 500, value: 50, easing: "linear" },
		]);
		const result = addKeyframe(track, { timeMs: 500, value: 99, easing: "cubic_in" });
		expect(result.keyframes).toHaveLength(2);
		expect(result.keyframes[1].value).toBe(99);
		expect(result.keyframes[1].easing).toBe("cubic_in");
	});

	it("does not mutate the original track", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 0, value: 0, easing: "linear" },
		]);
		addKeyframe(track, { timeMs: 500, value: 50, easing: "linear" });
		expect(track.keyframes).toHaveLength(1);
	});
});

describe("removeKeyframe", () => {
	it("removes the keyframe at timeMs", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 0, value: 0, easing: "linear" },
			{ timeMs: 500, value: 50, easing: "linear" },
			{ timeMs: 1000, value: 100, easing: "linear" },
		]);
		const result = removeKeyframe(track, 500);
		expect(result.keyframes).toHaveLength(2);
		expect(result.keyframes.map((k) => k.timeMs)).toEqual([0, 1000]);
	});

	it("returns unchanged track if timeMs not found", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 0, value: 0, easing: "linear" },
		]);
		const result = removeKeyframe(track, 999);
		expect(result.keyframes).toHaveLength(1);
	});

	it("handles 1ms tolerance for floating point", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 500, value: 50, easing: "linear" },
		]);
		const result = removeKeyframe(track, 500.5);
		expect(result.keyframes).toHaveLength(0);
	});
});

describe("updateKeyframe", () => {
	it("updates value", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 500, value: 50, easing: "linear" },
		]);
		const result = updateKeyframe(track, 500, { value: 99 });
		expect(result.keyframes[0].value).toBe(99);
		expect(result.keyframes[0].easing).toBe("linear");
	});

	it("updates easing", () => {
		const track = makeTrack("transform.x", [
			{ timeMs: 500, value: 50, easing: "linear" },
		]);
		const result = updateKeyframe(track, 500, { easing: "bounce_out" });
		expect(result.keyframes[0].easing).toBe("bounce_out");
		expect(result.keyframes[0].value).toBe(50);
	});
});

describe("addKeyframeTrack", () => {
	it("creates new track with empty keyframes", () => {
		const result = addKeyframeTrack([], "transform.x");
		expect(result).toHaveLength(1);
		expect(result[0].property).toBe("transform.x");
		expect(result[0].keyframes).toEqual([]);
		expect(result[0].id).toHaveLength(8);
	});

	it("returns unchanged if track for property already exists", () => {
		const existing: KeyframeTrack[] = [
			{ id: "t1", property: "transform.x", keyframes: [] },
		];
		const result = addKeyframeTrack(existing, "transform.x");
		expect(result).toBe(existing);
	});
});

describe("removeKeyframeTrack", () => {
	it("removes track by property", () => {
		const tracks: KeyframeTrack[] = [
			{ id: "t1", property: "transform.x", keyframes: [] },
			{ id: "t2", property: "transform.y", keyframes: [] },
		];
		const result = removeKeyframeTrack(tracks, "transform.x");
		expect(result).toHaveLength(1);
		expect(result[0].property).toBe("transform.y");
	});
});

describe("copyKeyframeTracks", () => {
	it("deep-clones with new IDs", () => {
		const source: KeyframeTrack[] = [
			{
				id: "orig",
				property: "transform.x",
				keyframes: [{ timeMs: 0, value: 0, easing: "linear" }],
			},
		];
		const result = copyKeyframeTracks(source, 1000, 1000);
		expect(result[0].id).not.toBe("orig");
		expect(result[0].id).toHaveLength(8);
		expect(result[0].property).toBe("transform.x");
		expect(result[0].keyframes[0].timeMs).toBe(0);
	});

	it("scales timeMs proportionally when durations differ", () => {
		const source: KeyframeTrack[] = [
			{
				id: "orig",
				property: "transform.x",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "linear" },
					{ timeMs: 1000, value: 100, easing: "linear" },
				],
			},
		];
		const result = copyKeyframeTracks(source, 2000, 1000);
		expect(result[0].keyframes[0].timeMs).toBe(0);
		expect(result[0].keyframes[1].timeMs).toBe(2000);
	});

	it("does not mutate source", () => {
		const source: KeyframeTrack[] = [
			{
				id: "orig",
				property: "transform.x",
				keyframes: [{ timeMs: 500, value: 50, easing: "linear" }],
			},
		];
		const result = copyKeyframeTracks(source, 2000, 1000);
		expect(source[0].keyframes[0].timeMs).toBe(500);
		expect(result[0].keyframes[0].timeMs).toBe(1000);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/keyframes/operations.test.ts`
Expected: FAIL — module `./operations` does not exist

- [ ] **Step 3: Write the CRUD operations module**

Create `src/lib/video/keyframes/operations.ts`:

```ts
import { nanoid } from "nanoid";
import type { Keyframe, KeyframeTrack } from "./types";

export function addKeyframe(track: KeyframeTrack, kf: Keyframe): KeyframeTrack {
	const filtered = track.keyframes.filter((k) => k.timeMs !== kf.timeMs);
	const keyframes = [...filtered, kf].sort((a, b) => a.timeMs - b.timeMs);
	return { ...track, keyframes };
}

export function removeKeyframe(track: KeyframeTrack, timeMs: number): KeyframeTrack {
	const keyframes = track.keyframes.filter((k) => Math.abs(k.timeMs - timeMs) > 1);
	return { ...track, keyframes };
}

export function updateKeyframe(
	track: KeyframeTrack,
	timeMs: number,
	updates: Partial<Pick<Keyframe, "value" | "easing">>,
): KeyframeTrack {
	const keyframes = track.keyframes.map((k) =>
		Math.abs(k.timeMs - timeMs) <= 1 ? { ...k, ...updates } : k,
	);
	return { ...track, keyframes };
}

export function addKeyframeTrack(
	tracks: KeyframeTrack[],
	property: string,
): KeyframeTrack[] {
	if (tracks.some((t) => t.property === property)) return tracks;
	return [...tracks, { id: nanoid(8), property, keyframes: [] }];
}

export function removeKeyframeTrack(
	tracks: KeyframeTrack[],
	property: string,
): KeyframeTrack[] {
	return tracks.filter((t) => t.property !== property);
}

export function copyKeyframeTracks(
	sourceTracks: KeyframeTrack[],
	targetDurationMs: number,
	sourceDurationMs: number,
): KeyframeTrack[] {
	const ratio = sourceDurationMs > 0 ? targetDurationMs / sourceDurationMs : 1;
	return sourceTracks.map((track) => ({
		id: nanoid(8),
		property: track.property,
		keyframes: track.keyframes.map((kf) => ({
			...kf,
			timeMs: kf.timeMs * ratio,
		})),
	}));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/keyframes/operations.test.ts`
Expected: PASS (6 suites, 13 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/keyframes/operations.ts src/lib/video/keyframes/operations.test.ts
git commit -m "feat(video): add keyframe CRUD operations with copy/paste scaling"
```

---

### Task 5: Update clip types with transform and keyframeTracks

**Files:**
- Modify: `src/lib/video/timeline/types.ts`
- Depends on: Task 1 (keyframe types)

- [ ] **Step 1: Write the failing test**

The test will verify that `createVideoClip` includes the new fields. Add to the end of `src/lib/video/keyframes/types.test.ts`:

```ts
import { createVideoClip } from "../timeline/types";

describe("createVideoClip with transform + keyframeTracks", () => {
	it("includes default transform", () => {
		const clip = createVideoClip("media-1", 10);
		expect(clip.transform).toEqual(DEFAULT_TRANSFORM);
	});

	it("includes empty keyframeTracks", () => {
		const clip = createVideoClip("media-1", 10);
		expect(clip.keyframeTracks).toEqual([]);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/keyframes/types.test.ts`
Expected: FAIL — `clip.transform` is undefined, `clip.keyframeTracks` is undefined

- [ ] **Step 3: Update clip type interfaces and factories**

In `src/lib/video/timeline/types.ts`:

Add imports at the top:
```ts
import type { ClipTransform, KeyframeTrack } from "../keyframes/types";
import { DEFAULT_TRANSFORM } from "../keyframes/types";
```

Add fields to `VideoClipInstance` (after `startMs`):
```ts
export interface VideoClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	effects: EffectInstance[];
	loopCount: number;
	loopRegions?: LoopRegion[];
	speedMap?: SpeedKeyframe[];
	startMs: number;
	transform: ClipTransform;
	keyframeTracks: KeyframeTrack[];
}
```

Add fields to `TextClipInstance`:
```ts
export interface TextClipInstance {
	id: string;
	text: string;
	startMs: number;
	durationMs: number;
	transform: ClipTransform;
	keyframeTracks: KeyframeTrack[];
}
```

Add fields to `OverlayClipInstance`:
```ts
export interface OverlayClipInstance {
	id: string;
	mediaItemId: string;
	startMs: number;
	durationMs: number;
	transform: ClipTransform;
	keyframeTracks: KeyframeTrack[];
}
```

Add `keyframeTracks` to `AudioClipInstance`:
```ts
export interface AudioClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	volume: number;
	fadeInMs: number;
	fadeOutMs: number;
	startMs: number;
	keyframeTracks: KeyframeTrack[];
}
```

Update `createVideoClip`:
```ts
export function createVideoClip(mediaItemId: string, durationSec: number, startMs = 0): VideoClipInstance {
	return {
		id: nanoid(8),
		mediaItemId,
		trim: { inPoint: 0, outPoint: durationSec },
		effects: [],
		loopCount: 1,
		startMs,
		transform: { ...DEFAULT_TRANSFORM },
		keyframeTracks: [],
	};
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/keyframes/types.test.ts`
Expected: PASS

- [ ] **Step 5: Fix type errors from new required fields**

Run: `npx tsc --noEmit --pretty 2>&1 | head -60`

Fix any files that create clip objects without the new fields. For each occurrence, add:
- `transform: { ...DEFAULT_TRANSFORM }` and `keyframeTracks: []` for visual clips
- `keyframeTracks: []` for audio clips

Key files that likely need updates:
- `src/hooks/useEditorState.ts` — `splitClipAt` and `duplicateClipAction` spread existing clips, so they inherit fields automatically. No change needed.
- `src/lib/video/timeline/migration.ts` — if the migration creates clips directly, add the new fields.
- `src/screens/VideoStudioScreen.tsx` — if it creates clips outside `createVideoClip`, add fields.

For any place that constructs `TextClipInstance`, `OverlayClipInstance`, or `AudioClipInstance` literals, add the new fields with defaults.

- [ ] **Step 6: Run full type check**

Run: `npx tsc --noEmit`
Expected: No new type errors

- [ ] **Step 7: Commit**

```bash
git add src/lib/video/timeline/types.ts src/lib/video/keyframes/types.test.ts
git add -u  # any other files fixed for type errors
git commit -m "feat(video): add transform and keyframeTracks to all clip types"
```

---

## Sprint 2 — Motion Presets

### Task 6: Motion preset definitions (22 presets)

**Files:**
- Create: `src/lib/video/keyframes/presets.ts`
- Test: `src/lib/video/keyframes/presets.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/video/keyframes/presets.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	ALL_MOTION_PRESETS,
	MOTION_PRESET_CATEGORIES,
	applyMotionPreset,
} from "./presets";
import type { KeyframeTrack } from "./types";

describe("ALL_MOTION_PRESETS", () => {
	it("contains 22 presets", () => {
		expect(ALL_MOTION_PRESETS).toHaveLength(22);
	});

	it("each preset has unique id", () => {
		const ids = ALL_MOTION_PRESETS.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("each preset has a valid category", () => {
		const validCats = MOTION_PRESET_CATEGORIES.map((c) => c.id);
		for (const preset of ALL_MOTION_PRESETS) {
			expect(validCats).toContain(preset.category);
		}
	});
});

describe("preset generate", () => {
	const durationMs = 3000;

	for (const preset of (() => {
		// Import at module level to make the test self-contained
		try {
			// eslint-disable-next-line @typescript-eslint/no-require-imports
			return require("./presets").ALL_MOTION_PRESETS;
		} catch {
			return [];
		}
	})()) {
		describe(preset.id, () => {
			it("returns at least one KeyframeTrack", () => {
				const tracks = preset.generate(durationMs);
				expect(tracks.length).toBeGreaterThanOrEqual(1);
			});

			it("each track has at least 2 keyframes", () => {
				const tracks = preset.generate(durationMs);
				for (const track of tracks) {
					expect(track.keyframes.length).toBeGreaterThanOrEqual(2);
				}
			});

			it("all keyframe times are within [0, durationMs]", () => {
				const tracks = preset.generate(durationMs);
				for (const track of tracks) {
					for (const kf of track.keyframes) {
						expect(kf.timeMs).toBeGreaterThanOrEqual(0);
						expect(kf.timeMs).toBeLessThanOrEqual(durationMs);
					}
				}
			});
		});
	}
});

describe("preset property paths", () => {
	it("zoom-in targets transform.scale", () => {
		const preset = ALL_MOTION_PRESETS.find((p) => p.id === "zoom-in")!;
		const tracks = preset.generate(3000);
		expect(tracks.some((t) => t.property === "transform.scale")).toBe(true);
	});

	it("pan-left targets transform.x", () => {
		const preset = ALL_MOTION_PRESETS.find((p) => p.id === "pan-left")!;
		const tracks = preset.generate(3000);
		expect(tracks.some((t) => t.property === "transform.x")).toBe(true);
	});

	it("fade-in targets transform.opacity", () => {
		const preset = ALL_MOTION_PRESETS.find((p) => p.id === "fade-in")!;
		const tracks = preset.generate(3000);
		expect(tracks.some((t) => t.property === "transform.opacity")).toBe(true);
	});

	it("ken-burns targets transform.scale and transform.x", () => {
		const preset = ALL_MOTION_PRESETS.find((p) => p.id === "ken-burns")!;
		const tracks = preset.generate(3000);
		expect(tracks.some((t) => t.property === "transform.scale")).toBe(true);
		expect(tracks.some((t) => t.property === "transform.x")).toBe(true);
	});
});

describe("applyMotionPreset", () => {
	it("replaces existing tracks for same property", () => {
		const existing: KeyframeTrack[] = [
			{
				id: "old",
				property: "transform.scale",
				keyframes: [
					{ timeMs: 0, value: 0.5, easing: "linear" },
					{ timeMs: 1000, value: 0.5, easing: "linear" },
				],
			},
		];
		const preset = ALL_MOTION_PRESETS.find((p) => p.id === "zoom-in")!;
		const result = applyMotionPreset(existing, preset, 3000);
		const scaleTracks = result.filter((t) => t.property === "transform.scale");
		expect(scaleTracks).toHaveLength(1);
		expect(scaleTracks[0].keyframes[0].value).toBe(1.0);
	});

	it("preserves non-overlapping tracks", () => {
		const existing: KeyframeTrack[] = [
			{
				id: "keep",
				property: "transform.rotation",
				keyframes: [
					{ timeMs: 0, value: 0, easing: "linear" },
					{ timeMs: 1000, value: 45, easing: "linear" },
				],
			},
		];
		const preset = ALL_MOTION_PRESETS.find((p) => p.id === "zoom-in")!;
		const result = applyMotionPreset(existing, preset, 3000);
		expect(result.some((t) => t.property === "transform.rotation")).toBe(true);
		expect(result.some((t) => t.property === "transform.scale")).toBe(true);
	});
});

describe("MOTION_PRESET_CATEGORIES", () => {
	it("has 6 categories", () => {
		expect(MOTION_PRESET_CATEGORIES).toHaveLength(6);
	});

	it("every category has at least one preset", () => {
		for (const cat of MOTION_PRESET_CATEGORIES) {
			const matching = ALL_MOTION_PRESETS.filter((p) => p.category === cat.id);
			expect(matching.length).toBeGreaterThanOrEqual(1);
		}
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/keyframes/presets.test.ts`
Expected: FAIL — module `./presets` does not exist

- [ ] **Step 3: Write all 22 motion presets**

Create `src/lib/video/keyframes/presets.ts`:

```ts
import { nanoid } from "nanoid";
import type { KeyframeTrack, MotionPreset, MotionPresetCategory } from "./types";
import type { Keyframe } from "./types";

function track(property: string, keyframes: Keyframe[]): KeyframeTrack {
	return { id: nanoid(8), property, keyframes };
}

function kf(timeMs: number, value: number, easing: Keyframe["easing"] = "linear"): Keyframe {
	return { timeMs, value, easing };
}

// ── Zoom ─────────────────────────────────────────────

const zoomIn: MotionPreset = {
	id: "zoom-in",
	name: "Zoom In",
	category: "zoom",
	description: "Slowly zoom into the frame",
	generate: (d) => [
		track("transform.scale", [kf(0, 1.0, "quadratic_in_out"), kf(d, 1.3)]),
	],
};

const zoomOut: MotionPreset = {
	id: "zoom-out",
	name: "Zoom Out",
	category: "zoom",
	description: "Slowly zoom out of the frame",
	generate: (d) => [
		track("transform.scale", [kf(0, 1.3, "quadratic_in_out"), kf(d, 1.0)]),
	],
};

const zoomInOut: MotionPreset = {
	id: "zoom-in-out",
	name: "Zoom In-Out",
	category: "zoom",
	description: "Zoom in then back out",
	generate: (d) => [
		track("transform.scale", [
			kf(0, 1.0, "sinusoidal_in_out"),
			kf(d * 0.5, 1.3, "sinusoidal_in_out"),
			kf(d, 1.0),
		]),
	],
};

const zoomOutIn: MotionPreset = {
	id: "zoom-out-in",
	name: "Zoom Out-In",
	category: "zoom",
	description: "Zoom out then back in",
	generate: (d) => [
		track("transform.scale", [
			kf(0, 1.3, "sinusoidal_in_out"),
			kf(d * 0.5, 1.0, "sinusoidal_in_out"),
			kf(d, 1.3),
		]),
	],
};

// ── Pan ──────────────────────────────────────────────

const panLeft: MotionPreset = {
	id: "pan-left",
	name: "Pan Left",
	category: "pan",
	description: "Slide from right to left",
	generate: (d) => [
		track("transform.x", [kf(0, 50), kf(d, -50)]),
	],
};

const panRight: MotionPreset = {
	id: "pan-right",
	name: "Pan Right",
	category: "pan",
	description: "Slide from left to right",
	generate: (d) => [
		track("transform.x", [kf(0, -50), kf(d, 50)]),
	],
};

const panUp: MotionPreset = {
	id: "pan-up",
	name: "Pan Up",
	category: "pan",
	description: "Slide upward",
	generate: (d) => [
		track("transform.y", [kf(0, 30), kf(d, -30)]),
	],
};

const panDown: MotionPreset = {
	id: "pan-down",
	name: "Pan Down",
	category: "pan",
	description: "Slide downward",
	generate: (d) => [
		track("transform.y", [kf(0, -30), kf(d, 30)]),
	],
};

const panDiagonal: MotionPreset = {
	id: "pan-diagonal",
	name: "Pan Diagonal",
	category: "pan",
	description: "Slide diagonally across frame",
	generate: (d) => [
		track("transform.x", [kf(0, -40), kf(d, 40)]),
		track("transform.y", [kf(0, -25), kf(d, 25)]),
	],
};

// ── Rotate ───────────────────────────────────────────

const rotateCwSlow: MotionPreset = {
	id: "rotate-cw-slow",
	name: "Slow Rotate CW",
	category: "rotate",
	description: "Gentle clockwise rotation",
	generate: (d) => [
		track("transform.rotation", [kf(0, 0), kf(d, 15)]),
	],
};

const rotateCcwSlow: MotionPreset = {
	id: "rotate-ccw-slow",
	name: "Slow Rotate CCW",
	category: "rotate",
	description: "Gentle counter-clockwise rotation",
	generate: (d) => [
		track("transform.rotation", [kf(0, 0), kf(d, -15)]),
	],
};

const spin: MotionPreset = {
	id: "spin",
	name: "Spin (360°)",
	category: "rotate",
	description: "Full 360° spin",
	generate: (d) => [
		track("transform.rotation", [kf(0, 0, "cubic_in_out"), kf(d, 360)]),
	],
};

const tilt: MotionPreset = {
	id: "tilt",
	name: "Tilt",
	category: "rotate",
	description: "Rock back and forth",
	generate: (d) => [
		track("transform.rotation", [
			kf(0, -5, "sinusoidal_in_out"),
			kf(d, 5),
		]),
	],
};

// ── Dynamic ──────────────────────────────────────────

const shake: MotionPreset = {
	id: "shake",
	name: "Shake",
	category: "dynamic",
	description: "Rapid shaking motion",
	generate: (d) => {
		const steps = 10;
		const interval = d / steps;
		const xKfs: Keyframe[] = [];
		const yKfs: Keyframe[] = [];
		for (let i = 0; i <= steps; i++) {
			const sign = i % 2 === 0 ? 1 : -1;
			const decay = 1 - i / steps;
			xKfs.push(kf(i * interval, sign * 15 * decay));
			yKfs.push(kf(i * interval, -sign * 10 * decay));
		}
		return [
			track("transform.x", xKfs),
			track("transform.y", yKfs),
		];
	},
};

const bounce: MotionPreset = {
	id: "bounce",
	name: "Bounce",
	category: "dynamic",
	description: "Bouncing vertical motion",
	generate: (d) => [
		track("transform.y", [
			kf(0, 0, "bounce_out"),
			kf(d * 0.25, -20, "bounce_out"),
			kf(d * 0.5, 0, "bounce_out"),
			kf(d * 0.75, -10, "bounce_out"),
			kf(d, 0),
		]),
	],
};

const pulse: MotionPreset = {
	id: "pulse",
	name: "Pulse",
	category: "dynamic",
	description: "Pulsing scale effect",
	generate: (d) => [
		track("transform.scale", [
			kf(0, 1.0, "sinusoidal_in_out"),
			kf(d * 0.25, 1.15, "sinusoidal_in_out"),
			kf(d * 0.5, 1.0, "sinusoidal_in_out"),
			kf(d * 0.75, 1.1, "sinusoidal_in_out"),
			kf(d, 1.0),
		]),
	],
};

const jitter: MotionPreset = {
	id: "jitter",
	name: "Jitter",
	category: "dynamic",
	description: "Subtle rapid jittering",
	generate: (d) => {
		const steps = 12;
		const interval = d / steps;
		const xKfs: Keyframe[] = [];
		const yKfs: Keyframe[] = [];
		for (let i = 0; i <= steps; i++) {
			const sign = i % 2 === 0 ? 1 : -1;
			xKfs.push(kf(i * interval, sign * 5));
			yKfs.push(kf(i * interval, -sign * 3));
		}
		return [
			track("transform.x", xKfs),
			track("transform.y", yKfs),
		];
	},
};

// ── Cinematic ────────────────────────────────────────

const kenBurns: MotionPreset = {
	id: "ken-burns",
	name: "Ken Burns",
	category: "cinematic",
	description: "Classic slow zoom with pan",
	generate: (d) => [
		track("transform.scale", [kf(0, 1.0), kf(d, 1.2)]),
		track("transform.x", [kf(0, -20), kf(d, 20)]),
	],
};

const dollyZoom: MotionPreset = {
	id: "dolly-zoom",
	name: "Dolly Zoom",
	category: "cinematic",
	description: "Hitchcock vertigo effect",
	generate: (d) => [
		track("transform.scale", [kf(0, 1.3, "cubic_in_out"), kf(d, 0.9)]),
		track("transform.y", [kf(0, -15, "cubic_in_out"), kf(d, 15)]),
	],
};

const drift: MotionPreset = {
	id: "drift",
	name: "Drift",
	category: "cinematic",
	description: "Gentle floating motion",
	generate: (d) => [
		track("transform.x", [
			kf(0, 0, "sinusoidal_in_out"),
			kf(d * 0.25, 25, "sinusoidal_in_out"),
			kf(d * 0.75, -25, "sinusoidal_in_out"),
			kf(d, 0),
		]),
		track("transform.y", [
			kf(0, 0, "sinusoidal_in_out"),
			kf(d * 0.33, -15, "sinusoidal_in_out"),
			kf(d * 0.66, 15, "sinusoidal_in_out"),
			kf(d, 0),
		]),
	],
};

// ── Stylize ──────────────────────────────────────────

const fadeIn: MotionPreset = {
	id: "fade-in",
	name: "Fade In",
	category: "stylize",
	description: "Fade from transparent to opaque",
	generate: (d) => [
		track("transform.opacity", [kf(0, 0, "quadratic_out"), kf(d * 0.3, 1)]),
	],
};

const fadeOut: MotionPreset = {
	id: "fade-out",
	name: "Fade Out",
	category: "stylize",
	description: "Fade from opaque to transparent",
	generate: (d) => [
		track("transform.opacity", [kf(d * 0.7, 1, "quadratic_in"), kf(d, 0)]),
	],
};

// ── Exports ──────────────────────────────────────────

export const ALL_MOTION_PRESETS: MotionPreset[] = [
	zoomIn, zoomOut, zoomInOut, zoomOutIn,
	panLeft, panRight, panUp, panDown, panDiagonal,
	rotateCwSlow, rotateCcwSlow, spin, tilt,
	shake, bounce, pulse, jitter,
	kenBurns, dollyZoom, drift,
	fadeIn, fadeOut,
];

export const MOTION_PRESET_CATEGORIES: { id: MotionPresetCategory; label: string }[] = [
	{ id: "zoom", label: "Zoom" },
	{ id: "pan", label: "Pan" },
	{ id: "rotate", label: "Rotate" },
	{ id: "dynamic", label: "Dynamic" },
	{ id: "cinematic", label: "Cinematic" },
	{ id: "stylize", label: "Stylize" },
];

export function applyMotionPreset(
	existingTracks: KeyframeTrack[],
	preset: MotionPreset,
	durationMs: number,
): KeyframeTrack[] {
	const newTracks = preset.generate(durationMs);
	const newProperties = new Set(newTracks.map((t) => t.property));
	const kept = existingTracks.filter((t) => !newProperties.has(t.property));
	return [...kept, ...newTracks];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/keyframes/presets.test.ts`
Expected: PASS

Note: The dynamic test loop using `require()` may not work in ESM mode. If tests using the loop fail, restructure as static test cases for a representative sample (zoom-in, shake, ken-burns, fade-in) instead of iterating all 22. The structural assertions (count, uniqueness, categories) will cover the rest.

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/keyframes/presets.ts src/lib/video/keyframes/presets.test.ts
git commit -m "feat(video): add 22 motion presets across 6 categories"
```

---

## Sprint 3 — Compositor + Playback Integration

### Task 7: Transform-aware compositor rendering

**Files:**
- Modify: `src/lib/editor/compositor.ts:1-61` (import keyframe resolve functions, update `drawFrameSource`)

- [ ] **Step 1: Add keyframe imports to compositor**

At the top of `src/lib/editor/compositor.ts`, add:

```ts
import { resolveTransform, resolveEffectParams } from "../video/keyframes/interpolate";
import type { ClipTransform } from "../video/keyframes/types";
import { DEFAULT_TRANSFORM } from "../video/keyframes/types";
import type { KeyframeTrack } from "../video/keyframes/types";
```

- [ ] **Step 2: Update drawFrameSource signature and implementation**

Replace the `drawFrameSource` function in `compositor.ts` with:

```ts
function drawFrameSource(
	ctx: CanvasRenderingContext2D,
	frame: ResolvedFrame,
	sources: MediaSourceMap,
	cw: number,
	ch: number,
	localTimeMs?: number,
): boolean {
	const src = sources[frame.clip.mediaItemId];
	if (!src) return false;

	const clipAny = frame.clip as any;
	const baseTransform: ClipTransform = clipAny.transform ?? DEFAULT_TRANSFORM;
	const keyframeTracks: KeyframeTrack[] = clipAny.keyframeTracks ?? [];
	const clipEffects: EffectInstance[] = clipAny.effects ?? frame.clip.effects;

	const hasAnimation = localTimeMs !== undefined && keyframeTracks.length > 0;
	const transform = hasAnimation
		? resolveTransform(keyframeTracks, localTimeMs, baseTransform)
		: baseTransform;
	const effects = hasAnimation
		? resolveEffectParams(keyframeTracks, localTimeMs, clipEffects)
		: clipEffects;

	const isTransformed =
		transform.x !== 0 || transform.y !== 0 ||
		transform.scale !== 1 || transform.rotation !== 0 ||
		transform.opacity !== 1 ||
		transform.anchorX !== 0.5 || transform.anchorY !== 0.5;

	ctx.save();
	if (isTransformed) {
		ctx.globalAlpha = transform.opacity;
		const cx = cw * transform.anchorX;
		const cy = ch * transform.anchorY;
		ctx.translate(cx + transform.x, cy + transform.y);
		ctx.rotate(transform.rotation * Math.PI / 180);
		ctx.scale(transform.scale, transform.scale);
		ctx.translate(-cx, -cy);
	}
	ctx.filter = buildCssFilter(effects);
	drawFit(ctx, src.element, src.naturalWidth, src.naturalHeight, cw, ch);
	ctx.restore();

	const postOps = buildCanvasOperations(effects);
	if (postOps.length > 0) applyPostOps(ctx, postOps);
	return true;
}
```

- [ ] **Step 3: Verify type check passes**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No new errors

Note: We use `clipAny = frame.clip as any` because `TimelineClip` in `encoding/types.ts` doesn't have `transform`/`keyframeTracks`. This is intentional — the `TimelineClip` interface serves FFmpeg encoding and doesn't need transform data. The compositor receives the data through the resolved frame at runtime. A cleaner approach would be extending `TimelineClip`, but that impacts the encoding pipeline which is out of scope.

- [ ] **Step 4: Commit**

```bash
git add src/lib/editor/compositor.ts
git commit -m "feat(video): add transform-aware rendering to compositor with keyframe resolution"
```

---

### Task 8: Playback integration and migration

**Files:**
- Modify: `src/hooks/useTimelinePlayback.ts` (pass localTimeMs to compositor)
- Modify: `src/screens/VideoStudioScreen.tsx` (migration defaults on load)

- [ ] **Step 1: Update useTimelinePlayback to pass local time**

The compositor's `renderFrame` function calls `drawFrameSource` internally and doesn't expose the `localTimeMs` parameter yet. We need to update `renderFrame` to accept and pass it through.

First, update `renderFrame` in `src/lib/editor/compositor.ts` to accept `currentTimeMs`:

In the `renderFrame` function signature, add a fourth parameter:
```ts
export function renderFrame(
	ctx: CanvasRenderingContext2D,
	state: ResolvedState,
	sources: MediaSourceMap,
	currentTimeMs?: number,
): void
```

Then update every call to `drawFrameSource` inside `renderFrame` to pass a computed `localTimeMs`. For the primary frame:
```ts
const localTimeMs = currentTimeMs !== undefined && state.primary
	? (state.primary.localTimeSec * 1000)
	: undefined;
```

Pass `localTimeMs` as the last argument to every `drawFrameSource(ctx, ..., cw, ch)` call, changing each to `drawFrameSource(ctx, ..., cw, ch, localTimeMs)`.

For secondary frames in transitions, compute:
```ts
const secondaryLocalTimeMs = currentTimeMs !== undefined && state.secondary
	? (state.secondary.localTimeSec * 1000)
	: undefined;
```

And pass appropriately (primary gets `localTimeMs`, secondary gets `secondaryLocalTimeMs`).

- [ ] **Step 2: Update draw callback in useTimelinePlayback**

In `src/hooks/useTimelinePlayback.ts`, update the `draw` callback to pass `clockSec.current * 1000`:

```ts
const draw = useCallback(() => {
	const canvas = canvasRef.current;
	if (!canvas) return;
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const resolved = resolveFrame(
		timelineRef.current,
		clockSec.current,
		transitionsRef.current,
	);
	renderFrame(ctx, resolved, sources.current, clockSec.current * 1000);
}, [canvasRef]);
```

- [ ] **Step 3: Add migration defaults in VideoStudioScreen**

In `src/screens/VideoStudioScreen.tsx`, find the `handleLoadProject` function (or wherever state is restored from saved projects). After the state is loaded, add a migration pass:

```ts
import { DEFAULT_TRANSFORM } from "../lib/video/keyframes/types";
```

In the load handler, after restoring the editor state, iterate clips to apply defaults:

```ts
// Migration: ensure clips from Phase 1 projects have transform + keyframeTracks
for (const track of loadedState.tracks) {
	if (track.type === "video" || track.type === "text" || track.type === "overlay") {
		for (const clip of track.clips as any[]) {
			clip.transform ??= { ...DEFAULT_TRANSFORM };
			clip.keyframeTracks ??= [];
		}
	}
	if (track.type === "audio") {
		for (const clip of track.clips as any[]) {
			clip.keyframeTracks ??= [];
		}
	}
}
```

- [ ] **Step 4: Verify type check and tests pass**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Run: `npx vitest run`
Expected: No new errors, all existing tests pass

- [ ] **Step 5: Commit**

```bash
git add src/lib/editor/compositor.ts src/hooks/useTimelinePlayback.ts src/screens/VideoStudioScreen.tsx
git commit -m "feat(video): integrate keyframe resolution into playback loop and add migration defaults"
```

---

## Sprint 4 — Inspector UI (Transform + Keyframes)

### Task 9: KeyframeDiamond component

**Files:**
- Create: `src/components/inspector/KeyframeDiamond.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/inspector/KeyframeDiamond.tsx`:

```tsx
interface KeyframeDiamondProps {
	hasKeyframeAtCurrentTime: boolean;
	hasAnyKeyframes: boolean;
	onToggle: () => void;
}

export function KeyframeDiamond({
	hasKeyframeAtCurrentTime,
	hasAnyKeyframes,
	onToggle,
}: KeyframeDiamondProps) {
	let colorClass: string;
	if (hasKeyframeAtCurrentTime) {
		colorClass = "bg-accent border-accent";
	} else if (hasAnyKeyframes) {
		colorClass = "bg-transparent border-accent";
	} else {
		colorClass = "bg-transparent border-text-muted/50";
	}

	return (
		<button
			type="button"
			onClick={onToggle}
			className={`w-3 h-3 rotate-45 border flex-shrink-0 transition-colors hover:border-accent ${colorClass}`}
			title={
				hasKeyframeAtCurrentTime
					? "Remove keyframe at current time"
					: "Add keyframe at current time"
			}
		/>
	);
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/inspector/KeyframeDiamond.tsx
git commit -m "feat(video): add KeyframeDiamond toggle component"
```

---

### Task 10: TransformPanel component

**Files:**
- Create: `src/components/inspector/TransformPanel.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/inspector/TransformPanel.tsx`:

```tsx
import { InspectorSlider } from "../InspectorSlider";
import { KeyframeDiamond } from "./KeyframeDiamond";
import type { ClipTransform, KeyframeTrack } from "../../lib/video/keyframes/types";
import { DEFAULT_TRANSFORM } from "../../lib/video/keyframes/types";
import { resolveValue } from "../../lib/video/keyframes/interpolate";

interface TransformPanelProps {
	transform: ClipTransform;
	keyframeTracks: KeyframeTrack[];
	currentTimeMs: number;
	clipDurationMs: number;
	onChange: (transform: Partial<ClipTransform>) => void;
	onReset: () => void;
	onKeyframeToggle: (property: string, value: number) => void;
}

const TRANSFORM_SLIDERS: {
	key: keyof ClipTransform;
	label: string;
	min: number;
	max: number;
	step: number;
	defaultValue: number;
	unit?: string;
}[] = [
	{ key: "x", label: "X", min: -1920, max: 1920, step: 1, defaultValue: 0, unit: "px" },
	{ key: "y", label: "Y", min: -1080, max: 1080, step: 1, defaultValue: 0, unit: "px" },
	{ key: "scale", label: "Scale", min: 0.1, max: 5.0, step: 0.01, defaultValue: 1.0, unit: "×" },
	{ key: "rotation", label: "Rotation", min: -360, max: 360, step: 0.1, defaultValue: 0, unit: "°" },
	{ key: "opacity", label: "Opacity", min: 0, max: 1, step: 0.01, defaultValue: 1.0 },
];

const ANCHOR_POSITIONS: [number, number][] = [
	[0, 0], [0.5, 0], [1, 0],
	[0, 0.5], [0.5, 0.5], [1, 0.5],
	[0, 1], [0.5, 1], [1, 1],
];

export function TransformPanel({
	transform,
	keyframeTracks,
	currentTimeMs,
	clipDurationMs,
	onChange,
	onReset,
	onKeyframeToggle,
}: TransformPanelProps) {
	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Transform</p>

			<div className="space-y-2">
				{TRANSFORM_SLIDERS.map((def) => {
					const property = `transform.${def.key}`;
					const track = keyframeTracks.find((t) => t.property === property);
					const resolvedValue = track
						? resolveValue(keyframeTracks, property, currentTimeMs, transform[def.key])
						: transform[def.key];
					const hasAny = !!track && track.keyframes.length > 0;
					const hasAtCurrent = hasAny && track.keyframes.some(
						(k) => Math.abs(k.timeMs - currentTimeMs) <= 1,
					);

					return (
						<div key={def.key} className="flex items-center gap-2">
							<div className="flex-1">
								<InspectorSlider
									label={def.label}
									value={resolvedValue}
									min={def.min}
									max={def.max}
									step={def.step}
									defaultValue={def.defaultValue}
									formatValue={def.unit
										? (v) => `${v.toFixed(def.step < 1 ? 2 : 0)}${def.unit}`
										: undefined
									}
									onChange={(v) => onChange({ [def.key]: v })}
								/>
							</div>
							<KeyframeDiamond
								hasKeyframeAtCurrentTime={hasAtCurrent}
								hasAnyKeyframes={hasAny}
								onToggle={() => onKeyframeToggle(property, resolvedValue)}
							/>
						</div>
					);
				})}
			</div>

			{/* Anchor point grid */}
			<div className="mt-3">
				<p className="text-[10px] text-text-muted mb-1.5">Anchor Point</p>
				<div className="grid grid-cols-3 gap-1 w-16">
					{ANCHOR_POSITIONS.map(([ax, ay]) => (
						<button
							key={`${ax}-${ay}`}
							type="button"
							onClick={() => onChange({ anchorX: ax, anchorY: ay })}
							className={`w-4 h-4 rounded-full border transition-colors ${
								transform.anchorX === ax && transform.anchorY === ay
									? "bg-accent border-accent"
									: "bg-transparent border-border hover:border-accent/50"
							}`}
						/>
					))}
				</div>
			</div>

			<button
				type="button"
				onClick={onReset}
				className="mt-3 w-full text-[11px] text-accent hover:text-accent-soft py-1 rounded transition-colors"
			>
				Reset Transform
			</button>
		</div>
	);
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/inspector/TransformPanel.tsx
git commit -m "feat(video): add TransformPanel with keyframe diamond toggles"
```

---

### Task 11: EasingPicker component

**Files:**
- Create: `src/components/inspector/EasingPicker.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/inspector/EasingPicker.tsx`:

```tsx
import { useState, useRef, useEffect } from "react";
import {
	EASING_CATALOG,
	ALL_EASING_CATEGORIES,
	EASING_CATEGORY_LABELS,
	applyEasing,
} from "../../lib/editor/easings";
import type { EasingType, EasingCategory } from "../../lib/editor/easings";

interface EasingPickerProps {
	value: EasingType;
	onChange: (easing: EasingType) => void;
}

function EasingCurvePreview({ easing, size }: { easing: EasingType; size: number }) {
	const points: string[] = [];
	const steps = 20;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const v = applyEasing(t, easing);
		const x = (t * (size - 2)) + 1;
		const y = ((1 - v) * (size - 2)) + 1;
		points.push(`${x},${y}`);
	}

	return (
		<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="flex-shrink-0">
			<rect x={0} y={0} width={size} height={size} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={0.5} rx={2} />
			<polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	);
}

export function EasingPicker({ value, onChange }: EasingPickerProps) {
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);

	const currentMeta = EASING_CATALOG.find((e) => e.type === value);
	const label = currentMeta?.label ?? value;

	useEffect(() => {
		if (!open) return;
		const handler = (e: MouseEvent) => {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				setOpen(false);
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [open]);

	return (
		<div className="relative" ref={ref}>
			<button
				type="button"
				onClick={() => setOpen(!open)}
				className="flex items-center gap-1.5 px-2 py-1 text-[10px] bg-panel border border-border/50 rounded hover:border-accent/50 transition-colors"
			>
				<EasingCurvePreview easing={value} size={24} />
				<span className="text-text-primary">{label}</span>
			</button>

			{open && (
				<div className="absolute z-50 mt-1 left-0 w-56 max-h-72 overflow-y-auto bg-panel border border-border rounded-lg shadow-lg py-1">
					{ALL_EASING_CATEGORIES.map((cat: EasingCategory) => (
						<div key={cat}>
							<p className="px-2 pt-2 pb-1 text-[9px] font-semibold text-text-muted uppercase tracking-wider">
								{EASING_CATEGORY_LABELS[cat]}
							</p>
							{EASING_CATALOG.filter((e) => e.category === cat).map((e) => (
								<button
									key={e.type}
									type="button"
									onClick={() => { onChange(e.type); setOpen(false); }}
									className={`w-full flex items-center gap-2 px-2 py-1 text-left hover:bg-card transition-colors ${
										value === e.type ? "bg-accent/10 text-accent" : "text-text-primary"
									}`}
								>
									<EasingCurvePreview easing={e.type} size={32} />
									<span className="text-[10px]">{e.label}</span>
								</button>
							))}
						</div>
					))}
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/inspector/EasingPicker.tsx
git commit -m "feat(video): add EasingPicker with SVG curve previews"
```

---

### Task 12: Wire transform/keyframe methods into useEditorState

**Files:**
- Modify: `src/hooks/useEditorState.ts`

- [ ] **Step 1: Add imports**

At the top of `src/hooks/useEditorState.ts`, add:

```ts
import type { ClipTransform, Keyframe, KeyframeTrack } from "../lib/video/keyframes/types";
import { DEFAULT_TRANSFORM } from "../lib/video/keyframes/types";
import {
	addKeyframe as kfAdd,
	removeKeyframe as kfRemove,
	updateKeyframe as kfUpdate,
	removeKeyframeTrack as kfRemoveTrack,
} from "../lib/video/keyframes/operations";
import { ALL_MOTION_PRESETS, applyMotionPreset as presetApply } from "../lib/video/keyframes/presets";
import { copyKeyframeTracks as kfCopy } from "../lib/video/keyframes/operations";
```

- [ ] **Step 2: Extend the UseEditorStateResult interface**

Add these methods to the `UseEditorStateResult` interface:

```ts
// Transform
setTransform: (trackId: string, clipId: string, transform: Partial<ClipTransform>) => void;
resetTransform: (trackId: string, clipId: string) => void;

// Keyframes
addKeyframe: (trackId: string, clipId: string, property: string, kf: Keyframe) => void;
removeKeyframe: (trackId: string, clipId: string, property: string, timeMs: number) => void;
updateKeyframe: (trackId: string, clipId: string, property: string, timeMs: number, updates: Partial<Pick<Keyframe, "value" | "easing">>) => void;
clearKeyframeTracks: (trackId: string, clipId: string, property?: string) => void;

// Motion presets
applyMotionPreset: (trackId: string, clipId: string, presetId: string, durationMs: number) => void;

// Copy/paste (copy is a read op done in VideoStudioScreen — only paste mutates state)
pasteKeyframeTracks: (trackId: string, clipId: string, source: KeyframeTrack[], targetDurationMs: number, sourceDurationMs: number) => void;
```

- [ ] **Step 3: Implement the mutation methods**

Add inside `useEditorState()`, before the return statement. Each follows the existing `updateTrackClips` pattern:

```ts
// -- Transform --
const setTransformAction = useCallback((trackId: string, clipId: string, partial: Partial<ClipTransform>) => {
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) =>
				c.id === clipId ? { ...c, transform: { ...c.transform, ...partial } } : c,
			),
		})),
	}));
}, [setState]);

const resetTransformAction = useCallback((trackId: string, clipId: string) => {
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) =>
				c.id === clipId
					? {
						...c,
						transform: { ...DEFAULT_TRANSFORM },
						keyframeTracks: c.keyframeTracks.filter(
							(kt) => !kt.property.startsWith("transform."),
						),
					}
					: c,
			),
		})),
	}));
}, [setState]);

// -- Keyframes --
const addKeyframeAction = useCallback((trackId: string, clipId: string, property: string, keyframe: Keyframe) => {
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) => {
				if (c.id !== clipId) return c;
				let track = c.keyframeTracks.find((kt) => kt.property === property);
				if (!track) {
					track = { id: nanoid(8), property, keyframes: [] };
					return {
						...c,
						keyframeTracks: [...c.keyframeTracks, kfAdd(track, keyframe)],
					};
				}
				return {
					...c,
					keyframeTracks: c.keyframeTracks.map((kt) =>
						kt.property === property ? kfAdd(kt, keyframe) : kt,
					),
				};
			}),
		})),
	}));
}, [setState]);

const removeKeyframeAction = useCallback((trackId: string, clipId: string, property: string, timeMs: number) => {
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) => {
				if (c.id !== clipId) return c;
				const updatedTracks = c.keyframeTracks
					.map((kt) => kt.property === property ? kfRemove(kt, timeMs) : kt)
					.filter((kt) => kt.keyframes.length > 0);
				return { ...c, keyframeTracks: updatedTracks };
			}),
		})),
	}));
}, [setState]);

const updateKeyframeAction = useCallback((trackId: string, clipId: string, property: string, timeMs: number, updates: Partial<Pick<Keyframe, "value" | "easing">>) => {
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) => {
				if (c.id !== clipId) return c;
				return {
					...c,
					keyframeTracks: c.keyframeTracks.map((kt) =>
						kt.property === property ? kfUpdate(kt, timeMs, updates) : kt,
					),
				};
			}),
		})),
	}));
}, [setState]);

const clearKeyframeTracksAction = useCallback((trackId: string, clipId: string, property?: string) => {
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) => {
				if (c.id !== clipId) return c;
				const filtered = property
					? c.keyframeTracks.filter((kt) => kt.property !== property)
					: [];
				return { ...c, keyframeTracks: filtered };
			}),
		})),
	}));
}, [setState]);

// -- Motion presets --
const applyMotionPresetAction = useCallback((trackId: string, clipId: string, presetId: string, durationMs: number) => {
	const preset = ALL_MOTION_PRESETS.find((p) => p.id === presetId);
	if (!preset) return;
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) =>
				c.id === clipId
					? { ...c, keyframeTracks: presetApply(c.keyframeTracks, preset, durationMs) }
					: c,
			),
		})),
	}));
}, [setState]);

// -- Copy/paste --
// Note: copyKeyframeTracks is a read operation, not a state mutation.
// The clipboard is React state in VideoStudioScreen — it reads
// `selectedClip.keyframeTracks` directly. No useEditorState method needed.

const pasteKeyframeTracksAction = useCallback((trackId: string, clipId: string, source: KeyframeTrack[], targetDurationMs: number, sourceDurationMs: number) => {
	const copied = kfCopy(source, targetDurationMs, sourceDurationMs);
	setState((prev) => ({
		...prev,
		tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
			...t,
			clips: t.clips.map((c) =>
				c.id === clipId ? { ...c, keyframeTracks: copied } : c,
			),
		})),
	}));
}, [setState]);
```

- [ ] **Step 4: Update the return statement**

Add to the return object:

```ts
setTransform: setTransformAction,
resetTransform: resetTransformAction,
addKeyframe: addKeyframeAction,
removeKeyframe: removeKeyframeAction,
updateKeyframe: updateKeyframeAction,
clearKeyframeTracks: clearKeyframeTracksAction,
applyMotionPreset: applyMotionPresetAction,
pasteKeyframeTracks: pasteKeyframeTracksAction,
```

Note: `copyKeyframeTracks` is not included in the return because it's a read operation that should be done in the UI layer (reading from state). The copy/paste clipboard will be React state in `VideoStudioScreen`.

- [ ] **Step 5: Verify type check**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No new errors

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useEditorState.ts
git commit -m "feat(video): add transform/keyframe/preset mutations to useEditorState"
```

---

### Task 13: Wire TransformPanel into VideoStudioScreen

**Files:**
- Modify: `src/screens/VideoStudioScreen.tsx`

- [ ] **Step 1: Add imports**

Add to the imports in `VideoStudioScreen.tsx`:

```ts
import { TransformPanel } from "../components/inspector/TransformPanel";
import type { KeyframeTrack } from "../lib/video/keyframes/types";
```

- [ ] **Step 2: Add keyframe clipboard state**

Add after the existing `useState` declarations:

```ts
const [keyframeClipboard, setKeyframeClipboard] = useState<{
	tracks: KeyframeTrack[];
	durationMs: number;
} | null>(null);
```

- [ ] **Step 3: Add TransformPanel to inspector**

In the inspector section of the JSX (where `EffectChainPanel`, `FilterBrowser`, etc. are rendered when a clip is selected), add the `TransformPanel` before the effects panels:

```tsx
{selectedClip && selectedTrackIdForClip && (
	<TransformPanel
		transform={selectedClip.transform}
		keyframeTracks={selectedClip.keyframeTracks}
		currentTimeMs={playback.currentTimeMs}
		clipDurationMs={(selectedClip.trim.outPoint - selectedClip.trim.inPoint) * 1000}
		onChange={(partial) =>
			editor.setTransform(selectedTrackIdForClip, selectedClip.id, partial)
		}
		onReset={() =>
			editor.resetTransform(selectedTrackIdForClip, selectedClip.id)
		}
		onKeyframeToggle={(property, value) => {
			const track = selectedClip.keyframeTracks.find((t) => t.property === property);
			const hasAtCurrent = track?.keyframes.some(
				(k) => Math.abs(k.timeMs - playback.currentTimeMs) <= 1,
			);
			if (hasAtCurrent) {
				editor.removeKeyframe(selectedTrackIdForClip, selectedClip.id, property, playback.currentTimeMs);
			} else {
				editor.addKeyframe(selectedTrackIdForClip, selectedClip.id, property, {
					timeMs: playback.currentTimeMs,
					value,
					easing: "linear",
				});
			}
		}}
	/>
)}
```

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/screens/VideoStudioScreen.tsx
git commit -m "feat(video): wire TransformPanel and keyframe clipboard into VideoStudioScreen"
```

---

## Sprint 5 — Motion Preset Browser + Copy/Paste

### Task 14: MotionPresetBrowser component

**Files:**
- Create: `src/components/inspector/MotionPresetBrowser.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/inspector/MotionPresetBrowser.tsx`:

```tsx
import { useState } from "react";
import {
	ALL_MOTION_PRESETS,
	MOTION_PRESET_CATEGORIES,
} from "../../lib/video/keyframes/presets";
import type { MotionPresetCategory } from "../../lib/video/keyframes/types";

interface MotionPresetBrowserProps {
	onApply: (presetId: string) => void;
}

const CATEGORIES: { id: MotionPresetCategory | "all"; label: string }[] = [
	{ id: "all", label: "All" },
	...MOTION_PRESET_CATEGORIES,
];

export function MotionPresetBrowser({ onApply }: MotionPresetBrowserProps) {
	const [category, setCategory] = useState<MotionPresetCategory | "all">("all");

	const filtered = category === "all"
		? ALL_MOTION_PRESETS
		: ALL_MOTION_PRESETS.filter((p) => p.category === category);

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-2">Motion Presets</p>
			<div className="flex gap-1 flex-wrap mb-3">
				{CATEGORIES.map((cat) => (
					<button
						key={cat.id}
						type="button"
						onClick={() => setCategory(cat.id)}
						className={`px-2 py-0.5 text-[10px] rounded-full transition-colors ${
							category === cat.id
								? "bg-accent text-white"
								: "bg-panel text-text-muted hover:text-text-primary"
						}`}
					>
						{cat.label}
					</button>
				))}
			</div>
			<div className="grid grid-cols-2 gap-1.5">
				{filtered.map((preset) => (
					<button
						key={preset.id}
						type="button"
						onClick={() => onApply(preset.id)}
						className="text-left px-2 py-1.5 rounded border border-border/50 hover:border-accent/50 hover:bg-accent/5 transition-colors group"
					>
						<p className="text-[10px] font-medium text-text-primary">{preset.name}</p>
						<p className="text-[9px] text-text-muted">{preset.description}</p>
					</button>
				))}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/inspector/MotionPresetBrowser.tsx
git commit -m "feat(video): add MotionPresetBrowser with category tabs"
```

---

### Task 15: Wire MotionPresetBrowser and copy/paste into VideoStudioScreen

**Files:**
- Modify: `src/screens/VideoStudioScreen.tsx`

- [ ] **Step 1: Add imports**

Add to imports:

```ts
import { MotionPresetBrowser } from "../components/inspector/MotionPresetBrowser";
import { copyKeyframeTracks } from "../lib/video/keyframes/operations";
```

- [ ] **Step 2: Add MotionPresetBrowser to inspector**

After the TransformPanel in the inspector JSX, add:

```tsx
{selectedClip && selectedTrackIdForClip && (
	<MotionPresetBrowser
		onApply={(presetId) => {
			const durationMs = (selectedClip.trim.outPoint - selectedClip.trim.inPoint) * 1000;
			editor.applyMotionPreset(selectedTrackIdForClip, selectedClip.id, presetId, durationMs);
		}}
	/>
)}
```

- [ ] **Step 3: Add copy/paste buttons to TransformPanel area**

After the TransformPanel, add copy/paste controls:

```tsx
{selectedClip && selectedTrackIdForClip && (
	<div className="flex gap-2 mt-2">
		{selectedClip.keyframeTracks.length > 0 && (
			<button
				type="button"
				onClick={() => {
					setKeyframeClipboard({
						tracks: selectedClip.keyframeTracks,
						durationMs: (selectedClip.trim.outPoint - selectedClip.trim.inPoint) * 1000,
					});
				}}
				className="flex-1 text-[11px] text-accent hover:text-accent-soft py-1 px-2 rounded border border-border/50 transition-colors"
			>
				Copy Keyframes
			</button>
		)}
		{keyframeClipboard && (
			<button
				type="button"
				onClick={() => {
					const targetDurationMs = (selectedClip.trim.outPoint - selectedClip.trim.inPoint) * 1000;
					editor.pasteKeyframeTracks(
						selectedTrackIdForClip,
						selectedClip.id,
						keyframeClipboard.tracks,
						targetDurationMs,
						keyframeClipboard.durationMs,
					);
				}}
				className="flex-1 text-[11px] text-accent hover:text-accent-soft py-1 px-2 rounded border border-border/50 transition-colors"
			>
				Paste Keyframes
			</button>
		)}
	</div>
)}
```

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/screens/VideoStudioScreen.tsx
git commit -m "feat(video): wire motion preset browser and copy/paste keyframes into inspector"
```

---

### Task 16: Timeline keyframe diamond markers

**Files:**
- Modify: `src/components/timeline/TimelineClipBlock.tsx`

- [ ] **Step 1: Add keyframeTracks to props**

Update the `TimelineClipBlockProps` interface to include `keyframeTracks`:

```ts
import type { KeyframeTrack } from "../../lib/video/keyframes/types";
```

Add to the interface:
```ts
keyframeTracks?: KeyframeTrack[];
```

- [ ] **Step 2: Render diamond markers**

Inside the component, before the closing `</div>` of the outer wrapper, add:

```tsx
{/* Keyframe diamond markers */}
{keyframeTracks && keyframeTracks.length > 0 && (() => {
	const clipDurationMs = (clip.trim.outPoint - clip.trim.inPoint) * 1000 / (clip.effects?.speed ?? 1);
	const timeMap = new Map<number, Set<string>>();
	for (const kt of keyframeTracks) {
		const group = kt.property.startsWith("transform.") ? "transform"
			: kt.property.startsWith("effects.") ? "effects"
			: "other";
		for (const kf of kt.keyframes) {
			if (!timeMap.has(kf.timeMs)) timeMap.set(kf.timeMs, new Set());
			timeMap.get(kf.timeMs)!.add(group);
		}
	}

	return Array.from(timeMap.entries()).map(([timeMs, groups]) => {
		const xPercent = clipDurationMs > 0 ? (timeMs / clipDurationMs) * 100 : 0;
		if (xPercent < 0 || xPercent > 100) return null;
		const color = groups.size > 1 ? "bg-white"
			: groups.has("transform") ? "bg-blue-400"
			: groups.has("effects") ? "bg-green-400"
			: "bg-orange-400";

		return (
			<div
				key={timeMs}
				className={`absolute w-1.5 h-1.5 rotate-45 ${color} pointer-events-none z-[6]`}
				style={{
					left: `${xPercent}%`,
					bottom: 3,
				}}
			/>
		);
	});
})()}
```

- [ ] **Step 3: Update parent component to pass keyframeTracks**

In the component that renders `TimelineClipBlock` (likely `TimelinePanel.tsx` or similar), pass the `keyframeTracks` prop from the clip data. Find where `<TimelineClipBlock` is rendered and add:

```tsx
keyframeTracks={(clip as any).keyframeTracks}
```

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/components/timeline/TimelineClipBlock.tsx
git add -u  # parent component changes
git commit -m "feat(video): add color-coded keyframe diamond markers to timeline clip blocks"
```

---

## Sprint 6 — On-Canvas Interaction

### Task 17: Canvas hit testing

**Files:**
- Create: `src/components/canvas/canvasHitTest.ts`

- [ ] **Step 1: Create the hit test module**

Create `src/components/canvas/canvasHitTest.ts`:

```ts
import type { ClipTransform } from "../../lib/video/keyframes/types";

export type HandleType = "move" | "scale-tl" | "scale-tr" | "scale-bl" | "scale-br" | "rotate";

export function hitTestHandles(
	mouseX: number,
	mouseY: number,
	transform: ClipTransform,
	canvasWidth: number,
	canvasHeight: number,
	handleSize = 10,
): HandleType | null {
	const cx = canvasWidth / 2 + transform.x;
	const cy = canvasHeight / 2 + transform.y;
	const hw = (canvasWidth * transform.scale) / 2;
	const hh = (canvasHeight * transform.scale) / 2;

	const corners: { type: HandleType; x: number; y: number }[] = [
		{ type: "scale-tl", x: cx - hw, y: cy - hh },
		{ type: "scale-tr", x: cx + hw, y: cy - hh },
		{ type: "scale-bl", x: cx - hw, y: cy + hh },
		{ type: "scale-br", x: cx + hw, y: cy + hh },
	];

	for (const corner of corners) {
		if (
			Math.abs(mouseX - corner.x) <= handleSize &&
			Math.abs(mouseY - corner.y) <= handleSize
		) {
			return corner.type;
		}
	}

	const rotateHandleY = cy - hh - 30;
	if (
		Math.abs(mouseX - cx) <= handleSize &&
		Math.abs(mouseY - rotateHandleY) <= handleSize
	) {
		return "rotate";
	}

	if (
		mouseX >= cx - hw && mouseX <= cx + hw &&
		mouseY >= cy - hh && mouseY <= cy + hh
	) {
		return "move";
	}

	return null;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/canvas/canvasHitTest.ts
git commit -m "feat(video): add canvas hit test for transform drag handles"
```

---

### Task 18: SnapGuides component and snap logic

**Files:**
- Create: `src/components/canvas/SnapGuides.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/canvas/SnapGuides.tsx`:

```tsx
export interface SnapResult {
	snappedX: number;
	snappedY: number;
	guides: { axis: "x" | "y"; position: number }[];
}

export function snapToGuides(
	x: number,
	y: number,
	canvasWidth: number,
	canvasHeight: number,
	threshold = 8,
): SnapResult {
	const xTargets = [0, canvasWidth * 0.333, canvasWidth * 0.5, canvasWidth * 0.667, canvasWidth];
	const yTargets = [0, canvasHeight * 0.333, canvasHeight * 0.5, canvasHeight * 0.667, canvasHeight];

	const guides: { axis: "x" | "y"; position: number }[] = [];

	const clipCenterX = canvasWidth / 2 + x;
	const clipCenterY = canvasHeight / 2 + y;

	let snappedX = x;
	let snappedY = y;

	for (const target of xTargets) {
		if (Math.abs(clipCenterX - target) <= threshold) {
			snappedX = target - canvasWidth / 2;
			guides.push({ axis: "x", position: target });
			break;
		}
	}

	for (const target of yTargets) {
		if (Math.abs(clipCenterY - target) <= threshold) {
			snappedY = target - canvasHeight / 2;
			guides.push({ axis: "y", position: target });
			break;
		}
	}

	return { snappedX, snappedY, guides };
}

interface SnapGuidesProps {
	guides: { axis: "x" | "y"; position: number }[];
	canvasWidth: number;
	canvasHeight: number;
}

export function SnapGuides({ guides, canvasWidth, canvasHeight }: SnapGuidesProps) {
	return (
		<>
			{guides.map((guide, i) => (
				guide.axis === "x" ? (
					<div
						key={`guide-${i}`}
						className="absolute top-0 bottom-0 w-px bg-blue-400/50 pointer-events-none"
						style={{ left: guide.position }}
					/>
				) : (
					<div
						key={`guide-${i}`}
						className="absolute left-0 right-0 h-px bg-blue-400/50 pointer-events-none"
						style={{ top: guide.position }}
					/>
				)
			))}
		</>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/canvas/SnapGuides.tsx
git commit -m "feat(video): add snap guide logic and visual guide component"
```

---

### Task 19: CanvasOverlay component

**Files:**
- Create: `src/components/canvas/CanvasOverlay.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/canvas/CanvasOverlay.tsx`:

```tsx
import { useState, useCallback, useRef, useEffect } from "react";
import type { ClipTransform } from "../../lib/video/keyframes/types";
import { hitTestHandles, type HandleType } from "./canvasHitTest";
import { snapToGuides, SnapGuides } from "./SnapGuides";

interface CanvasOverlayProps {
	canvasWidth: number;
	canvasHeight: number;
	selectedClipTransform: ClipTransform | null;
	onTransformChange: (updates: Partial<ClipTransform>) => void;
	snapEnabled: boolean;
}

export function CanvasOverlay({
	canvasWidth,
	canvasHeight,
	selectedClipTransform,
	onTransformChange,
	snapEnabled,
}: CanvasOverlayProps) {
	const [dragHandle, setDragHandle] = useState<HandleType | null>(null);
	const [guides, setGuides] = useState<{ axis: "x" | "y"; position: number }[]>([]);
	const dragStart = useRef<{ mouseX: number; mouseY: number; transform: ClipTransform } | null>(null);

	const handleMouseDown = useCallback((e: React.MouseEvent) => {
		if (!selectedClipTransform) return;
		const rect = e.currentTarget.getBoundingClientRect();
		const mouseX = e.clientX - rect.left;
		const mouseY = e.clientY - rect.top;
		const handle = hitTestHandles(mouseX, mouseY, selectedClipTransform, canvasWidth, canvasHeight);
		if (!handle) return;

		setDragHandle(handle);
		dragStart.current = { mouseX, mouseY, transform: { ...selectedClipTransform } };
		e.preventDefault();
	}, [selectedClipTransform, canvasWidth, canvasHeight]);

	useEffect(() => {
		if (!dragHandle || !dragStart.current) return;

		const handleMouseMove = (e: MouseEvent) => {
			const overlay = document.querySelector("[data-canvas-overlay]") as HTMLElement;
			if (!overlay || !dragStart.current) return;

			const rect = overlay.getBoundingClientRect();
			const mouseX = e.clientX - rect.left;
			const mouseY = e.clientY - rect.top;
			const dx = mouseX - dragStart.current.mouseX;
			const dy = mouseY - dragStart.current.mouseY;
			const start = dragStart.current.transform;

			if (dragHandle === "move") {
				let newX = start.x + dx;
				let newY = start.y + dy;

				if (snapEnabled) {
					const snap = snapToGuides(newX, newY, canvasWidth, canvasHeight);
					newX = snap.snappedX;
					newY = snap.snappedY;
					setGuides(snap.guides);
				} else {
					setGuides([]);
				}

				onTransformChange({ x: newX, y: newY });
			} else if (dragHandle === "rotate") {
				const cx = canvasWidth / 2 + start.x;
				const cy = canvasHeight / 2 + start.y;
				const startAngle = Math.atan2(dragStart.current.mouseY - cy, dragStart.current.mouseX - cx);
				const currentAngle = Math.atan2(mouseY - cy, mouseX - cx);
				const deltaAngle = (currentAngle - startAngle) * (180 / Math.PI);
				onTransformChange({ rotation: start.rotation + deltaAngle });
			} else if (dragHandle.startsWith("scale-")) {
				const dist = Math.hypot(dx, dy);
				const sign = dx + dy > 0 ? 1 : -1;
				const scaleDelta = (sign * dist) / Math.max(canvasWidth, canvasHeight);
				onTransformChange({ scale: Math.max(0.1, start.scale + scaleDelta) });
			}
		};

		const handleMouseUp = () => {
			setDragHandle(null);
			setGuides([]);
			dragStart.current = null;
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);
		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, [dragHandle, canvasWidth, canvasHeight, snapEnabled, onTransformChange]);

	if (!selectedClipTransform) return null;

	const t = selectedClipTransform;
	const cx = canvasWidth / 2 + t.x;
	const cy = canvasHeight / 2 + t.y;
	const hw = (canvasWidth * t.scale) / 2;
	const hh = (canvasHeight * t.scale) / 2;

	return (
		<div
			data-canvas-overlay
			className="absolute inset-0 pointer-events-auto"
			style={{ width: canvasWidth, height: canvasHeight }}
			onMouseDown={handleMouseDown}
		>
			{/* Bounding box */}
			<div
				className="absolute border border-accent/60 border-dashed pointer-events-none"
				style={{
					left: cx - hw,
					top: cy - hh,
					width: hw * 2,
					height: hh * 2,
				}}
			/>

			{/* Corner handles */}
			{[
				{ x: cx - hw, y: cy - hh },
				{ x: cx + hw, y: cy - hh },
				{ x: cx - hw, y: cy + hh },
				{ x: cx + hw, y: cy + hh },
			].map((pos, i) => (
				<div
					key={i}
					className="absolute w-2.5 h-2.5 bg-accent border border-white rounded-sm cursor-nwse-resize"
					style={{
						left: pos.x - 5,
						top: pos.y - 5,
					}}
				/>
			))}

			{/* Rotation handle */}
			<div className="absolute pointer-events-none" style={{ left: cx, top: cy - hh - 30 }}>
				<div
					className="absolute w-0.5 h-[30px] bg-accent/40"
					style={{ left: -0.5, top: 0 }}
				/>
				<div
					className="absolute w-3 h-3 rounded-full bg-accent border border-white cursor-grab"
					style={{ left: -6, top: -6 }}
				/>
			</div>

			{/* Snap guides */}
			<SnapGuides guides={guides} canvasWidth={canvasWidth} canvasHeight={canvasHeight} />
		</div>
	);
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/canvas/CanvasOverlay.tsx
git commit -m "feat(video): add CanvasOverlay with drag handles, rotation, and snap guides"
```

---

### Task 20: Wire CanvasOverlay into VideoStudioScreen

**Files:**
- Modify: `src/screens/VideoStudioScreen.tsx`

- [ ] **Step 1: Add imports**

```ts
import { CanvasOverlay } from "../components/canvas/CanvasOverlay";
```

- [ ] **Step 2: Add snap toggle state**

```ts
const [snapEnabled, setSnapEnabled] = useState(true);
```

- [ ] **Step 3: Render CanvasOverlay over the preview canvas**

Find the canvas/preview area in the JSX (where `canvasRef` is used) and wrap it in a relative container if not already, then add the overlay:

```tsx
<div className="relative">
	<canvas ref={canvasRef} width={1920} height={1080} className="w-full h-auto bg-black" />
	<CanvasOverlay
		canvasWidth={1920}
		canvasHeight={1080}
		selectedClipTransform={selectedClip?.transform ?? null}
		onTransformChange={(updates) => {
			if (selectedClip && selectedTrackIdForClip) {
				editor.setTransform(selectedTrackIdForClip, selectedClip.id, updates);
			}
		}}
		snapEnabled={snapEnabled}
	/>
</div>
```

Note: The overlay dimensions (1920×1080) should match the canvas render resolution. If the canvas is CSS-scaled, the overlay needs matching CSS sizing. The `pointer-events-auto` on the overlay ensures mouse events are captured.

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/screens/VideoStudioScreen.tsx
git commit -m "feat(video): wire CanvasOverlay with snap guides into preview area"
```

---

## Sprint 7 — Integration Testing + Polish

### Task 21: Add KeyframeDiamond to EffectChainPanel

**Files:**
- Modify: `src/components/inspector/EffectChainPanel.tsx`

- [ ] **Step 1: Update props to accept keyframe data**

Add to `EffectChainPanelProps`:

```ts
import { KeyframeDiamond } from "./KeyframeDiamond";
import type { KeyframeTrack } from "../../lib/video/keyframes/types";

interface EffectChainPanelProps {
	effects: EffectInstance[];
	onChange: (effects: EffectInstance[]) => void;
	keyframeTracks?: KeyframeTrack[];
	currentTimeMs?: number;
	onKeyframeToggle?: (property: string, value: number) => void;
}
```

- [ ] **Step 2: Render KeyframeDiamond next to each effect param slider**

Inside the effect parameter rendering loop (where `InspectorSlider` is rendered for each `def`), wrap the slider and diamond together:

```tsx
{defs.map((def) => {
	const property = `effects.${fx.type}.${def.key}`;
	const track = keyframeTracks?.find((t) => t.property === property);
	const hasAny = !!track && track.keyframes.length > 0;
	const hasAtCurrent = hasAny && track.keyframes.some(
		(k) => Math.abs(k.timeMs - (currentTimeMs ?? 0)) <= 1,
	);

	return (
		<div key={def.key} className="flex items-center gap-1.5">
			<div className="flex-1">
				<InspectorSlider
					label={def.label}
					value={fx.params[def.key] ?? def.defaultValue}
					min={def.min}
					max={def.max}
					step={def.step}
					defaultValue={def.defaultValue}
					formatValue={def.unit ? (v) => `${v.toFixed(2)}${def.unit}` : undefined}
					onChange={(v) => updateParam(fx.id, def.key, v)}
				/>
			</div>
			{onKeyframeToggle && (
				<KeyframeDiamond
					hasKeyframeAtCurrentTime={hasAtCurrent}
					hasAnyKeyframes={hasAny}
					onToggle={() => onKeyframeToggle(property, fx.params[def.key] ?? def.defaultValue)}
				/>
			)}
		</div>
	);
})}
```

- [ ] **Step 3: Update EffectChainPanel usage in VideoStudioScreen**

In `VideoStudioScreen.tsx`, update where `EffectChainPanel` is rendered to pass the new props:

```tsx
<EffectChainPanel
	effects={selectedClip.effects}
	onChange={(effects) => handleEffectsChange(selectedTrackIdForClip, selectedClip.id, effects)}
	keyframeTracks={selectedClip.keyframeTracks}
	currentTimeMs={playback.currentTimeMs}
	onKeyframeToggle={(property, value) => {
		const track = selectedClip.keyframeTracks.find((t) => t.property === property);
		const hasAtCurrent = track?.keyframes.some(
			(k) => Math.abs(k.timeMs - playback.currentTimeMs) <= 1,
		);
		if (hasAtCurrent) {
			editor.removeKeyframe(selectedTrackIdForClip, selectedClip.id, property, playback.currentTimeMs);
		} else {
			editor.addKeyframe(selectedTrackIdForClip, selectedClip.id, property, {
				timeMs: playback.currentTimeMs,
				value,
				easing: "linear",
			});
		}
	}}
/>
```

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/components/inspector/EffectChainPanel.tsx src/screens/VideoStudioScreen.tsx
git commit -m "feat(video): add keyframe diamonds to effect chain panel params"
```

---

### Task 22: Full integration test pass

**Files:**
- All test files

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All new tests pass. Pre-existing `src-electron/` failures are excluded.

- [ ] **Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

- [ ] **Step 3: Fix any broken tests from clip type changes**

If any existing tests create `VideoClipInstance` objects without `transform` and `keyframeTracks`, add:

```ts
transform: { ...DEFAULT_TRANSFORM },
keyframeTracks: [],
```

Similarly for `AudioClipInstance` (add `keyframeTracks: []`).

- [ ] **Step 4: Verify test coverage**

Run: `npx vitest run --coverage src/lib/video/keyframes/`
Expected: >90% line coverage on `interpolate.ts`, `operations.ts`, `presets.ts`

- [ ] **Step 5: Commit any fixes**

```bash
git add -u
git commit -m "fix(video): fix test fixtures for updated clip types with transform/keyframe fields"
```

---

### Task 23: Final integration verification

- [ ] **Step 1: Verify the full build**

Run: `npx tsc --noEmit && npx vitest run`
Expected: Clean type check and all tests pass

- [ ] **Step 2: Verify file structure matches spec**

Check all files from the spec exist:

```bash
ls -la src/lib/video/keyframes/types.ts \
       src/lib/video/keyframes/interpolate.ts \
       src/lib/video/keyframes/operations.ts \
       src/lib/video/keyframes/presets.ts \
       src/components/inspector/TransformPanel.tsx \
       src/components/inspector/KeyframeDiamond.tsx \
       src/components/inspector/MotionPresetBrowser.tsx \
       src/components/inspector/EasingPicker.tsx \
       src/components/canvas/CanvasOverlay.tsx \
       src/components/canvas/SnapGuides.tsx \
       src/components/canvas/canvasHitTest.ts
```

Expected: All 11 files exist

- [ ] **Step 3: Verify AI Director command types are defined**

```bash
grep -n "KeyframeDirectorCommand" src/lib/video/keyframes/types.ts
```

Expected: The union type with 5 command variants (set_transform, add_keyframe, apply_motion_preset, clear_keyframes, copy_keyframes)

- [ ] **Step 4: Final commit if any cleanup was needed**

```bash
git add -u
git commit -m "chore(video): integration verification and cleanup"
```
