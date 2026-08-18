# Video Studio Overhaul — AI-Primary Editor

**Date:** 2026-05-17
**Status:** Draft
**Goal:** Transform the Video Studio from a basic clip-and-export editor into a competitive, AI-primary video editor where users describe what they want and the AI assembles it — with a fully capable manual editor underneath for free-tier users.

---

## Strategy

**Pitch:** "Describe your video. Atlas builds it."

The Video Studio becomes an AI-primary editor with a complete manual toolset:

1. **Import** — drag in clips, images, audio
2. **Prompt** — tell the AI what you want (e.g., "30 second highlight reel with fast cuts on the drops")
3. **AI assembles** — AI selects clips, trims, orders, picks transitions, adds text/captions, syncs to music, applies effects
4. **Tweak** — user fine-tunes in the timeline if needed

**Free vs AI tiers:** The manual editor is fully capable on its own. Every feature the AI can automate, a free user can do manually. AI credits buy the "describe and go" workflow — speed, not capability.

---

## Current State

### What exists today

- Single-track timeline with clip management
- ~60 transition types with easing support
- 4 basic effects: brightness, contrast, saturation, speed
- Speed ramping with keyframes
- Clip trimming, splitting, looping, duplication
- Loop regions per clip
- Caption system: 10 style presets, word-level animation, transcription, SRT import/export
- AI assembly panel: clip ordering + transition suggestions (GPT-4.1)
- Beat sync library: beat detection, grid generation, snap-to-beat, BPM estimation
- Recording overlay (webcam/screen capture)
- Canvas-based preview with caption rendering
- Export to MP4 via encoding pipeline (FFmpeg)
- Project save/load, undo/redo
- Keyboard shortcuts (space, delete, Ctrl+D/S/Z/Y, R for razor, arrow keys for frame stepping)

### Key files

- Screen: `src/screens/VideoStudioScreen.tsx`
- Encoding: `src/lib/encoding/` (types, queue, mux, segment keys, rust bridge)
- Captions: `src/lib/captions/` (types, bridge)
- Beat sync: `src/lib/video/beatSync.ts`
- AI actions: `src/lib/video/aiActions.ts`
- Timeline UI: `src/components/timeline/` (panel, clip block, ruler, playhead, transition gap, layout)
- Inspector panels: `src/components/inspector/` (effects, trim, captions, transitions, loop, speed ramp, export settings, image duration)
- AI assembly: `src/components/video/AiAssemblyPanel.tsx`
- Recording: `src/components/video/RecordingPanel.tsx`
- Editor state: `src/hooks/useEditorState.ts`
- Timeline playback: `src/hooks/useTimelinePlayback.ts`

### Critical gaps vs competitors

| Gap | Impact |
|-----|--------|
| Single video track, no multi-track | No overlays, no PiP, no audio layer, no text layer |
| 4 hardcoded effects | CapCut has hundreds; DaVinci has professional-grade color |
| No text overlays / titles | Only captions (subtitles), no creative text |
| No audio tracks | Can't add music or voiceover |
| No color presets / LUTs | No one-click color grading |
| No templates | CapCut's killer feature |
| No keyframe animation | Can't animate position/scale/opacity over time |
| No motion graphics / stickers | No animated overlays |
| AI is shallow | Current AI only orders clips and picks transitions |

---

## Architecture

### Multi-Track Timeline Model

Replace the current flat `TimelineClipInstance[]` with a multi-track structure:

```
Timeline
├── VideoTrack[]      ← video/image clips (multiple layers, enables PiP)
├── AudioTrack[]      ← music, voiceover, SFX
├── TextTrack[]       ← titles, lower thirds, animated text
├── OverlayTrack[]    ← stickers, motion graphics, shapes
```

Each track contains clips. Each clip has:
- **Trim:** in/out points (seconds)
- **Effects:** extensible effect chain (replaces hardcoded 4-field struct)
- **Keyframes:** animate any property over time (position, scale, opacity, rotation)
- **Transform:** position, scale, rotation for compositing (PiP, text placement)
- **Transition:** entry transition from the previous clip on the same track

### Effects System Overhaul

Replace the rigid `ClipEffects` struct:

```ts
// Before (hardcoded, 4 fields)
interface ClipEffects {
	brightness: number;
	contrast: number;
	saturation: number;
	speed: number;
}

// After (extensible, stackable)
interface EffectInstance {
	id: string;
	type: EffectType;
	params: Record<string, number>;
	enabled: boolean;
}

type EffectType =
	// Color
	| "brightness" | "contrast" | "saturation" | "color_temperature" | "tint"
	| "hue_rotate" | "exposure" | "highlights" | "shadows"
	// Blur / Sharpen
	| "blur" | "sharpen" | "directional_blur" | "radial_blur"
	// Stylize
	| "vignette" | "grain" | "noise" | "glow" | "pixelate" | "posterize"
	// Compositing
	| "chroma_key" | "opacity"
	// Speed (replaces top-level speed field)
	| "speed";
```

Follows the same pattern as Beat Lab's `EffectConfig[]` — modular, per-clip chains. Reuse `EffectModule` and `Knob` UI components where applicable.

### Filter Presets / LUT System

A filter = a saved combination of effect instances with preset values:

```ts
interface FilterPreset {
	id: string;
	name: string;
	category: "cinematic" | "vintage" | "film" | "bw" | "warm" | "cool" | "social" | "dramatic";
	effects: EffectInstance[];
	thumbnail?: string;
}
```

Built-in presets (15 minimum):
- **Cinematic:** warm shadows, teal highlights, slight vignette, low saturation
- **Vintage 70s:** warm tint, low contrast, grain, faded blacks
- **Film Noir:** B&W, high contrast, heavy vignette
- **Golden Hour:** warm color temp, soft glow, boosted highlights
- **Cool Blue:** blue tint, boosted contrast, desaturated reds
- **Faded Polaroid:** low saturation, lifted blacks, warm tint, grain
- **High Contrast B&W:** desaturated, high contrast, sharp
- **Pastel:** low saturation, lifted shadows, soft
- **Neon Night:** boosted saturation, cool shadows, warm highlights
- **Documentary:** neutral, slight desaturation, subtle grain
- **Instagram Warm:** warm color temp, boosted saturation, slight vignette
- **Muted Earth:** desaturated greens/blues, warm browns
- **Cyberpunk:** teal + magenta split toning, high contrast, glow
- **Sunset Glow:** orange/pink tint, soft, warm
- **VHS Retro:** noise, slight blur, color shift, scanlines

### Text Overlay System

```ts
interface TextClip {
	id: string;
	text: string;
	style: TextStyle;
	animation: TextAnimation;
	transform: ClipTransform;
	startMs: number;
	durationMs: number;
}

interface TextStyle {
	fontFamily: string;
	fontSize: number;
	fontWeight: number;
	color: string;
	strokeColor: string;
	strokeWidth: number;
	backgroundColor: string;
	bgPadding: number;
	bgBorderRadius: number;
	textAlign: "left" | "center" | "right";
	letterSpacing: number;
	lineHeight: number;
	shadow: string;
}

type TextAnimationType =
	| "none" | "fade" | "pop" | "typewriter"
	| "slide-up" | "slide-down" | "slide-left" | "slide-right"
	| "bounce" | "blur-in" | "scale-up" | "rotate-in";

interface TextAnimation {
	enter: TextAnimationType;
	exit: TextAnimationType;
	enterDurationMs: number;
	exitDurationMs: number;
}
```

Text presets (lower thirds, titles, end cards) are saved `TextClip` configurations with placeholder text.

### Keyframe Animation Engine

```ts
interface Keyframe {
	timeMs: number;
	value: number;
	easing: EasingType;
}

interface KeyframeTrack {
	property: string;      // e.g., "transform.x", "effects.blur.radius", "opacity"
	keyframes: Keyframe[];
}
```

Any numeric property on any clip can be animated. The engine interpolates between keyframes using the existing `easings.ts` library. The timeline UI shows keyframe diamonds on a per-clip basis.

### AI Director

A new orchestration layer between AI responses and the timeline model:

```
User prompt
  → AI Director (prompt builder)
    → GPT-4.1 (structured output)
      → AI Director (response parser + validator)
        → Timeline Commands (addClip, setTrim, addText, applyFilter, setTransition, ...)
          → Timeline Model (state update)
```

The AI Director speaks in high-level commands:

```ts
type DirectorCommand =
	| { type: "add_clip"; trackIndex: number; mediaIndex: number; startMs: number; trim: { in: number; out: number } }
	| { type: "set_transition"; clipId: string; transition: string; durationMs: number }
	| { type: "add_text"; text: string; startMs: number; durationMs: number; preset: string; position: string }
	| { type: "apply_filter"; clipId: string; filterPreset: string }
	| { type: "add_audio"; source: string; startMs: number; trim?: { in: number; out: number } }
	| { type: "set_speed"; clipId: string; speed: number }
	| { type: "sync_to_beat"; audioTrackId: string; bpm: number };
```

This decouples AI prompt engineering from timeline implementation. Templates are also just saved command sequences.

### File Structure

```
src/lib/video/
├── timeline/
│   ├── types.ts              ← multi-track timeline model, clip types
│   ├── operations.ts         ← add/remove/move/split/trim clip operations
│   ├── keyframes.ts          ← keyframe interpolation engine
│   └── composer.ts           ← composite multi-track into preview frame order
├── effects/
│   ├── types.ts              ← EffectType, EffectInstance, param definitions
│   ├── filters.ts            ← FilterPreset definitions (15+ built-in)
│   ├── apply.ts              ← apply effects to canvas/encoding
│   └── lut.ts                ← LUT file loader (future: user-imported .cube files)
├── text/
│   ├── types.ts              ← TextClip, TextStyle, TextAnimation
│   ├── presets.ts            ← built-in text presets (lower third, title, end card)
│   └── render.ts             ← render text to canvas with animations
├── templates/
│   ├── types.ts              ← template schema (placeholder slots, structure)
│   ├── builtins.ts           ← 15-20 built-in templates
│   └── apply.ts              ← fill template with user media
├── director/
│   ├── types.ts              ← DirectorCommand union type
│   ├── promptBuilder.ts      ← build GPT-4.1 prompts from media inventory + user intent
│   ├── responseParser.ts     ← parse + validate AI response into commands
│   ├── executor.ts           ← apply command sequence to timeline model
│   └── sceneDetect.ts        ← analyze video for scene boundaries
└── beatSync.ts               ← existing (no changes needed)
```

---

## Build Phases

### Phase 1 — Foundation: Multi-Track + Effects Overhaul

**Goal:** Replace single-track with multi-track timeline, replace 4 hardcoded effects with extensible effect chain.

**Deliverables:**
- Multi-track timeline model (VideoTrack, AudioTrack, TextTrack, OverlayTrack)
- Refactor `useEditorState` to manage multi-track state
- Extensible `EffectInstance[]` per clip, replacing `ClipEffects`
- 20+ video effects: brightness, contrast, saturation, speed, blur, sharpen, vignette, color temperature, tint, hue rotate, exposure, highlights, shadows, directional blur, radial blur, grain, noise, glow, pixelate, posterize, chroma key, opacity
- 15 built-in filter presets (cinematic, vintage, film noir, golden hour, etc.)
- Update `TimelinePanel` to render multiple tracks with lane headers
- Update encoding pipeline to apply effect chains
- Update preview renderer for multi-track compositing
- Migrate existing projects: single track → `videoTracks[0]`
- Update encoding pipeline (`exportMux.ts`, `encodeQueue.ts`): effect chains must serialize to FFmpeg filter graphs; multi-track compositing uses FFmpeg overlay filters with z-order matching track index

**Definition of Done:**
- User can add multiple video tracks and layer clips
- User can stack effects per clip and toggle them on/off
- User can apply one-click filter presets
- All 60+ existing transitions still work
- Existing projects load without data loss
- Export produces correct output with layered tracks and effect chains

### Phase 2 — Audio + Text Layers

**Goal:** Audio track support and text overlay system with animation.

**Deliverables:**
- Audio track type: import WAV/MP3/OGG, waveform visualization on timeline
- Audio clip trimming, volume, fade in/out
- Beat Lab integration: "Import from Beat Lab" button loads a Beat Lab WAV export onto audio track
- Text overlay system: TextClip with full styling (font, size, color, stroke, shadow, background)
- 12 text animation types (fade, pop, typewriter, slide-*, bounce, blur-in, scale-up, rotate-in)
- Enter + exit animations per text clip
- 5 text presets: centered title, lower third left, lower third center, end card, chapter marker
- TextTrack rendering in timeline (shows text content inline)
- Text inspector panel in sidebar
- Keyframe animation engine for transform properties (position, scale, opacity, rotation)
- Keyframe visualization on timeline clips (diamond markers)
- Update preview renderer to composite text + audio

**Definition of Done:**
- User can import audio files and see waveforms on the timeline
- User can add text overlays with animated enter/exit
- User can keyframe position/scale/opacity on any clip
- Audio plays in sync with video in preview
- Export includes audio mixdown and text burn-in

### Phase 3 — Templates + Polish

**Goal:** Template system and UI polish pass.

**Deliverables:**
- Template schema: named placeholder slots (hero clip, b-roll, title text, audio), pre-set timeline structure with transitions/effects/text
- 15-20 built-in templates across categories:
  - Social (TikTok vertical, Instagram reel, YouTube short)
  - Music video (beat-synced cuts, lyric overlay, visualizer)
  - Vlog (intro + chapters + outro)
  - Product (showcase + features + CTA)
  - Cinematic (slow-mo + color grade + letterbox)
- Template browser panel with category tabs and preview thumbnails
- Template application: user selects template → drops media into slots → timeline auto-builds
- Sticker/overlay track: import PNG/GIF overlays, drag onto timeline, position/scale/animate
- UI polish: smoother timeline scrubbing, better track headers, drag-to-reorder tracks, minimap for long timelines
- Keyboard shortcut additions for new features (T for text, A for audio import)

**Definition of Done:**
- User can browse and apply templates
- Templates produce complete timelines with transitions, effects, and text
- User can add animated stickers/overlays
- Timeline feels responsive with 5+ tracks and 20+ clips

### Phase 4 — AI Director

**Goal:** AI-primary editing workflow — user describes a video, AI assembles it.

**Deliverables:**
- AI Director module: prompt builder, response parser, command executor
- Smart assembly: user provides natural language description + imported media inventory → AI returns a `DirectorCommand[]` sequence → executor builds the timeline
- AI actions (GPT-4.1 structured output, JSON schema per action):
  - `assemble_video` — full video assembly from description
  - `add_captions` — auto-caption with style selection
  - `apply_style` — pick filter + transitions + pacing to match a described mood
  - `suggest_cuts` — scene detection + cut point suggestions
  - `generate_text` — suggest title, lower thirds, end card text
  - `remix_edit` — re-edit an existing timeline with a new style/mood/pacing
- AI prompt bar redesign: full-width conversational input at top of editor, replaces current sidebar `AiAssemblyPanel`
- AI preview: show proposed changes before applying, accept/reject/regenerate
- Beat sync integration in AI: "sync cuts to the beat" uses existing `beatSync.ts`
- Auto-thumbnail: AI picks best frame → generates Image Lab thumbnail (cross-module)

**Definition of Done:**
- User can type "make a 30 second highlight reel with fast cuts" and get a complete timeline
- AI correctly uses all available tools: clips, transitions, text, filters, audio, beat sync
- User can preview AI changes before applying
- Every AI action maps to manual tools — free users can replicate any AI output by hand

### Phase 5 — Beat Lab Integration (unique differentiator)

**Goal:** Cross-module creative pipeline that no competitor has.

**Deliverables:**
- "Score this video" — analyze video mood/pacing, generate a Beat Lab project (tempo, kit, pattern suggestions)
- "Cut to the beat" — import Beat Lab track, AI re-edits video cuts to land on beat positions
- Beat-reactive effects: effects that pulse/change with beat intensity (glow on kick, zoom on snare)
- Round-trip workflow: Beat Lab → Video Studio → Image Lab (thumbnail) → export as content package (video + audio + thumbnail + caption file)
- Unified export dialog: one-click export of all assets for platform upload (YouTube, TikTok, Instagram dimensions + metadata)

**Definition of Done:**
- User can go from "I have some footage" to "here's a video with original music and a thumbnail" without leaving Atlas Studio
- The cross-module workflow is smoother than using 3 separate apps
- Beat-reactive effects visibly respond to audio in preview and export

---

## Testing Strategy

Each phase adds tests for:
- **Model tests:** timeline operations (add/remove/move/split), effect application, keyframe interpolation, template application, director command execution
- **Parser tests:** AI response validation, command parsing, edge cases (out-of-bounds indices, invalid effect types)
- **Integration tests:** multi-track compositing order, audio sync, text rendering, export pipeline with new features
- **Migration test:** existing single-track projects load correctly into multi-track model

---

## Out of Scope

- Real-time collaboration (future, not this overhaul)
- Mobile/web version (Electron desktop only)
- VST/plugin support for audio
- Motion tracking (computationally expensive, niche)
- 3D text/elements
- User-uploaded LUT files (future — built-in presets only for now)
- AI-generated video footage (Sora/Runway territory — we edit existing footage, not generate new)
