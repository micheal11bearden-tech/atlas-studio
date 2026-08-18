# Beat Lab Phase 7: Piano Roll + Layout Overhaul

## Overview

Transform Beat Lab from a step sequencer with basic note picking into a full piano-roll-based DAW with a professional zone-based layout. This phase bundles two tightly coupled features: (1) a full-featured piano roll editor that replaces the per-step note picker for melodic tracks, and (2) a layout overhaul that introduces resizable panel zones and a switchable center view to host both the step sequencer and the piano roll.

## Goals

- Enable composing melodies and chord progressions with variable note lengths, velocities, and proper pitch resolution
- Provide scale awareness and chord helpers so users can write in key without music theory expertise
- Restructure the UI into a professional DAW layout with resizable zones
- Maintain full backward compatibility with existing step sequencer workflows for percussion tracks

## Non-Goals

- Floating/dockable panels (future phase — resizable splits first)
- Automation lanes
- Send/return channels
- Sound browser / sample library panel
- Synth engine / instrument editor
- MIDI input/output

---

## Architecture

### Layout Zones

```
┌─────────────────────────────────────────────────┐
│  Transport Bar                                  │
├────────┬───────────────────────────┬────────────┤
│        │                           │            │
│ Track  │   Center View             │  Pads /    │
│ List   │   (Step Seq ↔ Piano Roll) │  Kit       │
│        │                           │  Selector  │
│        │                           │            │
├────────┴───────────────────────────┴────────────┤
│  Bottom Dock (FX Chain | Instrument | Arrange)  │
└─────────────────────────────────────────────────┘
```

**Zone behavior:**
- Transport bar: fixed height, not resizable
- Left panel (track list): resizable width, draggable right edge, min 120px / max 300px
- Center view: fills remaining horizontal space
- Right panel (pads): resizable width, draggable left edge, min 140px / max 280px
- Bottom dock: resizable height, draggable top edge, min 80px / max 50% viewport, collapsible to tab bar only

### ResizableSplit Component

Custom `<ResizableSplit>` component (no external dependency). Handles:
- Horizontal and vertical split orientations
- Mouse and touch drag on divider elements
- Min/max constraints per panel
- `pointer-events: none` on children during drag (prevents canvas/iframe stealing events)
- `requestAnimationFrame` batching for smooth resize
- Persist sizes to localStorage keyed by panel ID
- Collapse threshold: dragging a panel below its minimum snaps it shut

**File:** `src/components/beatlab/ResizableSplit.tsx`

### Center View Switching

The center panel hosts a switchable view:
- **Step Sequencer** — existing `StepSequencer` component (percussion tracks 0–7)
- **Piano Roll** — new `PianoRoll` component (melodic tracks 8–14)

**Auto-switch logic:** When the user selects a track in the track list:
- Percussion track (0–7, 15) → show Step Sequencer
- Melodic track (8–14) → show Piano Roll

Track 15 (Misc) defaults to percussion since it has no pitched synth. If the user loads a melodic sample onto it in a future phase, this can be revisited.

**Manual override:** A toggle button in the center view toolbar (`Steps | Piano Roll`) lets the user force either view regardless of track type. When Step Sequencer is forced on a melodic track, it shows that track's step grid as usual (useful for quick rhythmic patterns on melodic instruments).

**State:** `centerView: 'auto' | 'steps' | 'pianoroll'` in BeatLab state. Default `'auto'`.

### Bottom Dock Tabs

Three tabs in the bottom dock:
1. **FX Chain** — existing `EffectChainPanel` (already built)
2. **Instrument** — placeholder for future synth engine phase (shows "Coming soon" for now)
3. **Arrange** — existing `ArrangementView` (already built)

Active tab stored in state. Collapse/expand toggle on the right side of the tab bar.

---

## Piano Roll Data Model

### PianoNote

```typescript
interface PianoNote {
	id: string;           // unique ID (crypto.randomUUID()) for selection/manipulation
	pitch: number;        // MIDI note number (0–127)
	start: number;        // start position in ticks
	duration: number;     // length in ticks
	velocity: number;     // 0–127
	glide?: boolean;      // portamento to next note on same pitch or adjacent
}
```

### Tick Resolution

- **480 ticks per quarter note (PPQ)** — MIDI standard
- At 32 steps per pattern (8 beats), one pattern = 3840 ticks
- At 16 steps, one pattern = 1920 ticks
- Tick-to-pixel mapping is zoom-dependent

### Storage

Each pattern stores piano roll data per track:

```typescript
interface Pattern {
	name: string;
	grid: boolean[][];          // existing step sequencer grid (percussion)
	noteGrid: number[][];       // existing per-step MIDI note (kept for backward compat)
	pianoNotes: PianoNote[][];  // pianoNotes[trackIndex] = PianoNote[] (new)
}
```

### Migration

On pattern load, if `pianoNotes` is empty but `noteGrid` has data for melodic tracks, convert:

```
noteGrid[track][step] = midiNote
→ pianoNotes[track].push({
	id: nanoid(),
	pitch: midiNote,
	start: step * (480 * 4 / stepCount),  // ticks per step
	duration: 480 * 4 / stepCount,         // one step length
	velocity: 100
})
```

After migration, `noteGrid` for melodic tracks is no longer authoritative — `pianoNotes` is the source of truth. `noteGrid` remains authoritative for percussion tracks.

---

## Piano Roll Editor

### Grid Rendering

- **Canvas-based** for performance (potentially hundreds of notes + grid lines)
- Piano keys column on the left (fixed width ~40px): white keys wider, black keys narrower, C notes labeled
- Horizontal grid rows: one per semitone, octave boundaries emphasized
- Vertical grid lines: beat lines (solid), subdivision lines (dotted), bar lines (thicker)
- **Scale highlighting:** in-key rows get a subtle tint (e.g., `rgba(0, 120, 212, 0.03)`)
- Note bars rendered in track color with rounded corners, pitch label inside

### Zoom and Scroll

- Horizontal zoom: Ctrl+scroll changes ticks-per-pixel (zoom in/out on time axis)
- Vertical zoom: Ctrl+Shift+scroll changes pixels-per-semitone
- Scroll: standard scroll for both axes, middle-click drag for panning
- Zoom level persisted per session (not per pattern)

### Editing Modes

**Draw mode (pencil icon):**
- Click on empty grid → place note at snapped position, default 1-beat duration
- Click-drag horizontally → create note with custom length
- Click on existing note → delete it
- Cursor shows pencil icon

**Select mode (pointer icon):**
- Click note → select it (blue highlight border)
- Shift+click → add to selection
- Click empty space and drag → marquee selection (selects all notes in rectangle)
- Drag selected note(s) → move (snap to grid)
- Drag right edge of note → resize duration
- Drag left edge of note → resize start + duration (note stays at same end point)
- Delete/Backspace → delete selected notes
- Ctrl+drag → duplicate selected notes
- Right-click → context menu: Cut, Copy, Paste, Duplicate, Select All, Delete

**Keyboard shortcuts (when piano roll is focused):**
- `B` — toggle Draw/Select mode
- `Ctrl+A` — select all notes in current track
- `Ctrl+C/X/V` — copy/cut/paste
- `Ctrl+D` — duplicate selection
- `Delete` — delete selection
- `Arrow keys` — nudge selected notes (left/right by snap value, up/down by semitone)
- `Ctrl+Arrow up/down` — transpose selection by octave

### Snap to Grid

Snap values: 1/1, 1/2, 1/4, 1/8, 1/16, 1/32, Triplet variants, None (free). Dropdown in toolbar. Default: 1/16.

Snap applies to:
- Note placement (start position)
- Note resize (duration snaps to grid)
- Note movement (both axes snap)

### Note Preview on Hover

When hovering over a grid cell in Draw mode, play a short preview of the pitch at low volume through the track's synth/sample engine. Debounced to 100ms to prevent audio spam.

### Velocity Lane

- Horizontal bar chart below the piano roll grid (height ~48-64px)
- One vertical bar per note, positioned at note's start, width proportional to note duration
- Bar height = velocity / 127 × lane height
- Drag bar top edge to adjust velocity
- Color matches track color, opacity scales with velocity
- Toggle visibility via a "Vel" button in piano roll toolbar

### Glide / Portamento

- Toggle per note via right-click context menu → "Enable Glide"
- Gliding notes show a diagonal line connecting to the next note on the same track
- Engine implementation: ramp oscillator frequency from current note to next note over a short window (~50ms, configurable later)

---

## Scale System

### Scale Presets

15 built-in scales:

| Name | Intervals |
|------|-----------|
| Major (Ionian) | W-W-H-W-W-W-H |
| Natural Minor (Aeolian) | W-H-W-W-H-W-W |
| Harmonic Minor | W-H-W-W-H-WH-H |
| Melodic Minor | W-H-W-W-W-W-H |
| Dorian | W-H-W-W-W-H-W |
| Phrygian | H-W-W-W-H-W-W |
| Lydian | W-W-W-H-W-W-H |
| Mixolydian | W-W-H-W-W-H-W |
| Locrian | H-W-W-H-W-W-W |
| Major Pentatonic | W-W-WH-W-WH |
| Minor Pentatonic | WH-W-W-WH-W |
| Blues | WH-W-H-H-WH-W |
| Whole Tone | W-W-W-W-W-W |
| Diminished (HW) | H-W-H-W-H-W-H-W |
| Chromatic | all semitones |

### Scale UI

- Dropdown in piano roll toolbar: `Root: [C▾]  Scale: [Minor▾]`
- Selecting a scale highlights in-key rows on the grid
- "None" option disables highlighting

### Chord Snap

- When **Shift+click** in Draw mode, the placed note's pitch snaps to the nearest in-scale pitch
- Visual indicator: notes placed with chord snap show a small "♫" badge

### Chord Helper

- Collapsible bar directly above the piano roll grid (below the toolbar, above the keys/canvas)
- Shows diatonic chords for the selected scale: I, ii, iii, IV, V, vi, vii°
- Each chord displayed as a button with its name and notes (e.g., "Cm: C-E♭-G")
- Click → preview the chord (play all notes simultaneously for 500ms)
- Drag onto grid → place chord as a group of notes at the drop position

---

## Visual Upgrades

### Per-Track Colors

16 distinct colors assigned to tracks:

```
Track 0  (Kick):    #e74c3c (red)
Track 1  (Snare):   #e67e22 (orange)
Track 2  (Hi-Hat):  #f1c40f (yellow)
Track 3  (Clap):    #2ecc71 (green)
Track 4  (Perc 1):  #3498db (blue)
Track 5  (Perc 2):  #e91e8c (pink)
Track 6  (Perc 3):  #f39c12 (amber)
Track 7  (Fill):    #1abc9c (teal)
Track 8  (Bass):    #9b59b6 (purple)
Track 9  (Lead):    #00bcd4 (cyan)
Track 10 (Pad):     #ff5722 (deep orange)
Track 11 (Keys):    #66bb6a (light green)
Track 12 (Pluck):   #ab47bc (violet)
Track 13 (String):  #ff8a65 (peach)
Track 14 (Bell):    #4dd0e1 (light cyan)
Track 15 (Misc):    #78909c (blue grey)
```

Applied to: track list left border, pad backgrounds, note bars in piano roll, velocity bars, step sequencer active steps.

### Track List

- Left border accent in track color
- Colored LED indicator (small circle)
- Track name
- Mute (M) / Solo (S) buttons
- Click to select track (highlights row, switches center view)
- Percussion / Melodic separator line

### Pads

- Pad background tinted with track color (low opacity)
- Border in track color
- Keyboard shortcut label inside

---

## Component Breakdown

### New Components

| Component | File | Purpose |
|-----------|------|---------|
| `ResizableSplit` | `src/components/beatlab/ResizableSplit.tsx` | Draggable divider between two children |
| `PianoRoll` | `src/components/beatlab/PianoRoll.tsx` | Main piano roll editor (canvas + overlays) |
| `PianoKeys` | `src/components/beatlab/PianoKeys.tsx` | Left-side piano keyboard column |
| `VelocityLane` | `src/components/beatlab/VelocityLane.tsx` | Velocity bar chart below piano roll |
| `ScaleSelector` | `src/components/beatlab/ScaleSelector.tsx` | Root + scale dropdown |
| `ChordHelper` | `src/components/beatlab/ChordHelper.tsx` | Diatonic chord buttons with preview/drag |
| `BottomDock` | `src/components/beatlab/BottomDock.tsx` | Tabbed container for FX/Instrument/Arrange |
| `CenterView` | `src/components/beatlab/CenterView.tsx` | Switcher between StepSequencer and PianoRoll |

### New Hooks

| Hook | File | Purpose |
|------|------|---------|
| `usePianoRoll` | `src/hooks/usePianoRoll.ts` | Note CRUD, selection state, clipboard, undo/redo |
| `useScale` | `src/hooks/useScale.ts` | Scale state, in-key pitch checking, chord generation |

### New Library Modules

| Module | File | Purpose |
|--------|------|---------|
| `scales` | `src/lib/audio/scales.ts` | Scale definitions, interval math, chord formulas |
| `ticks` | `src/lib/audio/ticks.ts` | Tick ↔ beat ↔ step conversion, snap quantization |
| `pianoRollRenderer` | `src/lib/beatlab/pianoRollRenderer.ts` | Canvas rendering logic for the piano roll grid |

### Modified Components

| Component | Changes |
|-----------|---------|
| `BeatLabScreen` | Replace flat layout with ResizableSplit zones + CenterView + BottomDock |
| `TrackStrip` | Add per-track colors, click-to-select behavior, percussion/melodic separator |
| `StepSequencer` | Add per-track colored step buttons |
| `PadGrid` | Color pads by track color |
| `useBeatLab` | Add `pianoNotes` to pattern state, migration logic, center view state |
| `engine.ts` | Support playing PianoNote[] with variable timing/duration/glide |
| `sequencer.ts` | Schedule notes from PianoNote[] using tick timing |

---

## Data Flow

### Playback (Piano Roll Notes)

```
sequencer tick
  → convert current tick position to time
  → scan pianoNotes[track] for notes where start <= tick < start + duration
  → for newly triggered notes: engine.triggerNote(track, pitch, velocity, duration)
  → for glide notes: engine.glideNote(track, fromPitch, toPitch, glideTime)
  → for ended notes: engine.releaseNote(track)
```

### Editing

```
user interaction (click/drag on canvas)
  → PianoRoll detects action based on mode (draw/select)
  → calls usePianoRoll mutation (addNote / moveNotes / resizeNote / deleteNotes)
  → usePianoRoll pushes undo snapshot, updates pianoNotes state
  → PianoRoll re-renders canvas
  → if playing, sequencer picks up changes on next tick
```

### Migration

```
pattern loaded from storage
  → check: pianoNotes[track] empty but noteGrid[track] has data?
  → yes: convert noteGrid entries → PianoNote objects
  → store converted pianoNotes
  → noteGrid for melodic tracks becomes stale (ignored)
```

---

## Error Handling

- **Canvas resize:** Debounce to 100ms, redraw on ResizeObserver callback
- **Note overlap:** Allow overlapping notes (DAW standard). No collision detection needed.
- **Empty scale selection:** Default to chromatic (all notes highlighted = no highlighting)
- **Tick overflow:** Pattern length is bounded by step count × ticks per step. Notes dragged past pattern end get clamped.
- **Migration failure:** If noteGrid conversion produces invalid data, fall back to empty pianoNotes for that track (no crash)

---

## Testing Strategy

- **Unit tests:** `scales.ts` (interval math, chord generation), `ticks.ts` (tick conversions, snap quantization), `PianoNote` CRUD operations in `usePianoRoll`
- **Integration tests:** Migration from noteGrid → pianoNotes, sequencer playback of PianoNote data
- **Manual testing:** Piano roll interactions (draw, select, resize, move, delete), scale highlighting, chord helper preview, resizable splits, view auto-switching
