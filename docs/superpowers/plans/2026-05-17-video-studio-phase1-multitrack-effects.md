# Video Studio Phase 1: Multi-Track Timeline + Extensible Effects

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single-track timeline with a multi-track model and replace the 4 hardcoded effects with an extensible effect chain system with 20+ effects and 15 filter presets.

**Architecture:** The flat `timelineClips: TimelineClipInstance[]` in `EditorState` becomes `tracks: Track[]` where each `Track` has a `type` discriminant and contains its own clips. Effects move from a rigid 4-field struct (`ClipEffects`) to a stackable `EffectInstance[]` per clip. A backwards-compatible migration layer converts old projects. The encoding pipeline bridges effect chains to FFmpeg filter graphs via a new `effectsToSegment` adapter.

**Tech Stack:** React 19, TypeScript, Vitest, Electron, FFmpeg (via Rust backend IPC)

---

## File Map

### New Files

| File | Purpose |
|------|---------|
| `src/lib/video/effects/types.ts` | `EffectType` union, `EffectInstance`, `EffectParamDef`, param schemas for all 22 effects |
| `src/lib/video/effects/types.test.ts` | Tests for param defaults, clamping, factory functions |
| `src/lib/video/effects/apply.ts` | Apply `EffectInstance[]` to a `CanvasRenderingContext2D` for preview |
| `src/lib/video/effects/apply.test.ts` | Tests for CSS filter string generation |
| `src/lib/video/effects/filters.ts` | 15 built-in `FilterPreset` definitions |
| `src/lib/video/effects/filters.test.ts` | Tests for preset integrity (all presets valid, unique IDs, effects reference valid types) |
| `src/lib/video/effects/bridge.ts` | Convert `EffectInstance[]` → `SegmentEffectsRust` for encoding pipeline compatibility |
| `src/lib/video/effects/bridge.test.ts` | Tests for bridge conversion |
| `src/lib/video/timeline/types.ts` | Multi-track model: `Track`, `VideoTrack`, `AudioTrack`, `TextTrack`, `OverlayTrack`, new `VideoClipInstance` |
| `src/lib/video/timeline/types.test.ts` | Tests for type guards, factory functions |
| `src/lib/video/timeline/operations.ts` | Multi-track CRUD: add/remove/move/split clip within a track, add/remove track |
| `src/lib/video/timeline/operations.test.ts` | Tests for all operations |
| `src/lib/video/timeline/composer.ts` | Build `Timeline` from multi-track model (replaces `buildVideoTimeline`) |
| `src/lib/video/timeline/composer.test.ts` | Tests for compositing order, z-index, overlap handling |
| `src/lib/video/timeline/migration.ts` | Convert legacy `EditorState` (v1) → new multi-track `EditorState` (v2) |
| `src/lib/video/timeline/migration.test.ts` | Round-trip migration tests |
| `src/components/inspector/EffectChainPanel.tsx` | New stackable effect chain editor (replaces `EffectsPanel.tsx` for video) |
| `src/components/inspector/FilterBrowser.tsx` | Grid of filter presets with one-click apply |

### Modified Files

| File | Changes |
|------|---------|
| `src/lib/editor/types.ts` | `EditorState` v2 with `tracks: Track[]`, bump `EditorProjectFile.version` to 2 |
| `src/hooks/useEditorState.ts` | All methods operate on tracks instead of flat `timelineClips` |
| `src/lib/editor/compositor.ts` | `effectsFilter()` reads `EffectInstance[]` instead of `ClipEffects` |
| `src/lib/editor/clipResolver.ts` | `resolveFrame()` works with multi-track (composites top-down by z-index) |
| `src/lib/editor/buildVideoTimeline.ts` | Becomes thin wrapper delegating to `composer.ts` (deprecated, kept for compat) |
| `src/lib/encoding/types.ts` | `TimelineClipInstance.effects` type changes to `EffectInstance[]` |
| `src/lib/encoding/segmentKey.ts` | `toSegmentIdentity` uses bridge to convert effects |
| `src/lib/encoding/exportMux.ts` | Uses bridge for segment identity |
| `src/screens/VideoStudioScreen.tsx` | Wire new track-based state, EffectChainPanel, FilterBrowser |
| `src/components/timeline/TimelinePanel.tsx` | Render multiple track lanes with headers |
| `src/components/timeline/timelineLayout.ts` | Compute layouts per-track |
| `src/components/inspector/EffectsPanel.tsx` | Kept for legacy but delegates to EffectChainPanel |

---

## Task 1: Effect Types and Param Schemas

**Files:**
- Create: `src/lib/video/effects/types.ts`
- Test: `src/lib/video/effects/types.test.ts`

- [ ] **Step 1: Write failing tests for effect param schemas**

```ts
// src/lib/video/effects/types.test.ts
import { describe, it, expect } from "vitest";
import {
	EFFECT_PARAM_DEFS,
	createEffectInstance,
	clampEffectParams,
	ALL_EFFECT_TYPES,
	type EffectType,
} from "./types";

describe("EFFECT_PARAM_DEFS", () => {
	it("has a definition for every effect type", () => {
		for (const type of ALL_EFFECT_TYPES) {
			expect(EFFECT_PARAM_DEFS[type]).toBeDefined();
			expect(EFFECT_PARAM_DEFS[type].length).toBeGreaterThan(0);
		}
	});

	it("every param def has valid min <= default <= max", () => {
		for (const type of ALL_EFFECT_TYPES) {
			for (const p of EFFECT_PARAM_DEFS[type]) {
				expect(p.min).toBeLessThanOrEqual(p.defaultValue);
				expect(p.defaultValue).toBeLessThanOrEqual(p.max);
			}
		}
	});
});

describe("createEffectInstance", () => {
	it("creates an instance with default params", () => {
		const inst = createEffectInstance("blur");
		expect(inst.type).toBe("blur");
		expect(inst.enabled).toBe(true);
		expect(inst.params.radius).toBe(EFFECT_PARAM_DEFS.blur[0].defaultValue);
	});

	it("generates unique IDs", () => {
		const a = createEffectInstance("blur");
		const b = createEffectInstance("blur");
		expect(a.id).not.toBe(b.id);
	});
});

describe("clampEffectParams", () => {
	it("clamps out-of-range values", () => {
		const clamped = clampEffectParams("brightness", { amount: 999 });
		const def = EFFECT_PARAM_DEFS.brightness[0];
		expect(clamped.amount).toBe(def.max);
	});

	it("ignores unknown param keys", () => {
		const clamped = clampEffectParams("brightness", { amount: 1.0, bogus: 42 });
		expect("bogus" in clamped).toBe(false);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/effects/types.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement effect types**

```ts
// src/lib/video/effects/types.ts
import { nanoid } from "nanoid";

export const ALL_EFFECT_TYPES = [
	// Color
	"brightness", "contrast", "saturation", "color_temperature", "tint",
	"hue_rotate", "exposure", "highlights", "shadows",
	// Blur / Sharpen
	"blur", "sharpen", "directional_blur", "radial_blur",
	// Stylize
	"vignette", "grain", "noise", "glow", "pixelate", "posterize",
	// Compositing
	"chroma_key", "opacity",
	// Speed
	"speed",
] as const;

export type EffectType = typeof ALL_EFFECT_TYPES[number];

export interface EffectInstance {
	id: string;
	type: EffectType;
	params: Record<string, number>;
	enabled: boolean;
}

export interface EffectParamDef {
	key: string;
	label: string;
	min: number;
	max: number;
	step: number;
	defaultValue: number;
	unit?: string;
}

export const EFFECT_PARAM_DEFS: Record<EffectType, EffectParamDef[]> = {
	brightness:        [{ key: "amount", label: "Brightness", min: 0, max: 3, step: 0.01, defaultValue: 1.0 }],
	contrast:          [{ key: "amount", label: "Contrast", min: 0, max: 3, step: 0.01, defaultValue: 1.0 }],
	saturation:        [{ key: "amount", label: "Saturation", min: 0, max: 3, step: 0.01, defaultValue: 1.0 }],
	color_temperature: [{ key: "amount", label: "Temperature", min: -100, max: 100, step: 1, defaultValue: 0, unit: "K" }],
	tint:              [{ key: "amount", label: "Tint", min: -100, max: 100, step: 1, defaultValue: 0 }],
	hue_rotate:        [{ key: "degrees", label: "Hue", min: 0, max: 360, step: 1, defaultValue: 0, unit: "°" }],
	exposure:          [{ key: "amount", label: "Exposure", min: -3, max: 3, step: 0.05, defaultValue: 0, unit: "EV" }],
	highlights:        [{ key: "amount", label: "Highlights", min: -100, max: 100, step: 1, defaultValue: 0 }],
	shadows:           [{ key: "amount", label: "Shadows", min: -100, max: 100, step: 1, defaultValue: 0 }],
	blur:              [{ key: "radius", label: "Radius", min: 0, max: 50, step: 0.5, defaultValue: 5, unit: "px" }],
	sharpen:           [{ key: "amount", label: "Amount", min: 0, max: 10, step: 0.1, defaultValue: 1.0 }],
	directional_blur:  [
		{ key: "radius", label: "Radius", min: 0, max: 50, step: 0.5, defaultValue: 10, unit: "px" },
		{ key: "angle", label: "Angle", min: 0, max: 360, step: 1, defaultValue: 0, unit: "°" },
	],
	radial_blur:       [
		{ key: "radius", label: "Radius", min: 0, max: 50, step: 0.5, defaultValue: 10, unit: "px" },
		{ key: "center_x", label: "Center X", min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
		{ key: "center_y", label: "Center Y", min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
	],
	vignette:          [
		{ key: "amount", label: "Amount", min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
		{ key: "radius", label: "Radius", min: 0.1, max: 1, step: 0.01, defaultValue: 0.7 },
	],
	grain:             [
		{ key: "amount", label: "Amount", min: 0, max: 1, step: 0.01, defaultValue: 0.3 },
		{ key: "size", label: "Size", min: 1, max: 5, step: 0.1, defaultValue: 1.5 },
	],
	noise:             [{ key: "amount", label: "Amount", min: 0, max: 1, step: 0.01, defaultValue: 0.2 }],
	glow:              [
		{ key: "radius", label: "Radius", min: 0, max: 30, step: 0.5, defaultValue: 10, unit: "px" },
		{ key: "intensity", label: "Intensity", min: 0, max: 2, step: 0.01, defaultValue: 0.5 },
	],
	pixelate:          [{ key: "size", label: "Size", min: 2, max: 100, step: 1, defaultValue: 10, unit: "px" }],
	posterize:         [{ key: "levels", label: "Levels", min: 2, max: 32, step: 1, defaultValue: 6 }],
	chroma_key:        [
		{ key: "hue", label: "Key Hue", min: 0, max: 360, step: 1, defaultValue: 120, unit: "°" },
		{ key: "tolerance", label: "Tolerance", min: 0, max: 180, step: 1, defaultValue: 40, unit: "°" },
		{ key: "softness", label: "Softness", min: 0, max: 100, step: 1, defaultValue: 10 },
	],
	opacity:           [{ key: "amount", label: "Opacity", min: 0, max: 1, step: 0.01, defaultValue: 1.0 }],
	speed:             [{ key: "amount", label: "Speed", min: 0.1, max: 8, step: 0.05, defaultValue: 1.0, unit: "x" }],
};

export function createEffectInstance(type: EffectType): EffectInstance {
	const params: Record<string, number> = {};
	for (const def of EFFECT_PARAM_DEFS[type]) {
		params[def.key] = def.defaultValue;
	}
	return { id: nanoid(8), type, enabled: true, params };
}

export function clampEffectParams(
	type: EffectType,
	raw: Record<string, number>,
): Record<string, number> {
	const defs = EFFECT_PARAM_DEFS[type];
	const result: Record<string, number> = {};
	for (const def of defs) {
		const v = raw[def.key] ?? def.defaultValue;
		result[def.key] = Math.max(def.min, Math.min(def.max, v));
	}
	return result;
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/effects/types.test.ts`
Expected: PASS (all 5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/effects/types.ts src/lib/video/effects/types.test.ts
git commit -m "feat(video): add extensible effect type system with 22 effects and param schemas"
```

---

## Task 2: Canvas Effect Application

**Files:**
- Create: `src/lib/video/effects/apply.ts`
- Test: `src/lib/video/effects/apply.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/effects/apply.test.ts
import { describe, it, expect } from "vitest";
import { buildCssFilter, buildCanvasOperations } from "./apply";
import type { EffectInstance } from "./types";

describe("buildCssFilter", () => {
	it("returns 'none' for empty chain", () => {
		expect(buildCssFilter([])).toBe("none");
	});

	it("maps brightness to CSS filter", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("brightness(1.5)");
	});

	it("chains multiple CSS-filter effects", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
			{ id: "2", type: "contrast", params: { amount: 0.8 }, enabled: true },
			{ id: "3", type: "saturation", params: { amount: 1.5 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("brightness(1.2) contrast(0.8) saturate(1.5)");
	});

	it("skips disabled effects", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: false },
			{ id: "2", type: "contrast", params: { amount: 0.8 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("contrast(0.8)");
	});

	it("handles hue_rotate", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "hue_rotate", params: { degrees: 90 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("hue-rotate(90deg)");
	});

	it("handles blur", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "blur", params: { radius: 5 }, enabled: true },
		];
		expect(buildCssFilter(chain)).toBe("blur(5px)");
	});
});

describe("buildCanvasOperations", () => {
	it("returns empty for effects that are purely CSS-filterable", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
		];
		const ops = buildCanvasOperations(chain);
		expect(ops).toEqual([]);
	});

	it("returns vignette operation for vignette effect", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "vignette", params: { amount: 0.5, radius: 0.7 }, enabled: true },
		];
		const ops = buildCanvasOperations(chain);
		expect(ops).toHaveLength(1);
		expect(ops[0].type).toBe("vignette");
	});

	it("returns opacity operation", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "opacity", params: { amount: 0.5 }, enabled: true },
		];
		const ops = buildCanvasOperations(chain);
		expect(ops).toHaveLength(1);
		expect(ops[0].type).toBe("opacity");
	});
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/effects/apply.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement canvas effect application**

```ts
// src/lib/video/effects/apply.ts
import type { EffectInstance, EffectType } from "./types";

const CSS_FILTER_MAP: Partial<Record<EffectType, (params: Record<string, number>) => string>> = {
	brightness: (p) => `brightness(${p.amount})`,
	contrast: (p) => `contrast(${p.amount})`,
	saturation: (p) => `saturate(${p.amount})`,
	hue_rotate: (p) => `hue-rotate(${p.degrees}deg)`,
	blur: (p) => `blur(${p.radius}px)`,
	sharpen: () => "",
	exposure: (p) => `brightness(${Math.pow(2, p.amount)})`,
	color_temperature: (p) => {
		if (p.amount === 0) return "";
		const hue = p.amount > 0 ? 15 : -15;
		const sat = 1 + Math.abs(p.amount) / 200;
		return `hue-rotate(${hue * (p.amount / 100)}deg) saturate(${sat})`;
	},
	tint: (p) => {
		if (p.amount === 0) return "";
		return `hue-rotate(${p.amount * 1.2}deg)`;
	},
};

export function buildCssFilter(chain: EffectInstance[]): string {
	const parts: string[] = [];
	for (const fx of chain) {
		if (!fx.enabled) continue;
		const mapper = CSS_FILTER_MAP[fx.type];
		if (mapper) {
			const result = mapper(fx.params);
			if (result) parts.push(result);
		}
	}
	return parts.length > 0 ? parts.join(" ") : "none";
}

export interface CanvasPostOp {
	type: EffectType;
	params: Record<string, number>;
}

const POST_OP_TYPES = new Set<EffectType>([
	"vignette", "grain", "noise", "glow", "pixelate",
	"posterize", "chroma_key", "opacity",
]);

export function buildCanvasOperations(chain: EffectInstance[]): CanvasPostOp[] {
	const ops: CanvasPostOp[] = [];
	for (const fx of chain) {
		if (!fx.enabled) continue;
		if (POST_OP_TYPES.has(fx.type)) {
			ops.push({ type: fx.type, params: { ...fx.params } });
		}
	}
	return ops;
}

export function applyPostOps(
	ctx: CanvasRenderingContext2D,
	ops: CanvasPostOp[],
): void {
	const cw = ctx.canvas.width;
	const ch = ctx.canvas.height;

	for (const op of ops) {
		switch (op.type) {
			case "opacity": {
				ctx.save();
				ctx.globalCompositeOperation = "destination-in";
				ctx.globalAlpha = op.params.amount;
				ctx.fillStyle = "#fff";
				ctx.fillRect(0, 0, cw, ch);
				ctx.restore();
				break;
			}
			case "vignette": {
				const cx = cw / 2;
				const cy = ch / 2;
				const maxR = Math.hypot(cx, cy);
				const innerR = maxR * op.params.radius;
				const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, maxR);
				grad.addColorStop(0, "rgba(0,0,0,0)");
				grad.addColorStop(1, `rgba(0,0,0,${op.params.amount})`);
				ctx.save();
				ctx.fillStyle = grad;
				ctx.fillRect(0, 0, cw, ch);
				ctx.restore();
				break;
			}
			case "grain": {
				const imageData = ctx.getImageData(0, 0, cw, ch);
				const data = imageData.data;
				const amount = op.params.amount * 80;
				for (let i = 0; i < data.length; i += 4) {
					const noise = (Math.random() - 0.5) * amount;
					data[i] = Math.max(0, Math.min(255, data[i] + noise));
					data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise));
					data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise));
				}
				ctx.putImageData(imageData, 0, 0);
				break;
			}
			case "noise": {
				const imageData2 = ctx.getImageData(0, 0, cw, ch);
				const data2 = imageData2.data;
				const amt = op.params.amount * 100;
				for (let i = 0; i < data2.length; i += 4) {
					const r = (Math.random() - 0.5) * amt;
					const g = (Math.random() - 0.5) * amt;
					const b = (Math.random() - 0.5) * amt;
					data2[i] = Math.max(0, Math.min(255, data2[i] + r));
					data2[i + 1] = Math.max(0, Math.min(255, data2[i + 1] + g));
					data2[i + 2] = Math.max(0, Math.min(255, data2[i + 2] + b));
				}
				ctx.putImageData(imageData2, 0, 0);
				break;
			}
			case "pixelate": {
				const size = Math.max(2, Math.floor(op.params.size));
				const imageData3 = ctx.getImageData(0, 0, cw, ch);
				const data3 = imageData3.data;
				for (let y = 0; y < ch; y += size) {
					for (let x = 0; x < cw; x += size) {
						const idx = (y * cw + x) * 4;
						const r = data3[idx], g = data3[idx + 1], b = data3[idx + 2];
						for (let dy = 0; dy < size && y + dy < ch; dy++) {
							for (let dx = 0; dx < size && x + dx < cw; dx++) {
								const i = ((y + dy) * cw + (x + dx)) * 4;
								data3[i] = r;
								data3[i + 1] = g;
								data3[i + 2] = b;
							}
						}
					}
				}
				ctx.putImageData(imageData3, 0, 0);
				break;
			}
			case "glow": {
				ctx.save();
				ctx.globalCompositeOperation = "screen";
				ctx.filter = `blur(${op.params.radius}px)`;
				ctx.globalAlpha = op.params.intensity;
				ctx.drawImage(ctx.canvas, 0, 0);
				ctx.restore();
				break;
			}
			case "posterize": {
				const levels = Math.max(2, Math.floor(op.params.levels));
				const imageData4 = ctx.getImageData(0, 0, cw, ch);
				const data4 = imageData4.data;
				const step = 255 / (levels - 1);
				for (let i = 0; i < data4.length; i += 4) {
					data4[i] = Math.round(data4[i] / step) * step;
					data4[i + 1] = Math.round(data4[i + 1] / step) * step;
					data4[i + 2] = Math.round(data4[i + 2] / step) * step;
				}
				ctx.putImageData(imageData4, 0, 0);
				break;
			}
		}
	}
}

export function getSpeedFromChain(chain: EffectInstance[]): number {
	for (const fx of chain) {
		if (fx.type === "speed" && fx.enabled) return fx.params.amount;
	}
	return 1.0;
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/effects/apply.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/effects/apply.ts src/lib/video/effects/apply.test.ts
git commit -m "feat(video): add canvas effect application with CSS filters and post-processing ops"
```

---

## Task 3: Filter Presets

**Files:**
- Create: `src/lib/video/effects/filters.ts`
- Test: `src/lib/video/effects/filters.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/effects/filters.test.ts
import { describe, it, expect } from "vitest";
import { FILTER_PRESETS, type FilterPreset } from "./filters";
import { ALL_EFFECT_TYPES } from "./types";

describe("FILTER_PRESETS", () => {
	it("has at least 15 presets", () => {
		expect(FILTER_PRESETS.length).toBeGreaterThanOrEqual(15);
	});

	it("every preset has a unique ID", () => {
		const ids = FILTER_PRESETS.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("every effect in every preset references a valid EffectType", () => {
		const validTypes = new Set(ALL_EFFECT_TYPES);
		for (const preset of FILTER_PRESETS) {
			for (const fx of preset.effects) {
				expect(validTypes.has(fx.type)).toBe(true);
			}
		}
	});

	it("every preset has a name and category", () => {
		for (const preset of FILTER_PRESETS) {
			expect(preset.name.length).toBeGreaterThan(0);
			expect(preset.category.length).toBeGreaterThan(0);
		}
	});
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/effects/filters.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement 15 filter presets**

```ts
// src/lib/video/effects/filters.ts
import type { EffectInstance } from "./types";

export type FilterCategory =
	| "cinematic" | "vintage" | "film" | "bw"
	| "warm" | "cool" | "social" | "dramatic";

export interface FilterPreset {
	id: string;
	name: string;
	category: FilterCategory;
	effects: EffectInstance[];
}

function fx(id: string, type: EffectInstance["type"], params: Record<string, number>): EffectInstance {
	return { id, type, params, enabled: true };
}

export const FILTER_PRESETS: FilterPreset[] = [
	{
		id: "cinematic",
		name: "Cinematic",
		category: "cinematic",
		effects: [
			fx("cin-1", "color_temperature", { amount: 15 }),
			fx("cin-2", "saturation", { amount: 0.85 }),
			fx("cin-3", "contrast", { amount: 1.15 }),
			fx("cin-4", "vignette", { amount: 0.35, radius: 0.65 }),
		],
	},
	{
		id: "vintage-70s",
		name: "Vintage 70s",
		category: "vintage",
		effects: [
			fx("v70-1", "color_temperature", { amount: 30 }),
			fx("v70-2", "contrast", { amount: 0.85 }),
			fx("v70-3", "saturation", { amount: 0.75 }),
			fx("v70-4", "grain", { amount: 0.25, size: 2.0 }),
		],
	},
	{
		id: "film-noir",
		name: "Film Noir",
		category: "bw",
		effects: [
			fx("fn-1", "saturation", { amount: 0 }),
			fx("fn-2", "contrast", { amount: 1.6 }),
			fx("fn-3", "vignette", { amount: 0.6, radius: 0.5 }),
		],
	},
	{
		id: "golden-hour",
		name: "Golden Hour",
		category: "warm",
		effects: [
			fx("gh-1", "color_temperature", { amount: 40 }),
			fx("gh-2", "brightness", { amount: 1.1 }),
			fx("gh-3", "glow", { radius: 8, intensity: 0.3 }),
		],
	},
	{
		id: "cool-blue",
		name: "Cool Blue",
		category: "cool",
		effects: [
			fx("cb-1", "tint", { amount: -30 }),
			fx("cb-2", "contrast", { amount: 1.2 }),
			fx("cb-3", "saturation", { amount: 0.8 }),
		],
	},
	{
		id: "faded-polaroid",
		name: "Faded Polaroid",
		category: "vintage",
		effects: [
			fx("fp-1", "saturation", { amount: 0.6 }),
			fx("fp-2", "brightness", { amount: 1.1 }),
			fx("fp-3", "color_temperature", { amount: 20 }),
			fx("fp-4", "grain", { amount: 0.2, size: 1.5 }),
		],
	},
	{
		id: "high-contrast-bw",
		name: "High Contrast B&W",
		category: "bw",
		effects: [
			fx("hcbw-1", "saturation", { amount: 0 }),
			fx("hcbw-2", "contrast", { amount: 1.8 }),
			fx("hcbw-3", "sharpen", { amount: 1.5 }),
		],
	},
	{
		id: "pastel",
		name: "Pastel",
		category: "social",
		effects: [
			fx("pas-1", "saturation", { amount: 0.5 }),
			fx("pas-2", "brightness", { amount: 1.15 }),
			fx("pas-3", "contrast", { amount: 0.9 }),
		],
	},
	{
		id: "neon-night",
		name: "Neon Night",
		category: "dramatic",
		effects: [
			fx("nn-1", "saturation", { amount: 1.8 }),
			fx("nn-2", "contrast", { amount: 1.3 }),
			fx("nn-3", "tint", { amount: -20 }),
		],
	},
	{
		id: "documentary",
		name: "Documentary",
		category: "cinematic",
		effects: [
			fx("doc-1", "saturation", { amount: 0.9 }),
			fx("doc-2", "contrast", { amount: 1.05 }),
			fx("doc-3", "grain", { amount: 0.1, size: 1.0 }),
		],
	},
	{
		id: "instagram-warm",
		name: "Instagram Warm",
		category: "social",
		effects: [
			fx("iw-1", "color_temperature", { amount: 25 }),
			fx("iw-2", "saturation", { amount: 1.2 }),
			fx("iw-3", "vignette", { amount: 0.2, radius: 0.75 }),
		],
	},
	{
		id: "muted-earth",
		name: "Muted Earth",
		category: "vintage",
		effects: [
			fx("me-1", "saturation", { amount: 0.65 }),
			fx("me-2", "color_temperature", { amount: 15 }),
			fx("me-3", "contrast", { amount: 1.05 }),
		],
	},
	{
		id: "cyberpunk",
		name: "Cyberpunk",
		category: "dramatic",
		effects: [
			fx("cp-1", "tint", { amount: -40 }),
			fx("cp-2", "contrast", { amount: 1.4 }),
			fx("cp-3", "saturation", { amount: 1.3 }),
			fx("cp-4", "glow", { radius: 6, intensity: 0.4 }),
		],
	},
	{
		id: "sunset-glow",
		name: "Sunset Glow",
		category: "warm",
		effects: [
			fx("sg-1", "color_temperature", { amount: 50 }),
			fx("sg-2", "brightness", { amount: 1.05 }),
			fx("sg-3", "glow", { radius: 12, intensity: 0.25 }),
		],
	},
	{
		id: "vhs-retro",
		name: "VHS Retro",
		category: "vintage",
		effects: [
			fx("vhs-1", "noise", { amount: 0.15 }),
			fx("vhs-2", "blur", { radius: 0.5 }),
			fx("vhs-3", "saturation", { amount: 0.8 }),
			fx("vhs-4", "contrast", { amount: 0.9 }),
		],
	},
];
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/effects/filters.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/effects/filters.ts src/lib/video/effects/filters.test.ts
git commit -m "feat(video): add 15 built-in filter presets across 8 categories"
```

---

## Task 4: Multi-Track Timeline Types

**Files:**
- Create: `src/lib/video/timeline/types.ts`
- Test: `src/lib/video/timeline/types.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/timeline/types.test.ts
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
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/timeline/types.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement multi-track types**

```ts
// src/lib/video/timeline/types.ts
import { nanoid } from "nanoid";
import type { EffectInstance } from "../effects/types";
import type { ClipTrim, SpeedKeyframe, LoopRegion, ClipTransition } from "../../encoding/types";

// ── Track types ───────────────────────────────────────────

export type TrackType = "video" | "audio" | "text" | "overlay";

interface TrackBase {
	id: string;
	type: TrackType;
	name: string;
	visible: boolean;
	locked: boolean;
}

export interface VideoClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	effects: EffectInstance[];
	loopCount: number;
	loopRegions?: LoopRegion[];
	speedMap?: SpeedKeyframe[];
	startMs: number;
}

export interface VideoTrack extends TrackBase {
	type: "video";
	clips: VideoClipInstance[];
}

export interface AudioClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	volume: number;
	fadeInMs: number;
	fadeOutMs: number;
	startMs: number;
}

export interface AudioTrack extends TrackBase {
	type: "audio";
	clips: AudioClipInstance[];
}

export interface TextClipInstance {
	id: string;
	text: string;
	startMs: number;
	durationMs: number;
}

export interface TextTrack extends TrackBase {
	type: "text";
	clips: TextClipInstance[];
}

export interface OverlayClipInstance {
	id: string;
	mediaItemId: string;
	startMs: number;
	durationMs: number;
}

export interface OverlayTrack extends TrackBase {
	type: "overlay";
	clips: OverlayClipInstance[];
}

export type Track = VideoTrack | AudioTrack | TextTrack | OverlayTrack;

// ── Factory functions ─────────────────────────────────────

export function createVideoTrack(name: string): VideoTrack {
	return { id: nanoid(8), type: "video", name, visible: true, locked: false, clips: [] };
}

export function createAudioTrack(name: string): AudioTrack {
	return { id: nanoid(8), type: "audio", name, visible: true, locked: false, clips: [] };
}

export function createTextTrack(name: string): TextTrack {
	return { id: nanoid(8), type: "text", name, visible: true, locked: false, clips: [] };
}

export function createOverlayTrack(name: string): OverlayTrack {
	return { id: nanoid(8), type: "overlay", name, visible: true, locked: false, clips: [] };
}

export function createVideoClip(mediaItemId: string, durationSec: number, startMs = 0): VideoClipInstance {
	return {
		id: nanoid(8),
		mediaItemId,
		trim: { inPoint: 0, outPoint: durationSec },
		effects: [],
		loopCount: 1,
		startMs,
	};
}

// ── Type guards ───────────────────────────────────────────

export function isVideoTrack(t: Track): t is VideoTrack { return t.type === "video"; }
export function isAudioTrack(t: Track): t is AudioTrack { return t.type === "audio"; }
export function isTextTrack(t: Track): t is TextTrack { return t.type === "text"; }
export function isOverlayTrack(t: Track): t is OverlayTrack { return t.type === "overlay"; }
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/timeline/types.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/timeline/types.ts src/lib/video/timeline/types.test.ts
git commit -m "feat(video): add multi-track timeline types with factory functions and type guards"
```

---

## Task 5: Multi-Track Timeline Operations

**Files:**
- Create: `src/lib/video/timeline/operations.ts`
- Test: `src/lib/video/timeline/operations.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/timeline/operations.test.ts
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
import { createVideoTrack, createVideoClip, type VideoTrack, type Track } from "./types";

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
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/timeline/operations.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement operations**

```ts
// src/lib/video/timeline/operations.ts
import { nanoid } from "nanoid";
import type { Track, VideoTrack, VideoClipInstance } from "./types";

export function addClipToTrack<T extends Track>(track: T, clip: T["clips"][number]): T {
	return { ...track, clips: [...track.clips, clip] } as T;
}

export function removeClipFromTrack<T extends Track>(track: T, clipId: string): T {
	return { ...track, clips: track.clips.filter((c: { id: string }) => c.id !== clipId) } as T;
}

export function moveClipInTrack<T extends Track>(track: T, fromIndex: number, toIndex: number): T {
	if (fromIndex === toIndex) return track;
	const clips = [...track.clips];
	const [moved] = clips.splice(fromIndex, 1);
	clips.splice(toIndex, 0, moved);
	return { ...track, clips } as T;
}

export function splitVideoClip(
	clip: VideoClipInstance,
	splitAtSec: number,
): [VideoClipInstance, VideoClipInstance] {
	const clamped = Math.max(
		clip.trim.inPoint + 0.001,
		Math.min(splitAtSec, clip.trim.outPoint - 0.001),
	);
	const left: VideoClipInstance = {
		...clip,
		id: nanoid(8),
		trim: { inPoint: clip.trim.inPoint, outPoint: clamped },
	};
	const right: VideoClipInstance = {
		...clip,
		id: nanoid(8),
		trim: { inPoint: clamped, outPoint: clip.trim.outPoint },
		startMs: clip.startMs + (clamped - clip.trim.inPoint) * 1000,
	};
	return [left, right];
}

export function addTrack(tracks: Track[], track: Track): Track[] {
	return [...tracks, track];
}

export function removeTrack(tracks: Track[], trackId: string): Track[] {
	return tracks.filter((t) => t.id !== trackId);
}

export function moveTrack(tracks: Track[], fromIndex: number, toIndex: number): Track[] {
	if (fromIndex === toIndex) return tracks;
	const result = [...tracks];
	const [moved] = result.splice(fromIndex, 1);
	result.splice(toIndex, 0, moved);
	return result;
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/timeline/operations.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/timeline/operations.ts src/lib/video/timeline/operations.test.ts
git commit -m "feat(video): add multi-track timeline CRUD operations"
```

---

## Task 6: Multi-Track Timeline Composer

**Files:**
- Create: `src/lib/video/timeline/composer.ts`
- Test: `src/lib/video/timeline/composer.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/timeline/composer.test.ts
import { describe, it, expect } from "vitest";
import { composeTimeline } from "./composer";
import { createVideoTrack, createVideoClip, type Track, type VideoClipInstance } from "./types";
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
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/timeline/composer.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement composer**

```ts
// src/lib/video/timeline/composer.ts
import type { Track, VideoTrack, VideoClipInstance } from "./types";
import type { MediaItem } from "../../../components/MediaPool";
import { getSpeedFromChain } from "../effects/apply";
import { isVideoTrack } from "./types";

export interface ComposedTimelineClip {
	id: string;
	clipInstanceId: string;
	mediaItemId: string;
	trim: { inPoint: number; outPoint: number };
	effects: import("../effects/types").EffectInstance[];
	startOnTimeline: number;
	trackIndex: number;
}

export interface ComposedTimeline {
	clips: ComposedTimelineClip[];
	durationSeconds: number;
}

export function composeTimeline(
	tracks: Track[],
	mediaItems: MediaItem[],
	clipDurations: Record<string, number>,
): ComposedTimeline {
	const mediaSet = new Set(mediaItems.map((m) => m.id));
	const composed: ComposedTimelineClip[] = [];
	let maxEnd = 0;

	for (let ti = 0; ti < tracks.length; ti++) {
		const track = tracks[ti];
		if (!track.visible) continue;
		if (!isVideoTrack(track)) continue;

		for (const clip of track.clips) {
			if (!mediaSet.has(clip.mediaItemId)) continue;

			const speed = getSpeedFromChain(clip.effects);
			const durSec = (clip.trim.outPoint - clip.trim.inPoint) / (speed || 1);
			const startSec = clip.startMs / 1000;

			composed.push({
				id: `tc-${clip.id}`,
				clipInstanceId: clip.id,
				mediaItemId: clip.mediaItemId,
				trim: clip.trim,
				effects: clip.effects,
				startOnTimeline: startSec,
				trackIndex: ti,
			});

			const endSec = startSec + durSec;
			if (endSec > maxEnd) maxEnd = endSec;
		}
	}

	composed.sort((a, b) => a.startOnTimeline - b.startOnTimeline || a.trackIndex - b.trackIndex);

	return { clips: composed, durationSeconds: maxEnd };
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/timeline/composer.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/timeline/composer.ts src/lib/video/timeline/composer.test.ts
git commit -m "feat(video): add multi-track timeline composer for preview and export"
```

---

## Task 7: Effects Bridge (EffectInstance[] → SegmentEffectsRust)

**Files:**
- Create: `src/lib/video/effects/bridge.ts`
- Test: `src/lib/video/effects/bridge.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/effects/bridge.test.ts
import { describe, it, expect } from "vitest";
import { effectChainToSegmentEffects, effectChainToLegacy } from "./bridge";
import type { EffectInstance } from "./types";

describe("effectChainToSegmentEffects", () => {
	it("returns defaults for empty chain", () => {
		const result = effectChainToSegmentEffects([]);
		expect(result).toEqual({ brightness: 1, contrast: 1, saturation: 1, speed: 1 });
	});

	it("extracts brightness/contrast/saturation/speed from chain", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: true },
			{ id: "2", type: "contrast", params: { amount: 0.8 }, enabled: true },
			{ id: "3", type: "speed", params: { amount: 2.0 }, enabled: true },
		];
		const result = effectChainToSegmentEffects(chain);
		expect(result.brightness).toBe(1.5);
		expect(result.contrast).toBe(0.8);
		expect(result.saturation).toBe(1);
		expect(result.speed).toBe(2.0);
	});

	it("skips disabled effects", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.5 }, enabled: false },
		];
		const result = effectChainToSegmentEffects(chain);
		expect(result.brightness).toBe(1);
	});
});

describe("effectChainToLegacy", () => {
	it("converts chain to old ClipEffects shape", () => {
		const chain: EffectInstance[] = [
			{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
			{ id: "2", type: "saturation", params: { amount: 0.9 }, enabled: true },
		];
		const legacy = effectChainToLegacy(chain);
		expect(legacy.brightness).toBe(1.2);
		expect(legacy.saturation).toBe(0.9);
		expect(legacy.contrast).toBe(1);
		expect(legacy.speed).toBe(1);
	});
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/effects/bridge.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement bridge**

```ts
// src/lib/video/effects/bridge.ts
import type { EffectInstance } from "./types";
import type { SegmentEffectsRust } from "../../encoding/rustBridge";

export interface LegacyClipEffects {
	brightness: number;
	contrast: number;
	saturation: number;
	speed: number;
}

export function effectChainToSegmentEffects(chain: EffectInstance[]): SegmentEffectsRust {
	const result: SegmentEffectsRust = { brightness: 1, contrast: 1, saturation: 1, speed: 1 };
	for (const fx of chain) {
		if (!fx.enabled) continue;
		switch (fx.type) {
			case "brightness": result.brightness = fx.params.amount; break;
			case "contrast": result.contrast = fx.params.amount; break;
			case "saturation": result.saturation = fx.params.amount; break;
			case "speed": result.speed = fx.params.amount; break;
		}
	}
	return result;
}

export function effectChainToLegacy(chain: EffectInstance[]): LegacyClipEffects {
	const seg = effectChainToSegmentEffects(chain);
	return { brightness: seg.brightness, contrast: seg.contrast, saturation: seg.saturation, speed: seg.speed };
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/effects/bridge.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/effects/bridge.ts src/lib/video/effects/bridge.test.ts
git commit -m "feat(video): add effect chain to segment effects bridge for encoding pipeline"
```

---

## Task 8: Migration Layer (Legacy → Multi-Track)

**Files:**
- Create: `src/lib/video/timeline/migration.ts`
- Test: `src/lib/video/timeline/migration.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/video/timeline/migration.test.ts
import { describe, it, expect } from "vitest";
import { migrateV1toV2 } from "./migration";
import type { EditorState as LegacyEditorState } from "../../editor/types";
import { DEFAULT_EFFECTS } from "../../encoding/types";
import { isVideoTrack } from "./types";

describe("migrateV1toV2", () => {
	it("converts flat timelineClips to a single video track", () => {
		const legacy: LegacyEditorState = {
			mediaItems: [{ id: "m1", name: "test.mp4", type: "video", path: "/tmp/test.mp4", src: "file:///tmp/test.mp4" }],
			timelineClips: [
				{
					id: "clip-1",
					mediaItemId: "m1",
					trim: { inPoint: 0, outPoint: 10 },
					effects: { brightness: 1.2, contrast: 1.0, saturation: 0.8, speed: 1.0 },
					loopCount: 1,
				},
			],
			selectedClipId: "clip-1",
			clipTransitions: {},
			clipDurations: { m1: 10 },
			clipFps: { m1: 30 },
		};

		const v2 = migrateV1toV2(legacy);
		expect(v2.tracks).toHaveLength(1);
		expect(isVideoTrack(v2.tracks[0])).toBe(true);

		if (isVideoTrack(v2.tracks[0])) {
			expect(v2.tracks[0].clips).toHaveLength(1);
			const clip = v2.tracks[0].clips[0];
			expect(clip.mediaItemId).toBe("m1");
			expect(clip.effects).toHaveLength(3);
			expect(clip.effects.find((e) => e.type === "brightness")?.params.amount).toBe(1.2);
			expect(clip.effects.find((e) => e.type === "saturation")?.params.amount).toBe(0.8);
		}
	});

	it("preserves mediaItems, transitions, durations, fps", () => {
		const legacy: LegacyEditorState = {
			mediaItems: [{ id: "m1", name: "test.mp4", type: "video", path: "/tmp/test.mp4", src: "file:///tmp/test.mp4" }],
			timelineClips: [],
			selectedClipId: null,
			clipTransitions: { "c1": { type: "crossfade", durationMs: 500 } },
			clipDurations: { m1: 10 },
			clipFps: { m1: 30 },
		};

		const v2 = migrateV1toV2(legacy);
		expect(v2.mediaItems).toEqual(legacy.mediaItems);
		expect(v2.clipTransitions).toEqual(legacy.clipTransitions);
		expect(v2.clipDurations).toEqual(legacy.clipDurations);
		expect(v2.clipFps).toEqual(legacy.clipFps);
	});

	it("omits effects at default values during migration", () => {
		const legacy: LegacyEditorState = {
			mediaItems: [],
			timelineClips: [
				{
					id: "clip-1",
					mediaItemId: "m1",
					trim: { inPoint: 0, outPoint: 5 },
					effects: { ...DEFAULT_EFFECTS },
					loopCount: 1,
				},
			],
			selectedClipId: null,
			clipTransitions: {},
			clipDurations: {},
			clipFps: {},
		};

		const v2 = migrateV1toV2(legacy);
		if (isVideoTrack(v2.tracks[0])) {
			expect(v2.tracks[0].clips[0].effects).toEqual([]);
		}
	});
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/lib/video/timeline/migration.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement migration**

```ts
// src/lib/video/timeline/migration.ts
import { nanoid } from "nanoid";
import type { EditorState as LegacyEditorState } from "../../editor/types";
import type { TimelineClipInstance, ClipEffects } from "../../encoding/types";
import { DEFAULT_EFFECTS } from "../../encoding/types";
import type { Track, VideoClipInstance } from "./types";
import { createVideoTrack } from "./types";
import type { EffectInstance } from "../effects/types";
import type { EditorStateV2 } from "./editorStateV2";

function legacyEffectsToChain(fx: ClipEffects): EffectInstance[] {
	const chain: EffectInstance[] = [];
	if (fx.brightness !== DEFAULT_EFFECTS.brightness) {
		chain.push({ id: nanoid(8), type: "brightness", params: { amount: fx.brightness }, enabled: true });
	}
	if (fx.contrast !== DEFAULT_EFFECTS.contrast) {
		chain.push({ id: nanoid(8), type: "contrast", params: { amount: fx.contrast }, enabled: true });
	}
	if (fx.saturation !== DEFAULT_EFFECTS.saturation) {
		chain.push({ id: nanoid(8), type: "saturation", params: { amount: fx.saturation }, enabled: true });
	}
	if (fx.speed !== DEFAULT_EFFECTS.speed) {
		chain.push({ id: nanoid(8), type: "speed", params: { amount: fx.speed }, enabled: true });
	}
	return chain;
}

function legacyClipToVideoClip(clip: TimelineClipInstance, index: number): VideoClipInstance {
	return {
		id: clip.id,
		mediaItemId: clip.mediaItemId,
		trim: { ...clip.trim },
		effects: legacyEffectsToChain(clip.effects),
		loopCount: clip.loopCount,
		loopRegions: clip.loopRegions?.map((r) => ({ ...r })),
		speedMap: clip.speedMap?.map((k) => ({ ...k })),
		startMs: 0,
	};
}

export function migrateV1toV2(legacy: LegacyEditorState): EditorStateV2 {
	const track = createVideoTrack("Video 1");
	track.clips = legacy.timelineClips.map(legacyClipToVideoClip);

	return {
		version: 2,
		mediaItems: legacy.mediaItems,
		tracks: [track],
		selectedClipId: legacy.selectedClipId,
		selectedTrackId: track.id,
		clipTransitions: legacy.clipTransitions,
		clipDurations: legacy.clipDurations,
		clipFps: legacy.clipFps,
	};
}
```

This references an `EditorStateV2` type. We'll create it as a minimal export in the same directory so the migration and the later EditorState refactor can both use it:

```ts
// src/lib/video/timeline/editorStateV2.ts
import type { MediaItem } from "../../../components/MediaPool";
import type { ClipTransition } from "../../encoding/types";
import type { Track } from "./types";

export interface EditorStateV2 {
	version: 2;
	mediaItems: MediaItem[];
	tracks: Track[];
	selectedClipId: string | null;
	selectedTrackId: string | null;
	clipTransitions: Record<string, ClipTransition>;
	clipDurations: Record<string, number>;
	clipFps: Record<string, number>;
}

export const INITIAL_EDITOR_STATE_V2: EditorStateV2 = {
	version: 2,
	mediaItems: [],
	tracks: [],
	selectedClipId: null,
	selectedTrackId: null,
	clipTransitions: {},
	clipDurations: {},
	clipFps: {},
};
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/video/timeline/migration.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/timeline/migration.ts src/lib/video/timeline/migration.test.ts src/lib/video/timeline/editorStateV2.ts
git commit -m "feat(video): add v1→v2 migration layer for legacy single-track projects"
```

---

## Task 9: Refactor EditorState and useEditorState to Multi-Track

**Files:**
- Modify: `src/lib/editor/types.ts`
- Modify: `src/hooks/useEditorState.ts`
- Modify: `src/lib/editor/clipOperations.ts`

This is the largest refactor task. It replaces the flat `timelineClips` array with the multi-track `tracks` array, wires in the new effect chain types, and updates all editor operations. The existing `EditorProjectFile` gets a version 2 format with a migration path for version 1 files.

- [ ] **Step 1: Update EditorState types**

Replace `src/lib/editor/types.ts` with:

```ts
// src/lib/editor/types.ts
import type { ClipTransition } from "../encoding/types";
import type { MediaItem } from "../../components/MediaPool";
import type { Track } from "../video/timeline/types";
import { createVideoTrack } from "../video/timeline/types";
import type { EditorStateV2 } from "../video/timeline/editorStateV2";

// Re-export V2 as the canonical EditorState
export type EditorState = EditorStateV2;

export { INITIAL_EDITOR_STATE_V2 as INITIAL_EDITOR_STATE } from "../video/timeline/editorStateV2";

export interface EditorProjectFile {
	version: 1 | 2;
	id: string;
	name: string;
	createdAt: number;
	updatedAt: number;
	state: EditorState | LegacyEditorStateV1;
}

export interface LegacyEditorStateV1 {
	mediaItems: MediaItem[];
	timelineClips: import("../encoding/types").TimelineClipInstance[];
	selectedClipId: string | null;
	clipTransitions: Record<string, ClipTransition>;
	clipDurations: Record<string, number>;
	clipFps: Record<string, number>;
}

export function isLegacyState(state: unknown): state is LegacyEditorStateV1 {
	return typeof state === "object" && state !== null && "timelineClips" in state && !("tracks" in state);
}
```

- [ ] **Step 2: Refactor useEditorState for multi-track**

This is a significant rewrite of `src/hooks/useEditorState.ts`. The public API changes:
- `state.timelineClips` → `state.tracks` (callers iterate tracks to find clips)
- `addClipForMedia` now takes a `trackId` parameter
- `splitClipAt`, `removeClip`, `moveClip` now take `trackId`
- `setEffects` now takes `EffectInstance[]`
- New: `addTrack`, `removeTrack`, `moveTrack`, `selectTrack`

Replace the full content of `src/hooks/useEditorState.ts`:

```ts
// src/hooks/useEditorState.ts
import { useCallback } from "react";
import { nanoid } from "nanoid";
import type { MediaItem } from "../components/MediaPool";
import type { ClipTrim, ClipTransition } from "../lib/encoding/types";
import { DEFAULT_IMAGE_DURATION } from "../lib/encoding/types";
import type { EffectInstance } from "../lib/video/effects/types";
import type { Track, VideoClipInstance, VideoTrack } from "../lib/video/timeline/types";
import { createVideoTrack, createVideoClip, isVideoTrack } from "../lib/video/timeline/types";
import type { EditorState } from "../lib/editor/types";
import { INITIAL_EDITOR_STATE } from "../lib/editor/types";
import { useHistory, type UseHistoryResult } from "./useHistory";

export interface UseEditorStateResult {
	state: EditorState;

	undo: () => void;
	redo: () => void;
	canUndo: boolean;
	canRedo: boolean;
	resetHistory: (initial: EditorState) => void;

	// Media
	addMediaItems: (items: MediaItem[]) => void;
	removeMedia: (itemId: string) => void;

	// Tracks
	addTrack: (track: Track) => void;
	removeTrack: (trackId: string) => void;
	moveTrack: (fromIndex: number, toIndex: number) => void;
	selectTrack: (trackId: string | null) => void;

	// Clips
	addClipForMedia: (trackId: string, mediaItem: MediaItem, durationSec?: number) => VideoClipInstance;
	updateClip: (trackId: string, clipId: string, updates: Partial<VideoClipInstance>) => void;
	splitClipAt: (trackId: string, clipId: string, splitAtSec: number) => void;
	duplicateClip: (trackId: string, clipId: string) => void;
	removeClip: (trackId: string, clipId: string) => void;
	moveClip: (trackId: string, fromIndex: number, toIndex: number) => void;

	// Selection
	selectClip: (clipId: string | null) => void;

	// Transitions
	setTransition: (clipId: string, transition: ClipTransition) => void;

	// Effects
	setEffects: (trackId: string, clipId: string, effects: EffectInstance[]) => void;
	setTrim: (trackId: string, clipId: string, trim: ClipTrim) => void;

	// Silent updates
	setClipDuration: (mediaItemId: string, duration: number) => void;
	setClipFps: (mediaItemId: string, fps: number) => void;
}

function updateTrackClips<T extends Track>(
	tracks: Track[],
	trackId: string,
	updater: (track: T) => T,
): Track[] {
	return tracks.map((t) => t.id === trackId ? updater(t as T) : t);
}

export function useEditorState(): UseEditorStateResult {
	const {
		state, setState, setStateSilent,
		undo, redo, canUndo, canRedo, resetHistory,
	}: UseHistoryResult<EditorState> = useHistory(INITIAL_EDITOR_STATE);

	// ── Media ──────────────────────────────────────────
	const addMediaItems = useCallback((items: MediaItem[]) => {
		setStateSilent((prev) => ({
			...prev,
			mediaItems: [...prev.mediaItems, ...items],
		}));
	}, [setStateSilent]);

	const removeMedia = useCallback((itemId: string) => {
		setState((prev) => {
			const tracks = prev.tracks.map((track) => {
				if (!isVideoTrack(track)) return track;
				return {
					...track,
					clips: track.clips.filter((c) => c.mediaItemId !== itemId),
				};
			});
			const { [itemId]: _dur, ...clipDurations } = prev.clipDurations;
			const { [itemId]: _fps, ...clipFps } = prev.clipFps;
			return { ...prev, tracks, mediaItems: prev.mediaItems.filter((m) => m.id !== itemId), clipDurations, clipFps };
		});
	}, [setState]);

	// ── Tracks ─────────────────────────────────────────
	const addTrack = useCallback((track: Track) => {
		setState((prev) => ({ ...prev, tracks: [...prev.tracks, track] }));
	}, [setState]);

	const removeTrackAction = useCallback((trackId: string) => {
		setState((prev) => ({
			...prev,
			tracks: prev.tracks.filter((t) => t.id !== trackId),
			selectedTrackId: prev.selectedTrackId === trackId ? null : prev.selectedTrackId,
		}));
	}, [setState]);

	const moveTrackAction = useCallback((fromIndex: number, toIndex: number) => {
		setState((prev) => {
			if (fromIndex === toIndex) return prev;
			const tracks = [...prev.tracks];
			const [moved] = tracks.splice(fromIndex, 1);
			tracks.splice(toIndex, 0, moved);
			return { ...prev, tracks };
		});
	}, [setState]);

	const selectTrack = useCallback((trackId: string | null) => {
		setStateSilent((prev) =>
			prev.selectedTrackId === trackId ? prev : { ...prev, selectedTrackId: trackId },
		);
	}, [setStateSilent]);

	// ── Clips ──────────────────────────────────────────
	const addClipForMedia = useCallback((trackId: string, mediaItem: MediaItem, durationSec?: number) => {
		const dur = durationSec ?? (mediaItem.type === "image" ? DEFAULT_IMAGE_DURATION : 10);
		const clip = createVideoClip(mediaItem.id, dur);
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: [...t.clips, clip],
			})),
			selectedClipId: clip.id,
		}));
		return clip;
	}, [setState]);

	const updateClip = useCallback((trackId: string, clipId: string, updates: Partial<VideoClipInstance>) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: t.clips.map((c) => c.id === clipId ? { ...c, ...updates } : c),
			})),
		}));
	}, [setState]);

	const splitClipAt = useCallback((trackId: string, clipId: string, splitAtSec: number) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => {
				const idx = t.clips.findIndex((c) => c.id === clipId);
				if (idx < 0) return t;
				const clip = t.clips[idx];
				const clamped = Math.max(clip.trim.inPoint + 0.001, Math.min(splitAtSec, clip.trim.outPoint - 0.001));
				const left: VideoClipInstance = { ...clip, id: nanoid(8), trim: { inPoint: clip.trim.inPoint, outPoint: clamped } };
				const right: VideoClipInstance = { ...clip, id: nanoid(8), trim: { inPoint: clamped, outPoint: clip.trim.outPoint } };
				const clips = [...t.clips];
				clips.splice(idx, 1, left, right);
				return { ...t, clips };
			}),
		}));
	}, [setState]);

	const duplicateClipAction = useCallback((trackId: string, clipId: string) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => {
				const idx = t.clips.findIndex((c) => c.id === clipId);
				if (idx < 0) return t;
				const copy: VideoClipInstance = {
					...t.clips[idx],
					id: nanoid(8),
					effects: t.clips[idx].effects.map((e) => ({ ...e, id: nanoid(8), params: { ...e.params } })),
				};
				const clips = [...t.clips];
				clips.splice(idx + 1, 0, copy);
				return { ...t, clips };
			}),
		}));
	}, [setState]);

	const removeClipAction = useCallback((trackId: string, clipId: string) => {
		setState((prev) => {
			const { [clipId]: _, ...clipTransitions } = prev.clipTransitions;
			return {
				...prev,
				tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
					...t,
					clips: t.clips.filter((c) => c.id !== clipId),
				})),
				clipTransitions,
				selectedClipId: prev.selectedClipId === clipId ? null : prev.selectedClipId,
			};
		});
	}, [setState]);

	const moveClipAction = useCallback((trackId: string, fromIndex: number, toIndex: number) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => {
				if (fromIndex === toIndex) return t;
				const clips = [...t.clips];
				const [moved] = clips.splice(fromIndex, 1);
				clips.splice(toIndex, 0, moved);
				return { ...t, clips };
			}),
		}));
	}, [setState]);

	const selectClip = useCallback((clipId: string | null) => {
		setStateSilent((prev) =>
			prev.selectedClipId === clipId ? prev : { ...prev, selectedClipId: clipId },
		);
	}, [setStateSilent]);

	// ── Transitions ────────────────────────────────────
	const setTransition = useCallback((clipId: string, transition: ClipTransition) => {
		setState((prev) => {
			const clipTransitions = { ...prev.clipTransitions };
			if (transition.type === "none") delete clipTransitions[clipId];
			else clipTransitions[clipId] = transition;
			return { ...prev, clipTransitions };
		});
	}, [setState]);

	// ── Effects / trim ─────────────────────────────────
	const setEffects = useCallback((trackId: string, clipId: string, effects: EffectInstance[]) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: t.clips.map((c) => c.id === clipId ? { ...c, effects } : c),
			})),
		}));
	}, [setState]);

	const setTrim = useCallback((trackId: string, clipId: string, trim: ClipTrim) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: t.clips.map((c) => c.id === clipId ? { ...c, trim } : c),
			})),
		}));
	}, [setState]);

	// ── Silent updates ─────────────────────────────────
	const setClipDuration = useCallback((mediaItemId: string, duration: number) => {
		setStateSilent((prev) => ({ ...prev, clipDurations: { ...prev.clipDurations, [mediaItemId]: duration } }));
	}, [setStateSilent]);

	const setClipFps = useCallback((mediaItemId: string, fps: number) => {
		setStateSilent((prev) => ({ ...prev, clipFps: { ...prev.clipFps, [mediaItemId]: fps } }));
	}, [setStateSilent]);

	return {
		state,
		undo, redo, canUndo, canRedo, resetHistory,
		addMediaItems, removeMedia,
		addTrack, removeTrack: removeTrackAction, moveTrack: moveTrackAction, selectTrack,
		addClipForMedia, updateClip, splitClipAt,
		duplicateClip: duplicateClipAction,
		removeClip: removeClipAction,
		moveClip: moveClipAction,
		selectClip,
		setTransition,
		setEffects, setTrim,
		setClipDuration, setClipFps,
	};
}
```

- [ ] **Step 3: Update project load/save in VideoStudioScreen to handle migration**

In `src/screens/VideoStudioScreen.tsx`, update `handleLoadProject`:

```ts
// Inside handleLoadProject callback, after parsing:
import { isLegacyState } from "../lib/editor/types";
import { migrateV1toV2 } from "../lib/video/timeline/migration";

// Replace:
//   editor.resetHistory(project.state);
// With:
const loadedState = isLegacyState(project.state)
	? migrateV1toV2(project.state)
	: project.state;
editor.resetHistory(loadedState);
```

- [ ] **Step 4: Verify existing tests still pass**

Run: `npx vitest run`
Expected: All existing tests pass (some may need import path fixes due to type changes)

- [ ] **Step 5: Commit**

```bash
git add src/lib/editor/types.ts src/hooks/useEditorState.ts src/lib/editor/clipOperations.ts src/screens/VideoStudioScreen.tsx
git commit -m "refactor(video): migrate EditorState to multi-track model with backwards compat"
```

---

## Task 10: Update Compositor and Clip Resolver for Effect Chains

**Files:**
- Modify: `src/lib/editor/compositor.ts`
- Modify: `src/lib/editor/clipResolver.ts`

- [ ] **Step 1: Update compositor to use buildCssFilter + applyPostOps**

In `src/lib/editor/compositor.ts`:

Replace the `effectsFilter` function and update `drawFrameSource` to use the new effect chain system:

```ts
// Replace the import at the top:
// OLD: import type { ClipEffects, TransitionType } from "../encoding/types";
// NEW:
import type { TransitionType } from "../encoding/types";
import type { EffectInstance } from "../video/effects/types";
import { buildCssFilter, buildCanvasOperations, applyPostOps } from "../video/effects/apply";

// Replace the effectsFilter function with:
function effectsFilter(effects: EffectInstance[]): string {
	return buildCssFilter(effects);
}

// Update drawFrameSource — after drawFit, apply post-ops:
function drawFrameSource(
	ctx: CanvasRenderingContext2D,
	frame: ResolvedFrame,
	sources: MediaSourceMap,
	cw: number,
	ch: number,
): boolean {
	const src = sources[frame.clip.mediaItemId];
	if (!src) return false;
	ctx.save();
	ctx.filter = effectsFilter(frame.clip.effects);
	drawFit(ctx, src.element, src.naturalWidth, src.naturalHeight, cw, ch);
	ctx.restore();
	const postOps = buildCanvasOperations(frame.clip.effects);
	if (postOps.length > 0) applyPostOps(ctx, postOps);
	return true;
}
```

- [ ] **Step 2: Update clipResolver to use EffectInstance[] for speed**

In `src/lib/editor/clipResolver.ts`, update the `clipDuration` helper:

```ts
// Add import at top:
import { getSpeedFromChain } from "../video/effects/apply";

// Replace clipDuration:
function clipDuration(clip: TimelineClip): number {
	const speed = getSpeedFromChain(clip.effects);
	return (clip.trim.outPoint - clip.trim.inPoint) / (speed || 1);
}
```

Also update the `TimelineClip` type to use `EffectInstance[]` — this means updating `src/lib/encoding/types.ts` to change the `effects` field on `TimelineClip`:

```ts
// In src/lib/encoding/types.ts, update TimelineClip:
export interface TimelineClip {
	id: string;
	clipInstanceId: string;
	mediaItemId: MediaItemId;
	trim: ClipTrim;
	effects: import("../video/effects/types").EffectInstance[];
	startOnTimeline: number;
	trackIndex?: number;
}
```

- [ ] **Step 3: Verify tests pass**

Run: `npx vitest run`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/lib/editor/compositor.ts src/lib/editor/clipResolver.ts src/lib/encoding/types.ts
git commit -m "refactor(video): update compositor and clip resolver for extensible effect chains"
```

---

## Task 11: Update Encoding Pipeline for Effect Chains

**Files:**
- Modify: `src/lib/encoding/segmentKey.ts`
- Modify: `src/lib/encoding/exportMux.ts`
- Modify: `src/lib/encoding/encodeQueue.ts`

- [ ] **Step 1: Update segmentKey.ts to use bridge**

```ts
// src/lib/encoding/segmentKey.ts — replace full contents:
import type { SegmentIdentity } from "./rustBridge";
import type { ClipTrim } from "./types";
import type { EffectInstance } from "../video/effects/types";
import { effectChainToSegmentEffects } from "../video/effects/bridge";

export interface EncodeParamsV2 {
	mediaItemId: string;
	sourcePath: string;
	trim: ClipTrim;
	effects: EffectInstance[];
}

export async function computeSegmentKey(params: EncodeParamsV2): Promise<string> {
	const seg = effectChainToSegmentEffects(params.effects);
	const stable = JSON.stringify({
		fx: {
			brightness: Math.round(seg.brightness * 1000),
			contrast: Math.round(seg.contrast * 1000),
			saturation: Math.round(seg.saturation * 1000),
			speed: Math.round(seg.speed * 1000),
		},
		in: Math.round(params.trim.inPoint * 1000),
		out: Math.round(params.trim.outPoint * 1000),
		src: params.sourcePath,
	});
	const bytes = new TextEncoder().encode(stable);
	const hash = await crypto.subtle.digest("SHA-256", bytes);
	return Array.from(new Uint8Array(hash))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export function toSegmentIdentity(params: EncodeParamsV2): SegmentIdentity {
	const seg = effectChainToSegmentEffects(params.effects);
	return {
		source_path: params.sourcePath,
		in_point_ms: Math.round(params.trim.inPoint * 1000),
		out_point_ms: Math.round(params.trim.outPoint * 1000),
		effects: seg,
	};
}
```

- [ ] **Step 2: Update EncodeParams type in encoding/types.ts**

In `src/lib/encoding/types.ts`, update `EncodeParams`:

```ts
// Replace EncodeParams:
export interface EncodeParams {
	mediaItemId: MediaItemId;
	sourcePath: string;
	trim: ClipTrim;
	effects: import("../video/effects/types").EffectInstance[];
}
```

- [ ] **Step 3: Update encodeQueue.ts and exportMux.ts imports**

The `EncodeQueue.enqueue` already uses `toSegmentIdentity(params)` — since `EncodeParams.effects` is now `EffectInstance[]` and `toSegmentIdentity` now handles the conversion via bridge, no logic changes are needed in `encodeQueue.ts`. Similarly, `exportMux.ts` calls `toSegmentIdentity` which handles conversion.

Verify that all imports resolve correctly.

- [ ] **Step 4: Run existing segmentKey tests**

Run: `npx vitest run src/lib/encoding/segmentKey.test.ts`
Expected: Tests may need updates since `EncodeParams.effects` type changed. Update the test fixtures to use `EffectInstance[]`:

```ts
// If segmentKey.test.ts uses legacy { brightness, contrast, saturation, speed }, update to:
const params: EncodeParamsV2 = {
	mediaItemId: "test",
	sourcePath: "/tmp/test.mp4",
	trim: { inPoint: 0, outPoint: 10 },
	effects: [
		{ id: "1", type: "brightness", params: { amount: 1.2 }, enabled: true },
	],
};
```

- [ ] **Step 5: Run all tests**

Run: `npx vitest run`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/encoding/segmentKey.ts src/lib/encoding/types.ts src/lib/encoding/segmentKey.test.ts
git commit -m "refactor(video): update encoding pipeline to accept effect chains via bridge"
```

---

## Task 12: Update VideoStudioScreen for Multi-Track + Effects UI

**Files:**
- Modify: `src/screens/VideoStudioScreen.tsx`
- Create: `src/components/inspector/EffectChainPanel.tsx`
- Create: `src/components/inspector/FilterBrowser.tsx`
- Modify: `src/components/timeline/TimelinePanel.tsx`

This task wires the UI together. Due to the size of the UI changes, this task focuses on the critical path: making the existing editor work with the new data model. Full multi-track UI polish (track headers, add-track buttons, drag between tracks) is a follow-up within Phase 1.

- [ ] **Step 1: Create EffectChainPanel**

```tsx
// src/components/inspector/EffectChainPanel.tsx
import { ALL_EFFECT_TYPES, EFFECT_PARAM_DEFS, createEffectInstance, type EffectType, type EffectInstance } from "../../lib/video/effects/types";
import { InspectorSlider } from "../InspectorSlider";

interface EffectChainPanelProps {
	effects: EffectInstance[];
	onChange: (effects: EffectInstance[]) => void;
}

export function EffectChainPanel({ effects, onChange }: EffectChainPanelProps) {
	const addEffect = (type: EffectType) => {
		onChange([...effects, createEffectInstance(type)]);
	};

	const removeEffect = (id: string) => {
		onChange(effects.filter((e) => e.id !== id));
	};

	const toggleEffect = (id: string) => {
		onChange(effects.map((e) => e.id === id ? { ...e, enabled: !e.enabled } : e));
	};

	const updateParam = (id: string, key: string, value: number) => {
		onChange(effects.map((e) =>
			e.id === id ? { ...e, params: { ...e.params, [key]: value } } : e,
		));
	};

	const unusedTypes = ALL_EFFECT_TYPES.filter(
		(t) => t !== "speed" && !effects.some((e) => e.type === t),
	);

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Effects</p>

			{effects.length === 0 && (
				<p className="text-[11px] text-text-muted mb-2">No effects applied</p>
			)}

			<div className="space-y-3">
				{effects.map((fx) => {
					const defs = EFFECT_PARAM_DEFS[fx.type];
					return (
						<div key={fx.id} className={`rounded-md border p-2 ${fx.enabled ? "border-border" : "border-border/30 opacity-50"}`}>
							<div className="flex items-center justify-between mb-1.5">
								<button
									type="button"
									onClick={() => toggleEffect(fx.id)}
									className="text-[10px] font-semibold text-text-primary capitalize"
								>
									{fx.type.replace(/_/g, " ")}
								</button>
								<button
									type="button"
									onClick={() => removeEffect(fx.id)}
									className="text-[10px] text-text-muted hover:text-red-400 transition-colors"
								>
									&#x2715;
								</button>
							</div>
							{defs.map((def) => (
								<InspectorSlider
									key={def.key}
									label={def.label}
									value={fx.params[def.key] ?? def.defaultValue}
									min={def.min}
									max={def.max}
									step={def.step}
									defaultValue={def.defaultValue}
									formatValue={def.unit ? (v) => `${v.toFixed(2)}${def.unit}` : undefined}
									onChange={(v) => updateParam(fx.id, def.key, v)}
								/>
							))}
						</div>
					);
				})}
			</div>

			{unusedTypes.length > 0 && (
				<div className="mt-3">
					<select
						className="w-full text-[11px] bg-panel border border-border/50 rounded px-2 py-1 text-text-muted focus:border-accent focus:outline-none"
						value=""
						onChange={(e) => {
							if (e.target.value) addEffect(e.target.value as EffectType);
						}}
					>
						<option value="">+ Add effect...</option>
						{unusedTypes.map((type) => (
							<option key={type} value={type}>
								{type.replace(/_/g, " ")}
							</option>
						))}
					</select>
				</div>
			)}

			{effects.length > 0 && (
				<button
					type="button"
					onClick={() => onChange([])}
					className="mt-3 w-full text-[11px] text-accent hover:text-accent-soft py-1 rounded transition-colors"
				>
					Clear All Effects
				</button>
			)}
		</div>
	);
}
```

- [ ] **Step 2: Create FilterBrowser**

```tsx
// src/components/inspector/FilterBrowser.tsx
import { FILTER_PRESETS, type FilterPreset, type FilterCategory } from "../../lib/video/effects/filters";
import type { EffectInstance } from "../../lib/video/effects/types";
import { useState } from "react";

interface FilterBrowserProps {
	onApply: (effects: EffectInstance[]) => void;
}

const CATEGORIES: { id: FilterCategory | "all"; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "cinematic", label: "Cinematic" },
	{ id: "vintage", label: "Vintage" },
	{ id: "bw", label: "B&W" },
	{ id: "warm", label: "Warm" },
	{ id: "cool", label: "Cool" },
	{ id: "social", label: "Social" },
	{ id: "dramatic", label: "Dramatic" },
	{ id: "film", label: "Film" },
];

export function FilterBrowser({ onApply }: FilterBrowserProps) {
	const [category, setCategory] = useState<FilterCategory | "all">("all");

	const filtered = category === "all"
		? FILTER_PRESETS
		: FILTER_PRESETS.filter((p) => p.category === category);

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-2">Filters</p>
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
						onClick={() => onApply(preset.effects.map((e) => ({ ...e, params: { ...e.params } })))}
						className="text-left px-2 py-1.5 rounded border border-border/50 hover:border-accent/50 hover:bg-accent/5 transition-colors"
					>
						<p className="text-[10px] font-medium text-text-primary">{preset.name}</p>
						<p className="text-[9px] text-text-muted capitalize">{preset.category}</p>
					</button>
				))}
			</div>
		</div>
	);
}
```

- [ ] **Step 3: Update TimelinePanel for multi-track rendering**

In `src/components/timeline/TimelinePanel.tsx`, the key change is rendering one track lane per video track instead of a single flat lane. This is the minimal multi-track rendering — add a track header column and loop over `tracks`:

Update the props to accept `Track[]` instead of `TimelineClipInstance[]`, and render one row per video track. The full implementation depends on wiring the updated `useEditorState` — see the screen integration step below.

- [ ] **Step 4: Wire everything in VideoStudioScreen**

Update `src/screens/VideoStudioScreen.tsx` to:
1. Use the new `editor.addTrack`, `editor.selectTrack` methods
2. Auto-create a "Video 1" track if `state.tracks` is empty when importing media
3. Replace `<EffectsPanel>` with `<EffectChainPanel>` + `<FilterBrowser>`
4. Pass `trackId` to clip operations
5. Update `handleImport`, `handleAddToTimeline`, `handleEffectsChange`, `handleTrimChange` to include `trackId`

This is a large file with many handler updates. The pattern for each handler:
- Find the selected track (use `state.selectedTrackId` or find the track containing the selected clip)
- Pass `trackId` as the first arg to `editor.setEffects(trackId, clipId, effects)` etc.

- [ ] **Step 5: Smoke test in browser**

Run: `npm run dev`
1. Import a video clip — should auto-create "Video 1" track
2. Clip appears on timeline
3. Select clip → EffectChainPanel shows in inspector → add brightness effect → preview updates
4. Apply a filter preset → effects populate → preview updates
5. Play/pause works
6. Export still produces correct MP4
7. Save/load project preserves multi-track state

- [ ] **Step 6: Commit**

```bash
git add src/components/inspector/EffectChainPanel.tsx src/components/inspector/FilterBrowser.tsx src/components/timeline/TimelinePanel.tsx src/screens/VideoStudioScreen.tsx
git commit -m "feat(video): wire multi-track timeline and effect chain UI into Video Studio"
```

---

## Task 13: Final Integration Test Pass

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass

- [ ] **Step 2: Fix any broken tests**

Update test fixtures that reference old `ClipEffects` type to use `EffectInstance[]`. Common pattern:

```ts
// OLD: effects: { brightness: 1, contrast: 1, saturation: 1, speed: 1 }
// NEW: effects: []
```

- [ ] **Step 3: Run type check**

Run: `npx tsc --noEmit`
Expected: No new type errors (pre-existing TS6133 unused vars are OK)

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "test(video): fix test fixtures for multi-track + effect chain migration"
```
