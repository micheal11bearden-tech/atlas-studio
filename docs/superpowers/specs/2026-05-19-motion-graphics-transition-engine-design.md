# Motion Graphics Transition Engine — Design Spec

**Date:** 2026-05-19
**Branch:** feat/video-multitrack-effects
**Status:** Approved

## Overview

A motion graphics engine for designing custom video transitions in Atlas Studio's Video Studio. Users draw custom shapes (vector paths, geometric primitives, text) that act as animated mask cutouts revealing the next clip. The system supports multi-layer compositing, 3D transforms, particle emission, edge effects, and full keyframe animation. AI can generate complete transitions from text prompts, with the user approving and adjusting all edits.

## Architecture: Declarative Scene Graph

Every custom transition is a `TransitionScene` — a tree of typed nodes. Each node has properties animated via keyframe tracks. The entire transition serializes to a single JSON document.

This approach was chosen because:
- AI generates transitions by outputting JSON — direct mapping to the engine
- Composable: nodes reference each other (particles emit from mask edges)
- Existing keyframe system (`KeyframeTrack`, `Keyframe`) plugs directly in
- Presets are just pre-built scene graphs
- Export/sharing = save the JSON file

## Core Data Model

### TransitionScene (root)

```ts
interface TransitionScene {
	id: string;
	name: string;
	durationMs: number;
	reveal: 'clipB_through_mask' | 'clipA_through_mask' | 'both';
	presetMotion?: string;
	nodes: TransitionNode[];
	metadata: {
		tags: string[];
		category: string;
		thumbnail?: string; // base64 auto-rendered preview
		createdAt: string;
		updatedAt: string;
		aiGenerated: boolean;
		aiPrompt?: string;
	};
}
```

### Node Types

```ts
type TransitionNode =
	| MaskShapeNode
	| TextMaskNode
	| ParticleEmitterNode
	| EffectLayerNode
	| GroupNode;

interface BaseNode {
	id: string;
	type: string;
	name: string;
	visible: boolean;
	locked: boolean;
	transform3d: Transform3D;
	keyframeTracks: KeyframeTrack[];
}

interface MaskShapeNode extends BaseNode {
	type: 'mask_shape';
	path: string; // SVG path data
	pathSmoothing: number; // 0–1 (for freehand-drawn paths)
	edge: EdgeEffects;
	children: TransitionNode[];
}

interface TextMaskNode extends BaseNode {
	type: 'text_mask';
	text: string;
	fontFamily: string;
	fontSize: number;
	fontWeight: number;
	letterSpacing: number;
	edge: EdgeEffects;
}

interface ParticleEmitterNode extends BaseNode {
	type: 'particle_emitter';
	source: 'edge' | 'fill' | 'point';
	sourceNodeId: string; // which mask node particles emit from
	particle: {
		shape: 'circle' | 'square' | 'star' | 'custom';
		customPath?: string; // SVG path for custom particle shape
		sizeMin: number;
		sizeMax: number;
		color: string | string[]; // single color or gradient over lifetime
		lifetime: number; // ms
		velocity: number;
		velocityVariance: number;
		gravity: number;
		drag: number;
		rotation: number;
		rotationVariance: number;
	};
	emission: {
		rate: number; // particles per second
		burst: number; // all at once count (0 = continuous)
		spread: number; // angle in degrees
		randomSeed: number;
	};
}

interface EffectLayerNode extends BaseNode {
	type: 'effect_layer';
	effectType: 'blur' | 'glow' | 'distortion' | 'color_shift' | 'pixelate' | 'noise' | 'wave' | 'ripple';
	params: Record<string, number>;
	blendMode: BlendMode;
	blendOpacity: number; // 0–1
}

interface GroupNode extends BaseNode {
	type: 'group';
	children: TransitionNode[];
}

type BlendMode =
	| 'normal' | 'multiply' | 'screen' | 'overlay'
	| 'darken' | 'lighten' | 'color_dodge' | 'color_burn'
	| 'hard_light' | 'soft_light' | 'difference' | 'exclusion';
```

### Transform3D

Extends the existing 2D `ClipTransform` with 3D properties:

```ts
interface Transform3D {
	x: number;
	y: number;
	z: number;
	rotateX: number; // pitch (tilt forward/back)
	rotateY: number; // yaw (tilt left/right)
	rotateZ: number; // roll (flat rotation, same as 2D)
	scale: number;
	perspective: number; // camera distance — lower = more dramatic 3D
	anchorX: number; // 0–1 pivot X
	anchorY: number; // 0–1 pivot Y
	opacity: number; // 0–1
}
```

Rendering: CSS `transform3d` / `matrix3d` for real-time preview. For final export, the compositor bakes 3D transforms into 2D frame-by-frame renders (FFmpeg doesn't do 3D). Preview is GPU-accelerated, export is pre-rendered.

Depth sorting: when multiple mask layers have different Z values, the renderer sorts by Z-depth so layers overlap correctly.

### Edge Effects

```ts
interface EdgeEffects {
	feather: number;       // px — soft blur on mask edge (0 = hard cut)
	glow: {
		enabled: boolean;
		color: string;
		intensity: number;
		radius: number;
	};
	shadow: {
		enabled: boolean;
		color: string;
		offsetX: number;
		offsetY: number;
		blur: number;
	};
	stroke: {
		enabled: boolean;
		color: string;
		width: number;
		dashPattern?: number[];
	};
	chromaticAberration: {
		enabled: boolean;
		intensity: number; // RGB channel split distance
	};
	distortion: {
		enabled: boolean;
		type: 'ripple' | 'wave' | 'bulge';
		intensity: number;
		frequency: number;
	};
}
```

Each edge effect property is independently animatable via keyframe tracks on the parent node.

## Shape Drawing & Path System

### Drawing Tools

**Pen Tool (Bezier):** Click to place points, drag to create curves. Produces cubic bezier SVG paths. For precision vector work.

**Freehand Draw:** Draw with mouse/stylus. Auto-smoothing pipeline:
1. Capture raw input points
2. Ramer-Douglas-Peucker algorithm to reduce point count
3. Fit cubic bezier curves to simplified path
4. User-adjustable smoothing slider (0% = raw input, 100% = heavily simplified)

**Geometric Presets:** Circle, rectangle, star (inner/outer radius + point count), polygon (side count), heart, arrow, diamond, hexagon, custom n-gon. Each generates a parametric SVG path. All editable after placement — user can drag individual control points.

**Text Masks:** User types text, picks a font. System converts glyphs to SVG paths (via opentype.js or equivalent font-to-path library). Once converted, paths are editable like any other shape.

### Path Operations

- **Boolean ops:** union, subtract, intersect, exclude — combine multiple shapes
- **Path offset:** grow/shrink the shape uniformly
- **Path morph:** keyframe between two different path shapes over time (shape A morphs into shape B during the transition). Requires point-count normalization between source and target paths. Morph data is stored as a `MorphTarget[]` on the node, where each target has a `path: string` and `timeMs: number`. The renderer interpolates control points between consecutive morph targets at the current time.

## Animation & Keyframe System

### Animatable Properties

| Node Type | Animatable Properties |
|---|---|
| MaskShapeNode | x, y, z, rotateX, rotateY, rotateZ, scale, opacity, pathMorph, feather, glow, shadow, stroke, distortion |
| TextMaskNode | all mask props + fontSize, letterSpacing |
| ParticleEmitterNode | emissionRate, particleSize, velocity, gravity, spread, lifetime, color |
| EffectLayerNode | all effect params + blendOpacity |
| GroupNode | x, y, z, rotateX, rotateY, rotateZ, scale, opacity |

### Preset Motions

Pre-built keyframe sets applied in one click, then optionally overridden by editing individual keyframes. Each preset is a function that generates `KeyframeTrack[]` for the relevant node — same pattern as the existing 22 motion presets.

**Reveal presets:** iris open, iris close, expand from center, expand from point, expand from edge

**Directional presets:** slide left/right/up/down, diagonal sweep, spiral inward/outward

**Dynamic presets:** shatter (mask breaks into fragments), dissolve (mask erodes), bounce in, elastic snap

**3D presets:** flip toward camera, cube rotate, fold/unfold, door swing, page turn

**Stylized presets:** glitch reveal (jittery offset), VHS tracking, RGB split reveal, pixelate in/out

### Transition Timeline

Each `TransitionScene` has its own mini-timeline, separate from the main project timeline. Duration is configurable (default range 500ms–2000ms). All node keyframes are relative to transition start (0ms = begins, durationMs = ends).

### Easing

Reuses the existing 30+ easing curves. Each keyframe has its own easing function.

## Particle System

Particles spawn from mask geometry and render as canvas 2D sprites.

**Source modes:**
- `edge` — particles fly off mask boundary
- `fill` — spawn inside the mask area
- `point` — emit from a single coordinate

**Particle properties:** shape (circle, square, star, custom SVG), size range, color (single or gradient over lifetime), lifetime, initial velocity + variance, gravity, drag, rotation + variance.

**Emission modes:** continuous rate (particles/second), burst (all at once), spread angle, deterministic via random seed.

**Rendering:** Canvas 2D particle renderer — each particle is a simple sprite drawn per frame. For export, particles are baked into frame renders by the compositor.

## AI Integration

### Generation Flow

1. User types a natural language prompt (e.g., "cinematic iris reveal with gold sparks and lens distortion")
2. AI receives the prompt + the `TransitionScene` JSON schema as a structured output spec
3. AI outputs a complete `TransitionScene` JSON — mask shapes, layers, keyframes, particles, effects, everything
4. The transition appears in the designer in a **preview/draft state**
5. User previews the animation, then either approves or opens the designer to adjust

### AI Capabilities

Full access to all scene graph primitives:
- Generate SVG paths for mask shapes (geometric or complex)
- Set up multi-layer compositions (mask + particles + effects)
- Write keyframe tracks with timing and easing
- Configure 3D transforms and perspective
- Set edge effects and particle emitters
- Choose and customize preset motions as a starting point

### AI Context Inputs

- The text prompt from the user
- Project resolution and aspect ratio
- Duration of the transition gap
- Thumbnail/frame from clip A and clip B (for mood/content matching)
- The user's saved transition library (for style consistency)

### Structured Output

AI output maps 1:1 to `TransitionScene`. No translation layer — what the AI generates is what the engine renders.

### Iteration

User can give follow-up prompts ("make the particles bigger", "slow down the rotation") and the AI patches the existing scene graph rather than regenerating from scratch.

## Preset Library & Save/Export System

### Library Tiers

| Tier | Scope | Description |
|---|---|---|
| Built-in presets | Ships with app | 30–50 curated transitions covering common styles, built using the scene graph format |
| User presets | Per-user library | Custom transitions saved as `.atlas-transition` JSON files in user's library folder |
| Project presets | Per-project | Transitions saved within a project for cross-cut consistency |

### Save Flow

1. User designs a transition (manually or AI-generated)
2. Clicks "Save as Preset" → names it, optionally tags it (style, mood, category)
3. `TransitionScene` JSON saved with auto-rendered thumbnail (first frame + mid-frame + last frame)

### Apply Flow

1. User selects a transition gap on the timeline
2. Opens the transition browser (same UI pattern as existing `MotionPresetBrowser`)
3. Picks a preset → scene graph populates the transition
4. Apply as-is or open designer to customize

### Export/Import

- **Export:** `.atlas-transition` file (JSON + embedded thumbnail)
- **Import:** drag-and-drop or file picker to add to user library
- **Future (not v1):** community sharing marketplace — the format supports it

### AI + Presets

Built-in presets double as few-shot examples for AI generation. AI can reference preset styles ("like the built-in Cinematic Iris but with particles") to ground its outputs in proven patterns.

## Integration with Existing Systems

### Existing infrastructure reused as-is:
- `KeyframeTrack` / `Keyframe` types and interpolation (`src/lib/video/keyframes/`)
- 30+ easing curves from compositor
- Effect parameter definitions and rendering pipeline
- `useEditorState` mutations for applying transitions to timeline gaps
- AI handler pattern (`src-electron/ai/handlers/videoHandler.ts`)
- Motion preset generation pattern

### New systems to build:
- Scene graph types and renderer
- SVG path drawing tools (pen, freehand, geometric)
- Freehand smoothing algorithm
- Text-to-path conversion
- Path boolean operations
- Path morph interpolation
- 3D transform renderer (CSS transform3d + export baking)
- Particle system (emitter, physics, canvas renderer)
- Edge effects renderer
- Transition designer UI (canvas + layer panel + mini-timeline)
- Transition library browser
- Save/export/import system
- AI structured output schema for `TransitionScene`
- AI prompt templates for transition generation

## File Structure

```
src/lib/video/transitions/
├── types.ts                  # TransitionScene, node types, Transform3D, EdgeEffects
├── sceneGraph.ts             # Scene graph operations (add/remove/reorder nodes)
├── renderer.ts               # Canvas renderer — composites scene graph per frame
├── renderer3d.ts             # 3D transform application (CSS + export baking)
├── particles.ts              # Particle emitter, physics, sprite renderer
├── edgeEffects.ts            # Edge effect rendering (feather, glow, shadow, etc.)
├── pathOps.ts                # Boolean ops, path offset, path morph interpolation
├── pathSmoothing.ts          # Freehand line smoothing (RDP + bezier fitting)
├── textToPath.ts             # Font glyph to SVG path conversion
├── presets.ts                # Built-in transition presets (scene graph generators)
├── presetMotions.ts          # Animation preset keyframe generators
├── library.ts                # Save/load/export/import transition presets
└── aiSchema.ts               # JSON schema for AI structured output

src/components/transitions/
├── TransitionDesigner.tsx     # Main designer UI — canvas + panels
├── TransitionCanvas.tsx       # Drawing surface — pen, freehand, shape tools
├── TransitionLayerPanel.tsx   # Layer stack UI — node tree with visibility/lock
├── TransitionTimeline.tsx     # Mini-timeline for keyframe editing
├── TransitionToolbar.tsx      # Drawing tool selection, path operations
├── TransitionEdgePanel.tsx    # Edge effects inspector
├── TransitionParticlePanel.tsx # Particle emitter inspector
├── TransitionPresetBrowser.tsx # Browse/apply/save presets
├── TransitionAiPanel.tsx      # AI prompt input + generation controls
└── Transition3DPanel.tsx      # 3D transform controls

src-electron/ai/handlers/
└── transitionHandler.ts       # AI handler for transition generation
```
