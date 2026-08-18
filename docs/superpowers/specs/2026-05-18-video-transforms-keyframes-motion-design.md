# Build Prompt: Video Studio — Transforms, Keyframes & Motion Presets

**Owner:** Atlas Studio
**Audience:** Agentic implementer with no codebase context
**Prerequisite:** Phase 1 multi-track + effects overhaul is complete on branch `feat/video-multitrack-effects`

---

## 1. Product Overview

You are adding three interconnected features to the Atlas Studio Video Studio:

1. **Transform controls** — every visual clip (video, text, overlay) gets position, scale, rotation, opacity, and anchor point properties. These are editable via sliders in the inspector panel AND via on-canvas drag handles with snapping guides.
2. **Keyframe animation engine** — any numeric property (transform, effect param, volume, speed) can be animated over time with per-keyframe easing. The engine is a set of pure functions that interpolate between keyframes.
3. **Motion presets** — 20+ one-click animations (Zoom In, Ken Burns, Shake, etc.) that generate editable keyframe tracks. Users pick a preset, it creates keyframes, they can customize after.

All three features must be controllable by the future AI Director (Phase 4) through typed command interfaces.

**Key constraint:** Motion presets generate the same `KeyframeTrack[]` data that manual keyframing produces. There is one engine, not two systems.

---

## 2. Tech Stack (existing)

- **Runtime:** Electron + Vite + React 19
- **Language:** TypeScript (strict)
- **State:** React hooks (`useEditorState`) with immutable update patterns
- **IDs:** `nanoid(8)` for all entity IDs
- **Rendering:** Canvas 2D API (`compositor.ts`) with CSS filters + post-processing
- **Easings:** 30+ easing functions in `src/lib/editor/easings.ts` with FFmpeg expressions
- **Testing:** Vitest
- **Styling:** Tailwind CSS utility classes, component convention matches `EffectChainPanel.tsx` and `FilterBrowser.tsx`

---

## 3. File Structure

### New files

```
src/lib/video/
├── keyframes/
│   ├── types.ts              ← ClipTransform, Keyframe, KeyframeTrack, MotionPreset interfaces
│   ├── interpolate.ts        ← resolveValue, resolveTransform, resolveEffectParams (pure functions)
│   ├── operations.ts         ← addKeyframe, removeKeyframe, updateKeyframe, addTrack, removeTrack, copyTracks
│   ├── presets.ts            ← 20+ MotionPreset definitions organized by category
│   ├── types.test.ts         ← Factory function and default value tests
│   ├── interpolate.test.ts   ← Interpolation, edge cases, easing integration tests
│   ├── operations.test.ts    ← CRUD operation tests
│   └── presets.test.ts       ← Preset generation and structure tests

src/components/inspector/
├── TransformPanel.tsx        ← Position, scale, rotation, opacity, anchor controls
├── KeyframeDiamond.tsx       ← Small diamond toggle button for keyframing any property
├── MotionPresetBrowser.tsx   ← Grid of motion presets with category tabs
└── EasingPicker.tsx          ← Easing curve selector with visual preview

src/components/canvas/
├── CanvasOverlay.tsx         ← Drag handles, bounding box, rotation handle overlaid on preview
├── SnapGuides.tsx            ← Alignment guide lines (center, thirds, edges)
└── canvasHitTest.ts          ← Hit testing for drag handle interaction
```

### Modified files

```
src/lib/video/timeline/types.ts           ← Add ClipTransform + keyframeTracks to clip types
src/lib/video/timeline/editorStateV2.ts   ← No changes (tracks already hold clips)
src/lib/editor/compositor.ts              ← Transform-aware rendering in drawFrameSource
src/lib/editor/easings.ts                 ← Export applyEasing as a standalone function (extract from compositor)
src/hooks/useEditorState.ts               ← Add transform/keyframe/preset mutation methods
src/hooks/useTimelinePlayback.ts          ← Resolve animated values per frame
src/screens/VideoStudioScreen.tsx         ← Wire new panels, canvas overlay, keyframe state
src/components/timeline/TimelineClipBlock.tsx ← Render keyframe diamond markers
src/components/inspector/EffectChainPanel.tsx ← Add KeyframeDiamond next to each param slider
```

---

## 4. Data Model

### 4.1 ClipTransform

Added to `src/lib/video/keyframes/types.ts`:

```ts
export interface ClipTransform {
	x: number;          // horizontal offset in pixels from center (0 = centered)
	y: number;          // vertical offset in pixels from center (0 = centered)
	scale: number;      // 1.0 = 100%, 0.5 = 50%, 2.0 = 200%
	rotation: number;   // degrees, 0–360
	opacity: number;    // 0–1
	anchorX: number;    // 0–1, pivot X (0.5 = center)
	anchorY: number;    // 0–1, pivot Y (0.5 = center)
}

export const DEFAULT_TRANSFORM: ClipTransform = {
	x: 0,
	y: 0,
	scale: 1,
	rotation: 0,
	opacity: 1,
	anchorX: 0.5,
	anchorY: 0.5,
};
```

### 4.2 Keyframe and KeyframeTrack

```ts
import type { EasingType } from "../../editor/easings";

export interface Keyframe {
	timeMs: number;        // relative to clip start (0 = clip beginning)
	value: number;
	easing: EasingType;    // easing to NEXT keyframe (last keyframe's easing is ignored)
}

export interface KeyframeTrack {
	id: string;            // nanoid(8)
	property: string;      // path: "transform.x", "effects.blur.radius", "volume", "speed"
	keyframes: Keyframe[]; // sorted by timeMs ascending, minimum 2 for animation
}
```

**Property path convention:**

| Path pattern | Example | Target |
|---|---|---|
| `transform.<field>` | `transform.x`, `transform.scale`, `transform.opacity` | ClipTransform fields |
| `effects.<effectType>.<paramKey>` | `effects.blur.radius`, `effects.vignette.amount` | EffectInstance params (matched by type, not ID) |
| `volume` | `volume` | AudioClipInstance.volume |
| `speed` | `speed` | Speed effect amount in the clip's effect chain |

### 4.3 MotionPreset

```ts
export type MotionPresetCategory = "zoom" | "pan" | "rotate" | "dynamic" | "cinematic" | "stylize";

export interface MotionPreset {
	id: string;
	name: string;
	category: MotionPresetCategory;
	description: string;
	generate: (durationMs: number) => KeyframeTrack[];
}
```

### 4.4 Clip type modifications

In `src/lib/video/timeline/types.ts`, add to each visual clip type:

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
	transform: ClipTransform;          // NEW
	keyframeTracks: KeyframeTrack[];    // NEW
}

export interface TextClipInstance {
	id: string;
	text: string;
	startMs: number;
	durationMs: number;
	transform: ClipTransform;          // NEW
	keyframeTracks: KeyframeTrack[];    // NEW
}

export interface OverlayClipInstance {
	id: string;
	mediaItemId: string;
	startMs: number;
	durationMs: number;
	transform: ClipTransform;          // NEW
	keyframeTracks: KeyframeTrack[];    // NEW
}

export interface AudioClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	volume: number;
	fadeInMs: number;
	fadeOutMs: number;
	startMs: number;
	keyframeTracks: KeyframeTrack[];    // NEW (volume/speed only, no transform)
}
```

Update `createVideoClip` factory:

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

---

## 5. Keyframe Interpolation Engine

All functions in `src/lib/video/keyframes/interpolate.ts`. All pure, no side effects.

### 5.1 Core: `resolveValue`

```ts
export function resolveValue(
	tracks: KeyframeTrack[],
	property: string,
	timeMs: number,
	defaultValue: number,
): number
```

1. Find the `KeyframeTrack` where `track.property === property`. If none, return `defaultValue`.
2. If `keyframes.length === 0`, return `defaultValue`.
3. If `timeMs <= keyframes[0].timeMs`, return `keyframes[0].value`.
4. If `timeMs >= keyframes[last].timeMs`, return `keyframes[last].value`.
5. Otherwise, find the two surrounding keyframes `a` and `b` where `a.timeMs <= timeMs < b.timeMs`.
6. Compute `t = (timeMs - a.timeMs) / (b.timeMs - a.timeMs)` (linear 0–1 progress).
7. Apply `a.easing` to `t` using the shared `applyEasing(t, easing)` function.
8. Return `a.value + (b.value - a.value) * easedT` (linear interpolation on eased t).

### 5.2 `resolveTransform`

```ts
export function resolveTransform(
	tracks: KeyframeTrack[],
	timeMs: number,
	base: ClipTransform,
): ClipTransform
```

Calls `resolveValue` for each of the 7 transform fields:

```ts
return {
	x: resolveValue(tracks, "transform.x", timeMs, base.x),
	y: resolveValue(tracks, "transform.y", timeMs, base.y),
	scale: resolveValue(tracks, "transform.scale", timeMs, base.scale),
	rotation: resolveValue(tracks, "transform.rotation", timeMs, base.rotation),
	opacity: resolveValue(tracks, "transform.opacity", timeMs, base.opacity),
	anchorX: resolveValue(tracks, "transform.anchorX", timeMs, base.anchorX),
	anchorY: resolveValue(tracks, "transform.anchorY", timeMs, base.anchorY),
};
```

### 5.3 `resolveEffectParams`

```ts
export function resolveEffectParams(
	tracks: KeyframeTrack[],
	timeMs: number,
	effects: EffectInstance[],
): EffectInstance[]
```

For each `EffectInstance` in the array, check if any keyframe track targets its params (pattern: `effects.<effectType>.<paramKey>`). If so, resolve the animated value at `timeMs` and return a new `EffectInstance` with the animated param value. Original array is not mutated.

### 5.4 Shared easing extraction

Extract the `applyEasing(t: number, easing?: EasingType): number` function from `src/lib/editor/compositor.ts` into `src/lib/editor/easings.ts` as an exported function. Update `compositor.ts` to import it from there.

---

## 6. Keyframe CRUD Operations

All functions in `src/lib/video/keyframes/operations.ts`. Pure, immutable — return new arrays.

```ts
export function addKeyframe(track: KeyframeTrack, kf: Keyframe): KeyframeTrack
```
Insert the keyframe sorted by `timeMs`. If a keyframe already exists at that exact `timeMs`, replace it (update value and easing).

```ts
export function removeKeyframe(track: KeyframeTrack, timeMs: number): KeyframeTrack
```
Remove the keyframe at `timeMs` (within 1ms tolerance for floating point). If the track has 0 keyframes after removal, the consumer should remove the entire track.

```ts
export function updateKeyframe(
	track: KeyframeTrack,
	timeMs: number,
	updates: Partial<Pick<Keyframe, "value" | "easing">>,
): KeyframeTrack
```
Update the value and/or easing of the keyframe at `timeMs`.

```ts
export function addKeyframeTrack(
	tracks: KeyframeTrack[],
	property: string,
): KeyframeTrack[]
```
Create a new `KeyframeTrack` with `id: nanoid(8)`, the given property, and an empty `keyframes` array. Append to the tracks list. If a track for that property already exists, return unchanged.

```ts
export function removeKeyframeTrack(
	tracks: KeyframeTrack[],
	property: string,
): KeyframeTrack[]
```
Remove the track matching `property`.

```ts
export function copyKeyframeTracks(
	sourceTracks: KeyframeTrack[],
	targetDurationMs: number,
	sourceDurationMs: number,
): KeyframeTrack[]
```
Deep-clone the tracks, scaling all keyframe `timeMs` values proportionally if durations differ: `newTimeMs = kf.timeMs * (targetDurationMs / sourceDurationMs)`. Each cloned track gets a new `id: nanoid(8)`. Used for copy/paste keyframes between clips.

---

## 7. Motion Presets

All presets in `src/lib/video/keyframes/presets.ts`. Each preset's `generate(durationMs)` returns `KeyframeTrack[]`.

### 7.1 Full Preset List (22 presets)

**Zoom (4):**

| id | name | Keyframes generated |
|---|---|---|
| `zoom-in` | Zoom In | `transform.scale`: 1.0 → 1.3, easing `quadratic_in_out` |
| `zoom-out` | Zoom Out | `transform.scale`: 1.3 → 1.0, easing `quadratic_in_out` |
| `zoom-in-out` | Zoom In-Out | `transform.scale`: 1.0 → 1.3 at 50% → 1.0, easing `sinusoidal_in_out` |
| `zoom-out-in` | Zoom Out-In | `transform.scale`: 1.3 → 1.0 at 50% → 1.3, easing `sinusoidal_in_out` |

**Pan (5):**

| id | name | Keyframes generated |
|---|---|---|
| `pan-left` | Pan Left | `transform.x`: 50 → -50, easing `linear` |
| `pan-right` | Pan Right | `transform.x`: -50 → 50, easing `linear` |
| `pan-up` | Pan Up | `transform.y`: 30 → -30, easing `linear` |
| `pan-down` | Pan Down | `transform.y`: -30 → 30, easing `linear` |
| `pan-diagonal` | Pan Diagonal | `transform.x`: -40 → 40 + `transform.y`: -25 → 25, easing `linear` |

**Rotate (4):**

| id | name | Keyframes generated |
|---|---|---|
| `rotate-cw-slow` | Slow Rotate CW | `transform.rotation`: 0 → 15, easing `linear` |
| `rotate-ccw-slow` | Slow Rotate CCW | `transform.rotation`: 0 → -15, easing `linear` |
| `spin` | Spin (360°) | `transform.rotation`: 0 → 360, easing `cubic_in_out` |
| `tilt` | Tilt | `transform.rotation`: -5 → 5, easing `sinusoidal_in_out` |

**Dynamic (4):**

| id | name | Keyframes generated |
|---|---|---|
| `shake` | Shake | `transform.x`: 8–10 keyframes oscillating ±15px at intervals of durationMs/10, + `transform.y`: matching ±10px pattern, easing `linear` |
| `bounce` | Bounce | `transform.y`: 0 → -20 at 25% → 0 at 50% → -10 at 75% → 0, easing `bounce_out` |
| `pulse` | Pulse | `transform.scale`: 1.0 → 1.15 at 25% → 1.0 at 50% → 1.1 at 75% → 1.0, easing `sinusoidal_in_out` |
| `jitter` | Jitter | `transform.x`: 12 rapid keyframes ±5px, `transform.y`: 12 rapid keyframes ±3px, easing `linear` |

**Cinematic (3):**

| id | name | Keyframes generated |
|---|---|---|
| `ken-burns` | Ken Burns | `transform.scale`: 1.0 → 1.2 + `transform.x`: -20 → 20, easing `linear` |
| `dolly-zoom` | Dolly Zoom | `transform.scale`: 1.3 → 0.9 + `transform.y`: -15 → 15, easing `cubic_in_out` |
| `drift` | Drift | `transform.x`: gentle sine-like path with 4 keyframes ±25px, `transform.y`: offset sine-like ±15px, easing `sinusoidal_in_out` |

**Stylize (2):**

| id | name | Keyframes generated |
|---|---|---|
| `fade-in` | Fade In | `transform.opacity`: 0 → 1 over first 30% of duration, easing `quadratic_out` |
| `fade-out` | Fade Out | `transform.opacity`: 1 → 0 over last 30% of duration, easing `quadratic_in` |

### 7.2 Applying a preset

```ts
export function applyMotionPreset(
	existingTracks: KeyframeTrack[],
	preset: MotionPreset,
	durationMs: number,
): KeyframeTrack[]
```

1. Call `preset.generate(durationMs)` to get new tracks.
2. For each new track, check if `existingTracks` already has a track for that property.
   - If yes, replace it (the new track overwrites the old one for that property).
   - If no, append it.
3. Return the merged tracks array.

This means applying "Zoom In" replaces any existing `transform.scale` keyframes but preserves `transform.x` keyframes from a previously applied pan.

### 7.3 Preset metadata for the browser

```ts
export const ALL_MOTION_PRESETS: MotionPreset[] = [ /* all 22 */ ];

export const MOTION_PRESET_CATEGORIES: { id: MotionPresetCategory; label: string }[] = [
	{ id: "zoom", label: "Zoom" },
	{ id: "pan", label: "Pan" },
	{ id: "rotate", label: "Rotate" },
	{ id: "dynamic", label: "Dynamic" },
	{ id: "cinematic", label: "Cinematic" },
	{ id: "stylize", label: "Stylize" },
];
```

---

## 8. Compositor Integration

### 8.1 Transform-aware rendering

Modify `drawFrameSource` in `src/lib/editor/compositor.ts` to accept transform and keyframe data:

```ts
function drawFrameSource(
	ctx: CanvasRenderingContext2D,
	frame: ResolvedFrame,
	sources: MediaSourceMap,
	cw: number,
	ch: number,
	localTimeMs?: number,
): boolean
```

When `localTimeMs` is provided AND the clip has `keyframeTracks`/`transform`:

1. Resolve animated transform: `resolveTransform(clip.keyframeTracks, localTimeMs, clip.transform)`
2. Resolve animated effects: `resolveEffectParams(clip.keyframeTracks, localTimeMs, clip.effects)`
3. Apply canvas matrix:

```ts
ctx.save();
ctx.globalAlpha = transform.opacity;
const cx = cw * transform.anchorX;
const cy = ch * transform.anchorY;
ctx.translate(cx + transform.x, cy + transform.y);
ctx.rotate(transform.rotation * Math.PI / 180);
ctx.scale(transform.scale, transform.scale);
ctx.translate(-cx, -cy);
ctx.filter = buildCssFilter(animatedEffects);
drawFit(ctx, src.element, src.naturalWidth, src.naturalHeight, cw, ch);
ctx.restore();
const postOps = buildCanvasOperations(animatedEffects);
if (postOps.length > 0) applyPostOps(ctx, postOps);
```

4. When `localTimeMs` is not provided (backwards compat), use the static `clip.transform` with no keyframe resolution, or fall back to the existing behavior if `clip.transform` is undefined.

### 8.2 Playback integration

`useTimelinePlayback.ts` must pass the current local time (relative to clip start) into the compositor so keyframe resolution occurs per-frame.

---

## 9. On-Canvas Drag Handles

### 9.1 CanvasOverlay component

`src/components/canvas/CanvasOverlay.tsx` — an absolutely positioned transparent div overlaid on the preview canvas. It renders:

1. **Bounding box** — dashed rectangle showing the selected clip's transformed bounds.
2. **Corner handles** — 4 small squares at corners for scaling. Drag any corner to scale proportionally (hold Shift for free aspect ratio).
3. **Rotation handle** — a circle connected by a line extending 30px above the top-center of the bounding box. Drag to rotate.
4. **Center drag** — clicking and dragging inside the bounding box moves the clip (updates `transform.x` and `transform.y`).

**Props:**

```ts
interface CanvasOverlayProps {
	canvasWidth: number;
	canvasHeight: number;
	selectedClipTransform: ClipTransform | null;
	onTransformChange: (updates: Partial<ClipTransform>) => void;
	snapEnabled: boolean;
}
```

**Coordinate mapping:** The overlay div matches the canvas pixel dimensions. Mouse coordinates on the overlay map 1:1 to canvas pixels. Transform `x` and `y` are offsets from center, so center = `(canvasWidth/2, canvasHeight/2)`.

### 9.2 Hit testing

`src/components/canvas/canvasHitTest.ts` — pure functions:

```ts
export type HandleType = "move" | "scale-tl" | "scale-tr" | "scale-bl" | "scale-br" | "rotate";

export function hitTestHandles(
	mouseX: number,
	mouseY: number,
	transform: ClipTransform,
	canvasWidth: number,
	canvasHeight: number,
	handleSize: number,
): HandleType | null
```

Returns which handle (if any) the mouse is over, or `null` if outside all handles.

### 9.3 Snap Guides

`src/components/canvas/SnapGuides.tsx` — renders thin blue alignment lines on the overlay:

**Snap targets (relative to canvas):**
- Center X (50%)
- Center Y (50%)
- Horizontal thirds (33.3%, 66.7%)
- Vertical thirds (33.3%, 66.7%)
- Canvas edges (0%, 100%)

**Snap behavior:**
- When the clip's center is within 8px of a snap target, snap to it and show the guide line.
- Multiple guides can show simultaneously (e.g., centered both horizontally and vertically).
- Guides render as 1px semi-transparent blue lines spanning the full canvas width/height.

**Snap function (pure):**

```ts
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
	threshold: number,
): SnapResult
```

---

## 10. Inspector UI Components

### 10.1 TransformPanel

`src/components/inspector/TransformPanel.tsx`

**Props:**

```ts
interface TransformPanelProps {
	transform: ClipTransform;
	keyframeTracks: KeyframeTrack[];
	currentTimeMs: number;
	clipDurationMs: number;
	onChange: (transform: ClipTransform) => void;
	onKeyframeToggle: (property: string, value: number) => void;
	onKeyframeRemove: (property: string, timeMs: number) => void;
}
```

**Layout:**
- Section header: "Transform"
- For each property (X, Y, Scale, Rotation, Opacity):
  - `InspectorSlider` for the value (showing resolved keyframed value at `currentTimeMs`)
  - `KeyframeDiamond` toggle button to the right of the slider
- Anchor point: 3×3 grid of 9 clickable dots. Clicking sets `anchorX` and `anchorY` to the corresponding 0/0.5/1 combination.
- "Reset Transform" button — resets to `DEFAULT_TRANSFORM` and clears all `transform.*` keyframe tracks.

**Slider ranges:**

| Property | Min | Max | Step | Default | Unit |
|---|---|---|---|---|---|
| X | -1920 | 1920 | 1 | 0 | px |
| Y | -1080 | 1080 | 1 | 0 | px |
| Scale | 0.1 | 5.0 | 0.01 | 1.0 | × |
| Rotation | -360 | 360 | 0.1 | 0 | ° |
| Opacity | 0 | 1 | 0.01 | 1.0 | |

### 10.2 KeyframeDiamond

`src/components/inspector/KeyframeDiamond.tsx`

**Props:**

```ts
interface KeyframeDiamondProps {
	hasKeyframeAtCurrentTime: boolean;
	hasAnyKeyframes: boolean;
	onToggle: () => void;
}
```

**Rendering:**
- A small (12×12px) diamond shape (rotated square).
- **Filled blue** if `hasKeyframeAtCurrentTime` — a keyframe exists at the current playhead time.
- **Hollow blue outline** if `hasAnyKeyframes` but not at current time — the property is animated but not at this exact moment.
- **Gray outline** if no keyframes — the property is static.
- Click behavior: if filled → remove keyframe at current time. If hollow/gray → add keyframe at current time with current resolved value.

### 10.3 MotionPresetBrowser

`src/components/inspector/MotionPresetBrowser.tsx`

Same layout pattern as `FilterBrowser.tsx`:
- Category tabs at top (All, Zoom, Pan, Rotate, Dynamic, Cinematic, Stylize)
- 2-column grid of preset buttons
- Each button shows preset name and short description
- **Hover preview:** On hover, show a small CSS animation on the button itself — a 16×16px square that demonstrates the motion (e.g., for "Zoom In" it scales up, for "Pan Left" it moves left). Use CSS `@keyframes` inline animations, 1.5 second loop. This is purely cosmetic — it approximates the effect so users understand what the preset does.
- Click → calls `onApply(presetId)`

**Props:**

```ts
interface MotionPresetBrowserProps {
	onApply: (presetId: string) => void;
}
```

### 10.4 EasingPicker

`src/components/inspector/EasingPicker.tsx`

A dropdown/popover that lets the user pick an easing function for a selected keyframe.

**Props:**

```ts
interface EasingPickerProps {
	value: EasingType;
	onChange: (easing: EasingType) => void;
}
```

**Layout:**
- Trigger button shows the current easing label (e.g., "Cubic In-Out") and a tiny 24×24 curve preview.
- Popover opens with all easings grouped by category (Smooth, Sharp, Playful — from `EASING_CATALOG`).
- Each option shows:
  - Easing label (e.g., "Quad In")
  - A small 32×24px SVG canvas showing the easing curve shape. The curve is drawn by sampling the easing function at 20 points and drawing a path. Use the `applyEasing` function to compute the curve points.
- Clicking an option selects it and closes the popover.

### 10.5 Copy/Paste Keyframes

Add to the existing inspector context (not a standalone panel):

- When a clip with keyframe tracks is selected, show a "Copy Keyframes" button in the Transform Panel.
- When another clip is selected and keyframes are on the clipboard, show a "Paste Keyframes" button.
- Clipboard is React state in `VideoStudioScreen` — not system clipboard.
- On paste, use `copyKeyframeTracks(source, targetDuration, sourceDuration)` to scale the keyframe times proportionally.

---

## 11. Timeline Keyframe Markers

### 11.1 Diamond markers on clip blocks

In `src/components/timeline/TimelineClipBlock.tsx`, render small diamond markers along the bottom edge of each clip block:

- Flatten all `keyframeTracks` into a deduplicated list of `timeMs` values.
- For each unique time, render a 6×6px diamond at the corresponding horizontal position on the clip.
- Color-code by property group:
  - **Blue** — `transform.*` properties
  - **Green** — `effects.*` properties
  - **Orange** — `volume` or `speed`
- If multiple keyframes exist at the same time across different properties, render a single white diamond (indicating multi-property keyframe).
- Diamonds are non-interactive on the timeline (they're visual indicators only; editing is done in the inspector).

---

## 12. useEditorState Additions

Add these methods to `useEditorState` (following the existing pattern of trackId-first parameters):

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

// Copy/paste
copyKeyframeTracks: (trackId: string, clipId: string) => void;
pasteKeyframeTracks: (trackId: string, clipId: string, targetDurationMs: number) => void;
```

All mutations follow the existing immutable update pattern using `updateTrackClips`.

---

## 13. AI Director Command Interface

These types go in `src/lib/video/keyframes/types.ts` for now. When the Director module is built (Phase 4), they'll be imported:

```ts
export type KeyframeDirectorCommand =
	| { type: "set_transform"; clipId: string; transform: Partial<ClipTransform> }
	| { type: "add_keyframe"; clipId: string; property: string; timeMs: number; value: number; easing?: EasingType }
	| { type: "apply_motion_preset"; clipId: string; presetId: string }
	| { type: "clear_keyframes"; clipId: string; property?: string }
	| { type: "copy_keyframes"; sourceClipId: string; targetClipIds: string[] };
```

These map 1:1 to `useEditorState` methods. The future Director executor will call the same functions the UI calls — no separate code path.

---

## 14. Migration

Existing `VideoClipInstance` objects (from Phase 1) do not have `transform` or `keyframeTracks`. The migration path:

- In `createVideoClip`, both fields have defaults (`DEFAULT_TRANSFORM` and `[]`).
- In `migrateV1toV2` (`migration.ts`), the clip factory already uses `createVideoClip`, which will now include the new fields.
- For projects saved with Phase 1 format (have tracks but clips lack `transform`/`keyframeTracks`): on load, apply defaults. In `VideoStudioScreen.tsx`'s `handleLoadProject`, after loading the state, walk all clips and apply:

```ts
clip.transform ??= { ...DEFAULT_TRANSFORM };
clip.keyframeTracks ??= [];
```

No new version bump needed — this is additive with safe defaults.

---

## 15. Testing Requirements

### Unit tests

**`interpolate.test.ts`:**
- `resolveValue` returns default when no track exists
- `resolveValue` returns first keyframe value when before first keyframe
- `resolveValue` returns last keyframe value when after last keyframe
- `resolveValue` interpolates linearly between two keyframes (linear easing)
- `resolveValue` applies easing correctly (test with `quadratic_in`)
- `resolveValue` handles single-keyframe track (no interpolation, returns that value)
- `resolveTransform` resolves all 7 fields independently
- `resolveEffectParams` returns animated effect values
- `resolveEffectParams` returns original effects when no matching tracks

**`operations.test.ts`:**
- `addKeyframe` inserts sorted by timeMs
- `addKeyframe` replaces existing keyframe at same timeMs
- `removeKeyframe` removes the correct keyframe
- `removeKeyframe` returns unchanged track if timeMs not found
- `updateKeyframe` modifies value and/or easing
- `addKeyframeTrack` creates new track, rejects duplicate property
- `removeKeyframeTrack` removes by property
- `copyKeyframeTracks` deep-clones with new IDs
- `copyKeyframeTracks` scales timeMs proportionally when durations differ

**`presets.test.ts`:**
- Each preset's `generate` returns at least one `KeyframeTrack`
- Each returned track has at least 2 keyframes
- All keyframe times are within `[0, durationMs]`
- `applyMotionPreset` merges correctly (replaces overlapping, preserves non-overlapping)
- Specific presets produce expected property paths (e.g., zoom-in targets `transform.scale`)

**`types.test.ts`:**
- `DEFAULT_TRANSFORM` has correct values
- Factory functions produce correct defaults

### Integration tests

- Compositor renders a transformed clip differently than an untransformed one (canvas pixel comparison at center point — if the clip is translated, center pixel changes)
- Full round-trip: apply motion preset → resolve at various times → values match expected interpolation

### Coverage target

90% line coverage on `interpolate.ts`, `operations.ts`, `presets.ts`. UI components are exempt.

---

## 16. Definition of Done

A feature/PR is done when:

- [ ] All new code has unit tests meeting coverage targets
- [ ] `npx vitest run` passes (excluding pre-existing src-electron failures)
- [ ] `npx tsc --noEmit` introduces no new type errors
- [ ] Transform controls update the canvas preview in real-time
- [ ] Keyframe diamonds toggle correctly (add/remove at playhead)
- [ ] Motion presets generate visible animation in preview playback
- [ ] On-canvas drag handles move/scale/rotate the selected clip
- [ ] Snap guides appear when dragging near center/thirds/edges
- [ ] Easing picker shows curve previews and updates keyframe easing
- [ ] Copy/paste keyframes works between clips with duration scaling
- [ ] Timeline clip blocks show color-coded keyframe diamond markers
- [ ] Existing projects load without data loss (transform/keyframeTracks default to safe values)
- [ ] AI Director command types are defined and map 1:1 to editor state methods

---

## 17. Build Order (Sprint Plan)

### Sprint 1 — Data Model + Keyframe Engine
- Keyframe types (`types.ts`): ClipTransform, Keyframe, KeyframeTrack, MotionPreset, DEFAULT_TRANSFORM, KeyframeDirectorCommand
- Interpolation engine (`interpolate.ts`): resolveValue, resolveTransform, resolveEffectParams
- Extract `applyEasing` from `compositor.ts` to `easings.ts`
- CRUD operations (`operations.ts`): add/remove/update keyframe, add/remove track, copyTracks
- Full test suites for all three modules
- Update clip types in `timeline/types.ts` to include `transform` and `keyframeTracks`
- Update `createVideoClip` factory

### Sprint 2 — Motion Presets
- All 22 motion preset definitions (`presets.ts`)
- `applyMotionPreset` merge function
- Preset category metadata
- Preset test suite (structure, bounds, merge behavior)

### Sprint 3 — Compositor + Playback Integration
- Transform-aware rendering in `compositor.ts` (canvas matrix transforms)
- `useTimelinePlayback` passes local time for keyframe resolution
- Animated effect param resolution per frame
- Migration: handle clips without `transform`/`keyframeTracks` on project load

### Sprint 4 — Inspector UI (Transform + Keyframes)
- `TransformPanel` component with sliders and anchor point grid
- `KeyframeDiamond` component
- `EasingPicker` component with curve preview SVGs
- Wire into `useEditorState` (setTransform, addKeyframe, removeKeyframe, etc.)
- Wire into `VideoStudioScreen` inspector panel

### Sprint 5 — Motion Preset Browser + Copy/Paste
- `MotionPresetBrowser` component with category tabs and hover preview
- Copy/paste keyframe state in VideoStudioScreen
- Wire `applyMotionPreset` through useEditorState
- Timeline diamond markers on `TimelineClipBlock`

### Sprint 6 — On-Canvas Interaction
- `CanvasOverlay` component with bounding box and handles
- `canvasHitTest` for handle detection
- Drag-to-move (transform.x, transform.y)
- Drag-corner-to-scale (transform.scale)
- Drag-to-rotate (transform.rotation)
- `SnapGuides` component with snap logic
- Wire overlay into VideoStudioScreen preview area

### Sprint 7 — Integration Testing + Polish
- Full integration test pass (`vitest run` + `tsc --noEmit`)
- Fix any broken fixtures from clip type changes
- Verify existing features (transitions, effects, filters) still work
- Verify project save/load with new fields
- Verify migration from Phase 1 projects
