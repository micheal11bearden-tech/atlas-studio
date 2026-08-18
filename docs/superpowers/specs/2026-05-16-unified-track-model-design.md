# Unified Track Model — Design Spec

**Date:** 2026-05-16
**Status:** Approved
**Scope:** Beat Lab core architecture overhaul — remove hard-coded drum/melodic track split, enable dynamic tracks with per-track source and mode selection.

---

## Overview

Beat Lab currently uses a positional track model: tracks 0-7 are drums, tracks 8-15 are melodic. This spec replaces that with a unified model where every track is identical in structure and configurable at runtime. Any track can be rhythm or melody, using any sound source.

### Goals

- Remove the drum/melodic track split entirely
- Every track carries its own source (Sample, Synth, SoundFont, AI) and mode (Rhythm, Melody)
- Dynamic track count — users add/remove tracks freely
- Tracks are reorderable via drag-and-drop
- Genre-based Beat Starters replace the blank grid as default state
- Guided onboarding teaches features contextually
- Pattern bank evolves into a scene system

### Non-Goals

- Per-step parameter locks (Phase 5, separate spec)
- Real-time AI sound generation (placeholder only)
- Automation lanes
- MIDI I/O

---

## 1. Core Data Model

### TrackConfig

Defines what a track IS — its identity and sound configuration:

```ts
interface TrackConfig {
	id: string
	name: string
	mode: "rhythm" | "melody"
	source: "sample" | "synth" | "soundfont" | "ai"
	color: string

	// Source-specific config (one active based on `source`)
	synthPatch?: SynthPatch
	sampleRef?: SampleRef
	soundfontConfig?: SfConfig
	aiConfig?: AiSourceConfig
}
```

### SampleRef

Pointer to a loaded audio sample:

```ts
interface SampleRef {
	id: string
	name: string
	buffer: AudioBuffer | null
	category?: string  // "kick", "snare", "loop", etc.
}
```

### SamplePlayer

Handles playback of loaded audio buffers:

```ts
interface SamplePlayer {
	buffer: AudioBuffer | null
	play(dest: AudioNode, time: number, velocity: number, note?: number): void
}
```

When `note` is provided on a sample, it pitch-shifts relative to the sample's root note (for chromatic sample playback in melody mode). When omitted, plays at original pitch (rhythm mode).

### SfConfig

SoundFont instrument configuration:

```ts
interface SfConfig {
	bank: number
	program: number
	channel: number
}
```

### AiSourceConfig

Placeholder for future AI generation:

```ts
interface AiSourceConfig {
	prompt: string
	buffer: AudioBuffer | null
	generatedAt?: number
}
```

### TrackState

Complete runtime state for one track:

```ts
interface TrackState {
	config: TrackConfig
	control: TrackControl  // volume, pan, mute, solo
}
```

### TrackControl (unchanged)

```ts
interface TrackControl {
	volume: number   // 0-1
	pan: number      // -1 to 1
	muted: boolean
	solo: boolean
}
```

### Project State

Top-level state for Beat Lab:

```ts
interface BeatLabProject {
	tracks: TrackState[]
	scenes: Scene[]
	activeSceneIndex: number
	bpm: number
	swing: number
	masterVolume: number
}
```

---

## 2. Audio Engine

### Dynamic Channel Pool

Replace the fixed 16-channel array with a Map keyed by track ID:

```ts
class AudioEngine {
	private ctx: AudioContext
	private master: GainNode
	private channels: Map<string, TrackChannel>

	addChannel(trackId: string, config: TrackConfig): void
	removeChannel(trackId: string): void
	getChannel(trackId: string): TrackChannel | undefined
	setChannelVolume(trackId: string, volume: number): void
	setChannelPan(trackId: string, pan: number): void
	setChannelMuted(trackId: string, muted: boolean): void
	setChannelEffects(trackId: string, configs: EffectConfig[]): void
	setMasterVolume(volume: number): void
}
```

### TrackChannel

Per-track audio routing:

```ts
interface TrackChannel {
	id: string
	gain: GainNode
	pan: StereoPannerNode
	effects: EffectInstance[]
	synth: SynthEngine | null
	samplePlayer: SamplePlayer | null
	sfChannel: number | null
}
```

### Unified Trigger

Single function dispatches sound based on track source:

```ts
function triggerTrack(
	trackId: string,
	time: number,
	velocity: number,
	note?: number,
	duration?: number,
): void {
	const channel = engine.getChannel(trackId)
	const config = getTrackConfig(trackId)

	switch (config.source) {
		case "sample":
			playSample(channel, config.sampleRef, time, velocity, note)
			break
		case "synth":
			channel.synth.triggerNote(note ?? 60, velocity, duration ?? 0.3, time)
			break
		case "soundfont":
			sfPlayer.triggerNote(config.soundfontConfig.channel, note ?? 60, velocity, duration ?? 0.3, time)
			break
		case "ai":
			playAiBuffer(channel, config.aiConfig, time, velocity)
			break
	}
}
```

### Key Differences from Current Engine

| Current (`engine.ts`) | New (`audioEngine.ts`) |
|---|---|
| Fixed 16 channels at init | Channels created/destroyed dynamically |
| `getTrackDest(track: number)` | `getChannel(trackId: string)` |
| Track type determined by index | Track type carried in config |
| `InstrumentBank` manages SF mapping | SF config stored in `TrackConfig.soundfontConfig` |
| `ensureChannels()` pattern | Explicit `addChannel()`/`removeChannel()` |

---

## 3. Sequencer

### Pattern Storage (ID-based)

Patterns store data per track ID, not by positional index:

```ts
interface Scene {
	id: string
	name: string
	steps: 16 | 32 | 64
	trackData: Map<string, TrackPatternData>
	trackMutes: Map<string, boolean>
	color: string
}

interface TrackPatternData {
	grid: number[]          // velocity per step
	noteGrid: number[]      // pitch per step (rhythm: trigger note, melody: per-step pitch)
	pianoNotes: PianoNote[] // piano roll data (melody mode)
}
```

### Tick Loop

Iterates over active tracks by ID:

```ts
private tick() {
	const ctx = getContext()
	while (this.nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
		const step = this.step
		for (const [trackId, trackData] of this.activeScene.trackData) {
			if (this.mutedTracks.has(trackId)) continue
			const vel = trackData.grid[step] ?? 0
			if (vel > 0) {
				const note = trackData.noteGrid?.[step]
				triggerTrack(trackId, this.nextTime, vel / 127, note)
			}
		}
		// Piano roll note scheduling (same logic, iterated by ID)
		for (const [trackId, trackData] of this.activeScene.trackData) {
			if (this.mutedTracks.has(trackId)) continue
			for (const note of trackData.pianoNotes) {
				// ... schedule piano roll notes (unchanged logic)
			}
		}
		this.advance()
	}
}
```

### Dynamic Track Safety

- Adding a track mid-playback: sequencer picks up the new track data on next loop iteration
- Removing a track mid-playback: track ID no longer in scene map, safely skipped
- Reordering tracks: no effect on sequencer (operates by ID, not position)

---

## 4. Track Strip UI

### Layout Per Track

```
┌─────────────────────────────────────────────────────────────┐
│ ≡ │ ● │ "Track Name"    │ M  S │ ═══════○──── │ ────○──── │
│drg│clr│  (editable)     │mut sl│   volume     │    pan    │
├───┴───┴─────────────────┴──────┴──────────────┴───────────┤
│     [SMP] [SYN] [SF] [AI]     │     [RHYTHM] [MELODY]     │
│       source selector          │       mode toggle         │
└────────────────────────────────┴───────────────────────────┘
```

### Interactions

- **Drag handle (≡):** reorder tracks via drag-and-drop
- **Color dot (●):** click to open color picker
- **Name:** double-click to edit inline
- **M/S buttons:** mute/solo toggle
- **Volume slider:** horizontal, 0-100%
- **Pan knob:** -100L to 100R
- **Source selector:** 4 toggle buttons, active one highlighted. Switching source preserves pattern data.
- **Mode toggle:** 2 buttons. Switching mode changes step interpretation, preserves data.

### Track List Controls

- **"+ Add Track" button** at bottom of track list
- **Right-click track** → context menu: Delete, Duplicate, Copy, Paste, Rename
- **Delete confirmation** if track has pattern data

### Source-Specific Bottom Dock

When a track is selected, the bottom dock panel shows controls for that track's active source:

| Source | Bottom Dock Content |
|---|---|
| SMP | Sample browser, waveform preview, load/swap button |
| SYN | Synth editor (oscillators, filter, ADSR, LFO) — existing `SynthEditor` component |
| SF | SoundFont program picker (bank/program dropdowns, instrument list) |
| AI | Prompt text input, "Generate" button, loading state (placeholder) |

---

## 5. Beat Starters

### Genre Selection Modal

Shown on first open or "New Project":

```
┌──────────────────────────────────────────────────────┐
│              Pick a vibe to get started               │
│                                                      │
│   ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐   │
│   │  Trap  │  │ Lo-Fi  │  │ House  │  │Boom Bap│   │
│   │ 145bpm │  │  85bpm │  │ 128bpm │  │  90bpm │   │
│   └────────┘  └────────┘  └────────┘  └────────┘   │
│                                                      │
│   ┌────────┐  ┌────────┐                            │
│   │  R&B   │  │ Drill  │                            │
│   │  95bpm │  │ 140bpm │                            │
│   └────────┘  └────────┘                            │
│                                                      │
│                [ Start blank ]                        │
└──────────────────────────────────────────────────────┘
```

### BeatStarter Definition

```ts
interface BeatStarter {
	id: string
	name: string
	genre: string
	bpm: number
	swing: number
	tracks: TrackConfig[]
	pattern: Map<string, TrackPatternData>
	description: string
}
```

### Initial Starters (6 genres)

| Starter | BPM | Tracks |
|---|---|---|
| Dark Trap | 145 | Kick (smp), Snare (smp), Hi-Hat (smp), 808 Bass (syn/melody) |
| Lo-Fi Chill | 85 | Dusty Kick (smp), Snare (smp), Shaker (smp), Rhodes (sf/melody), Pad (syn/melody) |
| Classic House | 128 | Kick (smp), Clap (smp), Open Hat (smp), Closed Hat (smp), Bass (syn/melody) |
| Boom Bap | 90 | Kick (smp), Snare (smp), Hi-Hat (smp), Scratch (smp) |
| Smooth R&B | 95 | Kick (smp), Snare (smp), Hi-Hat (smp), Keys (sf/melody), Pad (syn/melody) |
| UK Drill | 140 | Kick (smp), Snare (smp), Hi-Hat (smp), Slide Bass (syn/melody), Perc (smp) |

### Starter Behavior

- Selecting a genre creates a new project with pre-configured tracks and a pattern already programmed
- "Start blank" creates a project with one empty track (source: synth, mode: rhythm)
- Starters can be re-loaded from a menu at any time ("Load Starter..." in toolbar)

---

## 6. Onboarding System

### Layer 1: Contextual Tooltips

Automatic, one-time tooltips that appear when a user first encounters a feature:

```ts
interface TooltipDef {
	id: string              // unique key for dismissal tracking
	target: string          // CSS selector for the element to point at
	message: string         // short explanation
	position: "top" | "bottom" | "left" | "right"
	trigger: "visible" | "first-interaction"  // when to show
}
```

**Tooltip behavior:**
- Stored dismissed IDs in `localStorage` as `Set<string>`
- Max 1 tooltip visible at a time
- Dismiss on: click tooltip, click target element, or after 6 seconds
- Never re-show once dismissed

**Initial tooltips:**

| ID | Trigger | Message |
|---|---|---|
| `track-source` | First track added | "Pick where your sound comes from — samples, synth, or SoundFont" |
| `track-mode` | First source selected | "Toggle between Rhythm (drum triggers) and Melody (pitched notes)" |
| `scene-bar` | First pattern duplicated | "Each scene is a full snapshot — build different sections here" |
| `piano-roll` | First melody track selected | "Switch to Piano Roll for longer melodies and chords" |
| `add-track` | After starter loads | "Add more tracks with the + button below" |

### Layer 2: Structured Lessons

Opt-in guided walkthroughs accessible via "Learn" button in toolbar:

```ts
interface Lesson {
	id: string
	title: string           // "Make Your First Beat"
	steps: LessonStep[]
}

interface LessonStep {
	highlight: string       // CSS selector to spotlight
	message: string         // instruction text
	waitFor: "click" | "action" | "next"  // what advances the step
	action?: string         // description of expected action
}
```

**Lesson behavior:**
- Dimmed overlay with spotlight cutout on highlighted element
- Instruction panel at bottom with message + "Next" / "Skip" buttons
- Progress indicator (step 3 of 8)
- Can exit anytime — progress saved to localStorage
- Replayable from lesson menu

**Initial lessons (3):**

1. **"Make Your First Beat"** — Load a starter, toggle steps on/off, adjust velocity, hit play
2. **"Switching Sounds"** — Change source on a track, browse synth presets, load a sample
3. **"Building Sections"** — Duplicate a scene, modify the pattern, use chain mode to play both

---

## 7. Scene System

### Scene Definition

Evolves the existing pattern bank into a full scene system:

```ts
interface Scene {
	id: string
	name: string
	steps: 16 | 32 | 64
	trackData: Map<string, TrackPatternData>
	trackMutes: Map<string, boolean>
	color: string
}
```

### What a Scene Captures

- Pattern data for every track (velocity grid, note grid, piano roll notes)
- Per-track mute states (e.g., mute the lead in the verse, unmute in the chorus)

### What a Scene Does NOT Capture

- Track configs (source, synth patch, sample) — these are project-global
- Mixer state (volume, pan) — these are project-global
- Effects chains — these are project-global

### Scene Bar UI

```
┌───────────────────────────────────────────────────────────────┐
│ Scenes: [A: Intro] [B: Verse] [C: Drop] [+]                  │
│          ▲active                                              │
│ [Copy] [Paste] [↺ Auto-advance] [⛓ Chain]                     │
└───────────────────────────────────────────────────────────────┘
```

### Scene Interactions

- **Click scene** — switch to it (queued to next bar boundary if playing)
- **Double-click** — rename inline
- **Right-click** — context menu: Rename, Duplicate, Delete, Set Color
- **Drag** — reorder scenes
- **[+] button** — add new empty scene
- **Copy/Paste** — copy scene data, paste into another slot
- **Auto-advance (↺)** — cycle through scenes each loop
- **Chain mode (⛓)** — play all scenes in order, then stop (or loop)

### Arrangement Integration

The existing `ArrangementView` becomes the "Song" view:
- Scenes are dragged into an arrangement timeline
- Each slot = one scene reference + bar count
- Arrangement = `{ sceneId: string, bars: number }[]`

---

## 8. File & Component Architecture

### New Files

| File | Purpose |
|---|---|
| `src/lib/audio/trackConfig.ts` | TrackConfig, TrackState, SampleRef, SfConfig types |
| `src/lib/audio/audioEngine.ts` | Dynamic channel pool engine |
| `src/lib/audio/samplePresets.ts` | Drum kit sounds as loadable SampleRef presets |
| `src/lib/beatlab/starters.ts` | Beat Starter definitions (6 genres) |
| `src/lib/beatlab/onboarding.ts` | Tooltip + lesson definitions |
| `src/components/beatlab/TrackSourceSelector.tsx` | SMP/SYN/SF/AI toggle buttons |
| `src/components/beatlab/TrackModeToggle.tsx` | RHYTHM/MELODY toggle |
| `src/components/beatlab/StarterPicker.tsx` | Genre selection modal |
| `src/components/beatlab/OnboardingTooltip.tsx` | Tooltip popover component |
| `src/components/beatlab/LessonOverlay.tsx` | Guided lesson spotlight UI |
| `src/components/beatlab/SceneBar.tsx` | Scene bank strip (replaces PatternBank) |

### Refactored Files

| File | Changes |
|---|---|
| `src/hooks/useBeatLab.ts` | Dynamic `TrackState[]`, scenes, add/remove/reorder tracks |
| `src/lib/audio/sequencer.ts` | Iterate by track ID, accept Scene data |
| `src/lib/audio/drumSynth.ts` | Kit sounds become SampleRef preset packs |
| `src/components/beatlab/StepSequencer.tsx` | Render dynamic track list, respect per-track mode |
| `src/components/beatlab/TrackStrip.tsx` | Add source/mode selectors, drag handle, editable name |
| `src/components/beatlab/CenterView.tsx` | Use `track.mode` instead of `MELODIC_TRACKS.has()` |
| `src/screens/BeatLabScreen.tsx` | Wire up new components, starter flow, onboarding |

### Deleted/Replaced

| File | Reason |
|---|---|
| `src/lib/audio/engine.ts` | Replaced by `audioEngine.ts` |
| `src/lib/audio/instrumentBank.ts` | Merged into TrackConfig + audioEngine |
| `src/lib/audio/notes.ts` (partially) | `MELODIC_TRACKS` and `DEFAULT_TRACK_NOTES` removed. `noteToFreq`, `freqToNote`, `noteName` stay. |

### Unchanged

| File | Reason |
|---|---|
| `src/lib/audio/synth.ts` | SynthEngine class works as-is |
| `src/lib/audio/synthPresets.ts` | Presets stay, loaded via TrackConfig |
| `src/lib/audio/effects/*` | Effect system unchanged |
| `src/lib/audio/soundfont.ts` | SoundFont player unchanged |
| `src/lib/audio/sampleBank.ts` | Sample loading unchanged |
| `src/components/beatlab/PianoRoll.tsx` | Receives track by ID instead of index |
| `src/components/beatlab/SynthEditor.tsx` | Unchanged |
| `src/components/beatlab/EffectChainPanel.tsx` | Unchanged |
| `src/components/beatlab/Knob.tsx` | Unchanged |

---

## 9. Migration Strategy

**Clean break** — no backward compatibility with old format.

- Old preset patterns (4 on the Floor, Trap, Boom Bap, Reggaeton) are rebuilt as Beat Starters
- No migration code for old `BeatPattern` format
- This is a pre-launch product with no external users

---

## 10. Success Criteria

The unified track model is complete when:

1. A user can add a new track, choose any source and mode, and hear sound
2. Tracks can be freely reordered, added, and removed
3. A track in rhythm mode triggers on/off; switching to melody mode shows per-step pitch
4. The synth editor, sample browser, and SoundFont picker all work per-track
5. Beat Starters load a full multi-track project with sound playing immediately
6. Scenes capture and restore full pattern state across all tracks
7. First-run tooltips appear and dismiss correctly
8. At least one structured lesson ("Make Your First Beat") is playable end-to-end
