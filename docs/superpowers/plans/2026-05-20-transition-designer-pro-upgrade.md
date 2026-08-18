# Transition Designer — Pro Upgrade Plan

**Date:** 2026-05-20
**Status:** Draft — awaiting review
**Goal:** Transform the Custom Transition Designer from a prototype into a professional-grade tool that rivals After Effects, DaVinci Resolve Fusion, and Apple Motion for transition creation.

---

## Current State Summary

The transition designer has solid **architecture** (scene graph, typed nodes, immutable state operations, factory functions, preset system) but the **interaction layer is mostly placeholder**. Of the 8 toolbar tools, only 3 work (freehand, circle/rectangle/star/polygon as single-click). The renderer has 3 major no-op stubs (particles, effects, text compositing). The timeline play button does nothing. Custom transitions are never persisted to editor state or rendered in export.

---

## GAP ANALYSIS — Organized by System

---

### 1. CANVAS INTERACTION — "The thing that makes or breaks the tool"

**What pros do (AE, Figma, Nuke):**
- Click = select. Bounding box with 8 handles (4 corner + 4 edge). Distinct hover/active states on handles.
- Shift+drag = constrain proportions. Alt+drag = resize from center. Space+drag = pan canvas.
- Rotation handle outside corner. Cursor changes to preview operation before click.
- Rubber-band (marquee) multi-selection on empty canvas drag.
- Dynamic alignment guides (red/pink lines) when dragging near other objects.
- Snap to pixel grid, object edges/centers, canvas edges.
- Value tooltips during drag showing current numeric value.
- Ctrl/Cmd+click = deep select through groups.

**What we have:**
- ❌ **Select tool does nothing** — no hit-testing, no drag, no handles (`TransitionCanvas.tsx:46-77` has no `"select"` branch)
- ❌ No bounding boxes or selection indicators on canvas
- ❌ No transform handles (resize, rotate, move)
- ❌ No modifier key support (Shift, Alt, Space)
- ❌ No snapping or alignment guides
- ❌ No multi-select or rubber-band selection
- ❌ No pan/zoom on canvas
- ❌ No cursor changes per tool

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Hit-testing (point-in-path for SVG paths) | P0 | Medium | Every tool |
| Bounding box + 8 resize handles | P0 | Medium | Figma, AE |
| Click-drag to move shapes | P0 | Low | Every tool |
| Rotation handle (outside corner) | P1 | Medium | AE, Figma |
| Shift-constrain, Alt-from-center modifiers | P1 | Low | Figma |
| Canvas pan (Space+drag or middle-mouse) | P1 | Low | Every tool |
| Canvas zoom (scroll wheel, +/- keys) | P1 | Medium | Every tool |
| Selection outline + selected state rendering | P0 | Low | Figma |
| Multi-select (Shift+click, rubber-band) | P2 | Medium | Figma, AE |
| Snap to grid / object edges / guides | P2 | High | Figma, Motion |
| Dynamic alignment guide lines | P2 | High | Figma |
| Cursor changes per tool/state | P1 | Low | Every tool |
| Value tooltips during drag | P2 | Low | AE, Nuke |

---

### 2. DRAWING TOOLS — "Every tool in the toolbar must work"

**What pros do:**
- **Pen tool (AE, Figma):** Click = corner point. Click-drag = bezier point with symmetric handles. Add/Delete/Convert vertex sub-tools. Figma's "vector networks" allow branching paths. AE has RotoBezier mode for auto-smooth.
- **Shape tools (Figma, AE):** Click-drag to size (not single-click fixed-size). Shift constrains aspect ratio. Shape-specific controls (corner radius on rectangles, point count on stars/polygons).
- **Text tool (AE, Figma):** Click to place text cursor, type to enter text. Font picker, size, weight, spacing controls in inspector.
- **Freehand (Canva):** Real-time stroke preview while drawing. Shape assist (rough circle → perfect circle).

**What we have:**
- ✅ Freehand drawing works (with smoothing) — but no real-time preview while drawing
- ⚠️ Shape tools work but single-click at fixed size (circle=100r, rect=200x120, star=100/45/5, polygon=80/6)
- ❌ **Pen tool is completely non-functional** — no handler in `handleMouseDown`
- ❌ **Text tool is completely non-functional** — no handler, `createTextMaskNode` exists but unreachable
- ❌ No click-drag-to-size for shapes
- ❌ No real-time preview of freehand strokes while drawing
- ❌ All shapes created with name "Shape Mask" — no type-specific naming or auto-numbering
- ❌ Heart, arrow, diamond shapes exist in `pathGenerators.ts` but not in toolbar
- ❌ Rectangle corner radius not exposed (param exists but UI doesn't set it)

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Pen tool — click for corners, click-drag for bezier | P0 | High | AE, Figma |
| Pen tool — add/delete/convert anchor point sub-tools | P1 | High | AE |
| Click-drag-to-size for all shape tools | P0 | Medium | Figma, AE |
| Shape constraint (Shift = perfect circle/square) | P1 | Low | Figma |
| Text tool — click to place, type to enter, font controls | P1 | High | AE |
| Real-time freehand stroke preview while drawing | P0 | Medium | Canva |
| Auto-naming layers by shape type + counter ("Circle 1", "Polygon 2") | P0 | Low | Figma |
| Expose heart/arrow/diamond shapes in toolbar or shape picker | P2 | Low | — |
| Corner radius control for rectangles | P2 | Low | Figma |
| Close freehand paths (add Z command) | P1 | Low | — |

---

### 3. LAYER PANEL — "The command center"

**What pros do:**
- **AE:** Solo, shy, lock, label colors, search/filter, pick whip parenting, pre-composing. Layers show type icons + thumbnails.
- **Figma:** Drag-and-drop reorder, double-click rename, color labels, Ctrl+G grouping, expand/collapse groups.
- **Nuke Roto:** Fold-down layer panel within the node, with per-layer opacity and blend mode.

**What we have:**
- ✅ Visibility toggle, lock toggle, delete, duplicate work
- ✅ Nested children rendering with indent
- ❌ All layers named "Shape Mask" — no differentiation
- ❌ No drag-to-reorder (despite `moveNode` being fully implemented in `sceneGraph.ts`)
- ❌ No inline rename (double-click to edit name)
- ❌ No "Add Layer" button for particle emitters, effect layers, groups, text masks
- ❌ No layer color labels
- ❌ No collapse/expand for group nodes (children always visible)
- ❌ No solo mode (isolate single layer for preview)
- ❌ Unicode emoji for icons (👁🔒) — inconsistent cross-platform rendering

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Auto-naming by shape type + counter | P0 | Low | Figma |
| Drag-to-reorder layers (wire up `moveNode`) | P0 | Medium | Figma, AE |
| Double-click to rename layer inline | P0 | Low | Figma |
| "Add Layer" dropdown (particle, effect, group, text) | P1 | Medium | AE |
| Collapse/expand chevron for groups | P1 | Low | Figma, AE |
| Replace emoji with SVG icons (eye, lock, shape type) | P1 | Low | — |
| Layer color labels | P2 | Low | AE, Figma |
| Solo mode toggle | P2 | Low | AE |
| Right-click context menu (rename, duplicate, delete, group, lock) | P1 | Medium | Figma |

---

### 4. TIMELINE & KEYFRAMES — "Where animation lives"

**What pros do:**
- **AE:** Stopwatch toggles animation per property. Diamond keyframes with type indicators (linear/hold/ease). Graph editor with bezier handles. Easy Ease (F9). Expanded property tracks per layer.
- **Fusion:** Spline editor with Shift+S to smooth. Bezier influence slider. Animation tools (reverse, loop, ping-pong).
- **Motion:** Behaviors (Spin, Throw, Oscillate) provide animation without keyframes.
- **CapCut:** Simple keyframe diamonds, preset easing options (no manual curves).

**What we have:**
- ✅ Scrubber bar with click-to-seek works
- ✅ Duration input works
- ✅ Keyframe diamonds rendered (read-only)
- ❌ **Play button does nothing** — `isPlaying` state is set but no `requestAnimationFrame` loop exists anywhere
- ❌ **Easing is stored but never applied** — `resolveTrackValue` in `renderer.ts:36-56` does linear interpolation regardless of easing field. All preset motions with `easeOutBack`, `easeInOutCubic` render linearly.
- ❌ Keyframes are not draggable (static divs, no pointer events)
- ❌ No way to add keyframes from the UI
- ❌ No per-property track expansion (all keyframes merged into single row)
- ❌ No graph/curve editor
- ❌ No easing presets or controls
- ❌ No scrub-drag (only click-to-seek, no `onMouseDown`+`onMouseMove`)
- ❌ No loop/ping-pong/reverse options
- ❌ No stopwatch/animate toggle per property

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Playback loop (`requestAnimationFrame` driving `previewTimeMs`) | P0 | Low | Every tool |
| Implement easing functions (cubic-bezier, ease-in/out, back, elastic) | P0 | Medium | AE, Fusion |
| Wire easing into `resolveTrackValue` | P0 | Low | — |
| Draggable keyframe diamonds | P1 | Medium | AE |
| Add keyframe button / stopwatch toggle per property | P1 | Medium | AE |
| Scrub-drag (continuous timeline scrub while holding mouse) | P0 | Low | Every tool |
| Per-property track rows (expandable) | P1 | High | AE |
| Easing preset picker (linear, ease-in, ease-out, ease-in-out, back, elastic) | P1 | Medium | AE, CapCut |
| Graph/curve editor panel | P2 | Very High | AE, Fusion |
| Loop/ping-pong playback toggle | P2 | Low | Fusion |

---

### 5. RENDERING ENGINE — "If it doesn't render, it doesn't exist"

**What pros do:**
- Every parameter change is immediately visible in the preview.
- Particle systems render in real-time with continuous simulation.
- Effect layers apply blur, glow, distortion as compositing operations.
- 3D transforms use perspective projection for realistic depth.
- Text masks clip video through letterforms.

**What we have:**
- ✅ `renderMaskShape` clips video through SVG paths — works
- ✅ Edge effects (feather, glow, shadow, stroke, chromatic aberration) — partially work
- ❌ **`particle_emitter` is a no-op** — `renderer.ts:184-185` is `case "particle_emitter": break;`. Full simulation exists in `particles.ts` but is never called.
- ❌ **`effect_layer` is a no-op** — `renderer.ts:131-144` saves/restores context but draws nothing. Blur, glow, pixelate, noise, wave, ripple effects are all invisible.
- ❌ **`renderTextMask` compositing is likely inverted** — draws filled rect then `destination-in` text. Should draw clip image then mask with text. Also doesn't apply edge effects.
- ❌ **Distortion edge effect is a no-op** — `edgeEffects.ts:99-103` is `apply: () => {}`. Ripple/wave/bulge controls exist but produce no visual output.
- ❌ **3D rotateX/rotateY are ignored** — `renderer3d.ts:42-56` `toCanvasMatrix` only applies X/Y translation, Z rotation, and uniform scale. Perspective is CSS-only (dead code).
- ❌ **Particle shapes** — only renders squares (`fillRect`). Circle, star, custom shapes not implemented.
- ❌ **Particle drag** — physics field exists in type but `tickParticles` doesn't apply it.
- ❌ **Multi-color particles** — always uses `color[0]`, no cycling.
- ❌ **Particle state persistence** — no stateful pool tracked per-node across frames.
- ❌ **`pathOps.normalizePath`** doesn't handle S, Q, T, A (arc) commands — breaks circle morphing.

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Wire particle simulation into renderer | P0 | High | AE, Motion |
| Stateful particle pools (per-node, across frames) | P0 | High | AE |
| Implement effect layer rendering (blur via ctx.filter, glow via offscreen canvas) | P1 | High | AE, Fusion |
| Fix text mask compositing order | P1 | Medium | AE |
| Apply edge effects to text masks | P1 | Low | — |
| Implement distortion edge effect (pixel manipulation or WebGL) | P2 | Very High | AE, Nuke |
| 3D perspective projection for rotateX/Y (CSS overlay or matrix math) | P2 | Very High | AE |
| Particle shape rendering (circle, star) | P1 | Low | — |
| Particle drag physics | P1 | Low | — |
| Multi-color particle cycling | P2 | Low | — |
| Full SVG path command support in normalizePath (A, S, Q, T) | P1 | Medium | — |

---

### 6. PRESET & LIBRARY SYSTEM — "Start fast, customize deeper"

**What pros do:**
- **AE:** Animation presets save keyframes + effects + expressions. Browseable with preview. Effects & Presets panel with search. Essential Graphics for publishing to Premiere.
- **Motion:** Behaviors + templates published to FCP with custom UI controls (sliders, pickers).
- **CapCut:** Preview-on-hover in transition library. AI suggests transitions. Template marketplace.
- **Figma:** Component/instance system with overrides.

**What we have:**
- ✅ 30 built-in presets across 5 categories in `presets.ts` — fully functional
- ✅ `TransitionPresetBrowser.tsx` component exists with category filtering and search
- ❌ **`TransitionPresetBrowser` is NEVER MOUNTED** — not imported in `TransitionDesigner.tsx`. The 30 presets are completely inaccessible from the designer.
- ❌ No preset thumbnails or animated previews (only static emoji icons)
- ❌ No "Save as Preset" / "Export" / "Load" in the designer
- ❌ **No persistence layer at all** — `library.ts` has serialize/deserialize/validate but no storage backend. Custom transitions vanish on reload.
- ❌ **Custom scenes are never written back to editor state** — `TransitionPanel.tsx` manages designer scene in local `useState`, never calls `editor.setCustomTransition()`.
- ❌ **Custom transitions don't render in export** — `exportMux.ts` has no entry for `"custom"` type in `XFADE_MAP`.
- ❌ 4 presets with particles are visually broken (particles don't render).

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Mount `TransitionPresetBrowser` in designer (panel or modal) | P0 | Low | AE |
| Apply preset → opens in designer for further editing | P0 | Low | AE, Motion |
| Persist custom scene to editor state (`setCustomTransition`) | P0 | Medium | — |
| Wire custom transitions into export pipeline | P0 | Medium | — |
| Save custom transition to library (localStorage or Electron fs) | P1 | Medium | AE |
| Load saved transitions from library | P1 | Medium | AE |
| Canvas-rendered preset thumbnails (snapshot first frame) | P2 | High | AE, CapCut |
| Animated hover preview for presets | P3 | High | CapCut |
| Reveal mode selector in designer UI | P1 | Low | — |

---

### 7. AI INTEGRATION — "Make it actually work"

**What we have:**
- ✅ `TransitionAiPanel.tsx` calls `window.electronAPI.invokeAi` with generate/refine flows
- ✅ `aiSchema.ts` has `buildTransitionPrompt` with rich context and `parseAiTransitionResponse` with validation
- ❌ **Panel passes `systemPrompt: ""`** — never calls `buildTransitionPrompt`. The AI gets no context about canvas size, node types, or schema format.
- ❌ **Response not validated** — panel calls `JSON.parse` directly, bypassing `parseAiTransitionResponse` and `validateTransitionScene`. Malformed AI output corrupts scene state.
- ❌ **Handler schema is shallow** — `transitionHandler.ts` doesn't define nested node structures. AI can't produce valid `transform3d`, `edge`, `keyframeTracks`.
- ❌ No streaming progress indication.

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Wire `buildTransitionPrompt` into AI panel | P0 | Low | — |
| Wire `parseAiTransitionResponse` for validation | P0 | Low | — |
| Complete the handler schema with nested node definitions | P1 | Medium | — |
| Streaming/progress UI during generation | P2 | Medium | — |

---

### 8. UX POLISH — "The difference between 'it works' and 'it feels right'"

**What pros do:**
- **Undo/Redo:** AE has 50+ levels. Nuke has separate graph-level and property-level undo. Visible history panel increases experimentation.
- **Keyboard shortcuts:** V=select, P=pen, B=brush, Delete=delete, Ctrl+Z=undo, Space=play/pause, Ctrl+G=group. Consistent across the industry.
- **Performance:** Adaptive quality during playback. GPU acceleration. 50ms lag = "janky."
- **Modifier keys:** Shift=constrain, Alt=from-center, Ctrl=precision. Universal language.

**What we have:**
- ❌ **No undo/redo at all** — every action is permanent within the session
- ❌ **No keyboard shortcuts** — no V/P/R/Delete/Ctrl+Z/Space bindings
- ❌ **No touch/stylus support** — mouse events only, no `onPointerDown`
- ❌ **No save/export buttons** in toolbar
- ❌ **No zoom controls** in toolbar
- ❌ **No grid/snap toggle**
- ❌ **No ruler or guides**

**What to build:**
| Feature | Priority | Complexity | Pro Reference |
|---------|----------|------------|---------------|
| Undo/redo with history stack | P0 | Medium | AE, Nuke |
| Keyboard shortcuts (tool switching, delete, undo, play/pause) | P0 | Medium | Every tool |
| Undo/redo buttons in toolbar | P0 | Low | Every tool |
| Save / Export / Presets button in toolbar | P1 | Low | AE |
| Zoom controls in toolbar (+/-, fit, 100%) | P1 | Medium | Figma |
| Pointer events (touch/stylus support) | P2 | Low | — |
| Grid overlay toggle | P2 | Medium | Figma |

---

### 9. INTEGRATION — "It has to actually ship"

**Critical integration gaps (not visible in the designer but break the end-to-end flow):**

| Gap | Details | Priority |
|-----|---------|----------|
| **Designer scene never persisted** | `TransitionPanel.tsx` stores scene in local `useState`. Closing inspector = scene gone. Must call `editor.setCustomTransition()`. | P0 |
| **Custom transitions not in export** | `exportMux.ts` XFADE_MAP has no `"custom"` entry. Custom transitions silently skipped during video export. | P0 |
| **Renderer not in compositor** | `renderTransitionFrame` only runs inside designer canvas. Video playback preview doesn't use it. | P0 |
| **Preset browser not mounted** | 30 presets exist but `TransitionPresetBrowser` is never imported into `TransitionDesigner`. | P0 |
| **Reveal mode not exposed** | `scene.reveal` supports 3 modes but no UI selector exists in the designer. | P1 |

---

## IMPLEMENTATION PRIORITY — Phased Rollout

### Phase 1: "Make It Work" (P0 — Foundation)
Everything that's currently broken or non-functional. After this phase, every button does something meaningful.

1. **Playback loop** — `requestAnimationFrame` driving `previewTimeMs`
2. **Select tool** — hit-testing, bounding box, click-drag-to-move
3. **Click-drag-to-size** for shape tools (not fixed-size single-click)
4. **Auto-naming** layers by type + counter ("Circle 1", "Polygon 2")
5. **Easing implementation** — wire easing functions into `resolveTrackValue`
6. **Undo/redo** history stack
7. **Mount preset browser** in designer
8. **Persist scene to editor state** (`setCustomTransition`)
9. **Wire custom transitions into export pipeline**
10. **Freehand real-time preview** while drawing
11. **Fix AI panel** — wire `buildTransitionPrompt` and `parseAiTransitionResponse`
12. **Keyboard shortcuts** (V/P/R/Space/Delete/Ctrl+Z)
13. **Scrub-drag** on timeline

### Phase 2: "Make It Good" (P1 — Professional Usability)
The features that separate a toy from a tool.

1. **Pen tool** — bezier path creation with anchor points and handles
2. **Transform handles** on selected shapes (8-point resize + rotation)
3. **Text tool** — click-to-place, type text, font controls
4. **Drag-to-reorder** layers (connect existing `moveNode`)
5. **Inline rename** layers (double-click to edit)
6. **Add Layer dropdown** (particle, effect, group, text)
7. **Per-property keyframe tracks** (expandable timeline rows)
8. **Draggable keyframe diamonds**
9. **Easing preset picker** (linear, ease-in/out, back, elastic)
10. **Canvas pan + zoom** (Space+drag, scroll wheel)
11. **Wire particle rendering** into renderer with stateful pools
12. **Fix text mask compositing** order + edge effects
13. **Save/load custom transitions** to library
14. **Reveal mode selector** in designer UI
15. **SVG icons** replacing unicode emoji
16. **Cursor changes** per tool
17. **Full SVG path parsing** (A, S, Q, T commands)
18. **Shift-constrain** modifier for shapes
19. **Collapse/expand** group layers
20. **Right-click context menu** on layers
21. **Particle shape rendering** (circle, star)
22. **Particle drag physics**

### Phase 3: "Make It Wow" (P2 — Competitive Differentiation)
Features that make users choose Atlas Studio over alternatives.

1. **Effect layer rendering** (blur, glow, pixelate, noise, wave, ripple)
2. **Graph/curve editor** for keyframe easing
3. **Dynamic alignment guides** (Figma-style red lines)
4. **Snap to grid / objects / guides**
5. **Multi-select + rubber-band selection**
6. **Canvas-rendered preset thumbnails**
7. **Multi-color particle cycling**
8. **Distortion edge effects** (WebGL shader or pixel manipulation)
9. **3D perspective projection** for rotateX/rotateY
10. **Layer color labels**
11. **Solo mode** for layers
12. **Loop/ping-pong playback**
13. **Value tooltips during drag**
14. **Streaming AI generation progress**
15. **Grid overlay toggle**

### Phase 4: "Beyond Pro" (P3 — Future Differentiation)
Ideas from the research that no competitor combines into a single transition tool.

1. **Behavior system** (Motion-style Spin/Throw/Oscillate without keyframes)
2. **Animated hover preview** for presets (CapCut-style)
3. **AI transition suggestions** based on clip content analysis
4. **Node-based compositing view** (Fusion-style, alternative to layer view)
5. **Expression engine** for procedural animation
6. **Transition template marketplace** with publish flow

---

## KEY DESIGN PRINCIPLES (Learned from Pro Tools)

1. **Consistent modifier keys** — Shift=constrain, Alt=center, Space=pan. Violating this = instant "janky."
2. **Every button must do something visible** — a non-functional button destroys trust.
3. **Presets generate the same data as manual work** — not a separate black-box system. ✅ We already do this right.
4. **Two-level feedback** — canvas shows spatial result, inspector shows numeric values. Both update live.
5. **Undo is mandatory** — without undo, users won't experiment. Experimentation is how transitions get designed.
6. **Name things automatically** — "Shape Mask" x20 is hostile. "Circle 1", "Star 2", "Freehand 3" costs nothing and changes everything.
7. **The graph editor is the differentiator** — prosumer tools (CapCut, Filmora) offer easing presets. Pro tools (AE, Fusion) offer bezier curve editors. The presence and quality of a graph editor is the clearest dividing line between tiers.
8. **Real-time preview or nothing** — if a parameter change isn't visible within 1 frame, the tool feels broken.

---

## SOURCES

- Adobe After Effects: composition basics, layer management, shape/mask creation, keyframe interpolation, animation presets, Essential Properties
- DaVinci Resolve Fusion: node-based compositing, mask/polyline editing, spline editor easing
- Apple Motion: transition templates, behaviors, canvas alignment, keyframe editor, publishing controls
- Nuke (Foundry): transform handles, properties panels, undo system, roto node, animation
- Figma: vector networks, pen tool, shape tools, layer selection, smart selection, alignment
- Canva: draw tool, shape assist
- CapCut: transition library, keyframe animation, AI transition edit
- Filmora: transition workflow, keyframe transitions, mask+keyframe combo
