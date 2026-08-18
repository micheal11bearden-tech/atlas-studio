# Piano Roll Phase 2: Scale Lock + SoundFont Instrument Engine

## Overview

Upgrade the Beat Lab piano roll from a functional-but-basic note editor into a musically intelligent, great-sounding instrument. This phase fixes two fundamental problems: (1) the scale selector is cosmetic — it highlights rows but doesn't constrain note placement, and (2) melodic tracks sound like raw electric oscillators with no realistic instrument options.

## Goals

- Make scale selection actually constrain note input — users cannot play wrong notes when scale lock is on
- Provide a "scale-only" collapsed view that hides out-of-scale rows entirely
- Add a SoundFont-based instrument engine for realistic multi-sample playback (piano, strings, bass, etc.)
- Enable layering SoundFont instruments with the existing synth engine per track
- Make note preview (hover + draw) play through the actual selected instrument
- Add visual feedback for active/playing notes

## Non-Goals

- Phase 2 visual polish (velocity gradients, ghost notes, paint tool) — that's Phase 3
- MIDI input/output
- Custom sample import for instruments (existing per-track sample loading remains)
- VST/plugin support
- Automation lanes

---

## Architecture

### System Diagram

```
┌─────────────────────────────────────────────────────────┐
│  Piano Roll UI                                          │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │ Scale Lock  │  │ View Mode    │  │ Instrument    │  │
│  │ Toggle      │  │ Full/Scale   │  │ Picker        │  │
│  └──────┬──────┘  └──────┬───────┘  └───────┬───────┘  │
└─────────┼────────────────┼───────────────────┼──────────┘
          │                │                   │
          ▼                ▼                   ▼
┌──────────────────┐ ┌──────────────┐ ┌────────────────────┐
│ usePianoRoll.ts  │ │ pianoRoll    │ │ Track Audio Chain   │
│ (note CRUD with  │ │ Renderer.ts  │ │                    │
│  scale snapping) │ │ (collapsed   │ │  SF2 Layer ──┐     │
│                  │ │  row logic)  │ │              ├──→ Gain
│                  │ │              │ │  Synth Layer ┘     │
└──────────────────┘ └──────────────┘ └────────────────────┘
```

---

## 1. Scale Lock System

### State

Add to `usePianoRoll`:
```ts
scaleLock: boolean           // default: true when scale is non-null
scaleViewMode: "full" | "scale-only"  // default: "full"
```

Add to `useScale` (or pass through):
```ts
snapAllToScale(notes: PianoNote[]): PianoNote[]  // bulk snap utility
```

### Enforcement Points

| Operation | Behavior when `scaleLock = true` |
|-----------|----------------------------------|
| `addNote(pitch, ...)` | `pitch = snapToScale(pitch)` before inserting |
| `moveNotes(ids, deltaPitch, ...)` | After applying delta, snap each note's new pitch to nearest in-scale note |
| `paste(atTick)` | Snap each pasted note's pitch |
| `duplicateSelected()` | Snap each duplicate's pitch |
| Keyboard arrow up/down | Move to next/prev scale degree (skip non-scale pitches) |

### Scale-Only View Mode

When `scaleViewMode === "scale-only"`:

**Renderer changes (`pianoRollRenderer.ts`):**
- Compute visible rows as only scale-degree pitches across all octaves
- `pixelsPerSemitone` becomes `pixelsPerScaleRow` (same visual size, but each row = one scale degree)
- Piano keys column shows only in-scale notes
- Grid height = `scaleNotesPerOctave * octaveCount * pixelsPerScaleRow`

**Coordinate mapping:**
- New `pixelToScaleDegree(py, scrollY, pixelsPerRow, scaleNotes)` → returns MIDI pitch (maps row index to scale degree)
- New `scaleDegreeToPixel(midi, scrollY, pixelsPerRow, scaleNotes)` → returns Y position
- These replace `pixelToMidi` / midi-to-pixel when in scale-only mode

**Note rendering:**
- Notes render at their scale-degree row position
- Out-of-scale notes (placed before lock was enabled) render with a red/orange tint and a ⚠ indicator

### Toolbar UI

```
[🔒 Lock] [Full | Scale] [C] [Natural Minor ▾]  [Snap All ▾]
```

- Lock icon: toggles `scaleLock`
- Full/Scale: toggles `scaleViewMode`
- "Snap All": button that calls `snapAllToScale()` on current notes (with undo)

### Edge Cases

- **Scale changes with existing notes**: Don't auto-move notes. Highlight out-of-scale notes in orange. User can click "Snap All" to fix.
- **Scale lock OFF → user places out-of-scale note → lock ON**: Note stays. Highlighted as out-of-scale.
- **No scale selected**: Lock toggle disabled/hidden. View mode defaults to "full".
- **Pasting cross-scale content**: If clipboard has out-of-scale notes and lock is on, snap them on paste.

---

## 2. SoundFont Instrument Engine

### New Files

| File | Purpose |
|------|---------|
| `src/lib/audio/soundfont.ts` | `SoundFontPlayer` class — loads SF2, plays notes |
| `src/lib/audio/sf2Parser.ts` | Low-level SF2 binary parser (or wrap existing lib) |
| `src/lib/audio/instrumentBank.ts` | Per-track instrument assignment + mix ratio |
| `src/lib/audio/gmPrograms.ts` | General MIDI program number → name mapping |
| `src-electron/samples/soundfonts/` | Directory for bundled .sf2 file(s) |

### SoundFontPlayer Class

```ts
class SoundFontPlayer {
  constructor(ctx: AudioContext, dest: AudioNode)

  // Load a .sf2 file from ArrayBuffer
  async load(data: ArrayBuffer): Promise<void>

  // Select instrument program for a channel (0-15)
  setProgram(channel: number, bank: number, program: number): void

  // Note on/off with MIDI-style API
  noteOn(channel: number, note: number, velocity: number, time?: number): void
  noteOff(channel: number, note: number, time?: number): void

  // Convenience: trigger with fixed duration
  triggerNote(channel: number, note: number, velocity: number, duration: number, time?: number): void

  // State
  isLoaded(): boolean
  getLoadedPrograms(): { bank: number; program: number; name: string }[]
}
```

**Internal architecture:**
- Parse SF2 file to extract sample data, instrument zones, preset mappings
- For each `noteOn`: find the matching zone (by key + velocity range), create a BufferSource with the zone's sample
- Apply zone's tuning correction (root key, fine tuning) via `playbackRate`
- Apply zone's volume envelope (attack, decay, sustain, release) via gain scheduling
- Support loop points from the SF2 metadata (sustaining instruments like strings/pads)
- Voice management: max 32 simultaneous voices with oldest-note stealing

### SF2 Parser Strategy

**Decision: Custom minimal parser + our own playback logic.**

Rationale: SF2 is a RIFF format with a well-documented chunk structure. We only need a subset: preset headers, instrument zones (key + velocity ranges), sample data offsets, loop points, and tuning corrections. This is ~300-400 lines of TypeScript and gives us full control over voice management, gain staging, and integration with our existing audio graph. No external runtime dependency.

If the custom parser proves too complex during implementation, fallback to `@nicholasgasior/soundfont2` (TypeScript, MIT, parse-only) and write playback on top.

### Per-Track Instrument Assignment

Update `engine.ts` track channel:

```ts
interface TrackChannel {
  gain: GainNode;
  pan: StereoPannerNode;
  volume: number;
  muted: boolean;
  effects: EffectInstance[];
  effectConfigs: EffectConfig[];
  type: TrackType;
  synth: SynthEngine | null;
  // NEW:
  sfChannel: number;        // SF2 channel mapped to this track
  sfProgram: number;        // GM program number (0-127)
  sfBank: number;           // SF2 bank (usually 0)
  sfEnabled: boolean;       // whether SF2 layer is active
  synthEnabled: boolean;    // whether synth layer is active
  mixRatio: number;         // 0.0 = only SF2, 1.0 = only synth. Applied as gain multiplier: sfGain = (1 - mixRatio), synthGain = mixRatio
}
```

### Instrument Picker UI

New component in the bottom dock "Instrument" tab (or as a dropdown in TrackStrip):

```
┌─────────────────────────────────────────────┐
│ Track 9: Lead                               │
├─────────────────────────────────────────────┤
│ Instrument: [Grand Piano        ▾]         │
│ Category:   [Piano / Keys       ▾]         │
│                                             │
│ Layers:  [✓ Instrument] [✓ Synth]          │
│ Mix:     Inst ═══════●═══ Synth             │
│                                             │
│ Volume:  ═══════●══════  0.75               │
└─────────────────────────────────────────────┘
```

**General MIDI Program Categories:**
- Piano (0-7): Acoustic Grand, Bright Acoustic, Electric Grand, Honky-tonk, Rhodes, Chorus, Harpsichord, Clavinet
- Chromatic Percussion (8-15): Celesta, Glockenspiel, Music Box, Vibraphone, Marimba, Xylophone
- Organ (16-23): Hammond, Percussive, Rock, Church, Reed, Accordion, Harmonica, Tango
- Guitar (24-31): Nylon, Steel, Jazz, Clean Electric, Muted, Overdrive, Distortion
- Bass (32-39): Acoustic, Finger Electric, Pick, Fretless, Slap, Synth Bass 1/2
- Strings (40-55): Violin, Viola, Cello, Contrabass, Tremolo, Pizzicato, Harp, Timpani, String Ensemble, Synth Strings
- Brass (56-63): Trumpet, Trombone, Tuba, Muted Trumpet, French Horn, Brass Section, Synth Brass
- Reed (64-71): Soprano Sax, Alto Sax, Tenor Sax, Baritone Sax, Oboe, English Horn, Bassoon, Clarinet
- Pipe (72-79): Piccolo, Flute, Recorder, Pan Flute, Bottle Blow, Shakuhachi, Whistle, Ocarina
- Synth Lead (80-87): Square, Sawtooth, Calliope, Chiff, Charang, Voice, Fifths, Bass+Lead
- Synth Pad (88-95): New Age, Warm, Polysynth, Choir, Bowed, Metallic, Halo, Sweep
- Synth Effects (96-103): Rain, Soundtrack, Crystal, Atmosphere, Brightness, Goblins, Echoes, Sci-fi
- Ethnic (104-111): Sitar, Banjo, Shamisen, Koto, Kalimba, Bagpipe, Fiddle, Shanai
- Percussive (112-119): Tinkle Bell, Agogo, Steel Drums, Woodblock, Taiko, Melodic Tom, Synth Drum
- Sound Effects (120-127): Guitar Fret Noise, Breath, Seashore, Bird Tweet, Telephone, Helicopter, Applause, Gunshot

### Bundled SoundFont Selection

**Primary recommendation: MuseScore_General.sf2 (~34MB)**
- Excellent quality across all GM programs
- MIT licensed
- Good piano, strings, and brass especially
- Actively maintained

**Fallback: FluidR3_GM (~30MB)**
- Industry standard for open-source SF2
- Slightly older samples but well-proven

**Loading strategy:**
- SF2 file stored in `src-electron/samples/soundfonts/`
- Loaded lazily when Beat Lab is first opened (not at app start)
- Cached as decoded AudioBuffers after first parse (subsequent loads are instant)
- Loading indicator in UI while parsing: "Loading instruments..."

### Integration with Sequencer

Update `triggerSoundWithDuration()` in `drumSynth.ts`:

```ts
export function triggerSoundWithDuration(track, time, velocity, kitIndex, note, durationSec) {
  // Existing sample check
  if (hasSample(track)) { playSample(track, time, velocity, note); return; }

  const trackType = getTrackType(track);
  if (trackType === "melodic") {
    const ch = getTrackChannel(track);
    
    // SF2 layer
    if (ch.sfEnabled && soundFontPlayer?.isLoaded()) {
      soundFontPlayer.triggerNote(ch.sfChannel, note, velocity, durationSec, time);
    }
    
    // Synth layer
    if (ch.synthEnabled && ch.synth) {
      const synthVel = velocity * ch.mixRatio;
      ch.synth.triggerNote(note, synthVel, durationSec, time);
    }
    return;
  }

  // ... existing drum logic
}
```

---

## 3. Playback Visual Feedback

### Active Note Rendering

In `pianoRollRenderer.ts`, during the note drawing loop:

```ts
// Determine if note is currently being played
const noteStartTick = note.start;
const noteEndTick = note.start + note.duration;
const isActive = playheadTick >= noteStartTick && playheadTick < noteEndTick;

if (isActive) {
  // Brighter fill
  ctx.fillStyle = trackColorAlpha(trackIndex, 0.95);
  // Glow effect
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}
```

### Smooth Playhead Motion

Current problem: playhead jumps per step because `currentStep` is integer.

Fix: expose a continuous tick position from the sequencer:

```ts
// In Sequencer class, add:
getCurrentTickContinuous(): number {
  if (!this._playing) return -1;
  const ctx = getContext();
  const elapsed = ctx.currentTime - this._lastStepTime;
  const ticksPerStep = this._patternTicks / this._steps;
  const fractionalTick = this._step * ticksPerStep + (elapsed / stepDuration) * ticksPerStep;
  return fractionalTick;
}
```

The piano roll render loop uses `requestAnimationFrame` to poll this value for smooth 60fps playhead movement.

---

## 4. Note Preview Using Real Instrument

### Replace Hover Preview

Current (`PianoRoll.tsx` line 316-333): Creates a raw `OscillatorNode` with triangle wave.

New behavior:
```ts
function handleHoverPreview(py: number) {
  if (pr.editMode !== "draw") return;
  const rawMidi = pixelToMidi(py, scrollY, pixelsPerSemitone);
  const midi = (scale.scale && scaleLock) ? scale.snapToScale(rawMidi) : rawMidi;
  if (midi === lastPreviewRef.current || midi < 0 || midi > 127) return;
  lastPreviewRef.current = midi;
  
  // Play through actual track instrument
  triggerSoundWithDuration(trackIndex, undefined, 0.5, 0, midi, 0.15);
}
```

### Preview on Note Placement

When `addNote()` is called in draw mode, immediately trigger the note's sound:
```ts
// After addNote() in handlePointerDown:
triggerSoundWithDuration(trackIndex, undefined, note.velocity / 127, 0, note.pitch, 0.2);
```

---

## 5. Data Flow Summary

```
User selects scale "C Minor" + enables lock
  → useScale updates scaleNotes = [0, 2, 3, 5, 7, 8, 10]
  → usePianoRoll.scaleLock = true
  → Renderer highlights/collapses rows based on scaleViewMode
  → All note operations snap to scale

User selects instrument "Grand Piano" for Track 9
  → instrumentBank.setTrackProgram(9, 0, 0) // bank 0, program 0 = Acoustic Grand
  → engine track channel: sfProgram = 0, sfEnabled = true
  → Next noteOn for track 9 routes through SoundFontPlayer
  → Preview hover sounds like piano

Sequencer plays notes:
  → For each piano note in lookahead window:
    → triggerSoundWithDuration(track, time, vel, kit, pitch, duration)
    → Routes through SF2 + Synth layers based on track config
    → Renderer detects active notes via playheadTick, renders glow
```

---

## 6. File Changes Summary

| File | Change |
|------|--------|
| `src/hooks/usePianoRoll.ts` | Add `scaleLock`, `scaleViewMode`, snap enforcement in all mutations |
| `src/hooks/useScale.ts` | Add `snapAllToScale()` utility |
| `src/lib/beatlab/pianoRollRenderer.ts` | Scale-only view mode, active note glow, smooth playhead |
| `src/components/beatlab/PianoRoll.tsx` | Toolbar: lock toggle, view mode, instrument routing for preview |
| `src/lib/audio/soundfont.ts` | **NEW** — SoundFontPlayer class |
| `src/lib/audio/sf2Parser.ts` | **NEW** — SF2 binary format parser (or library wrapper) |
| `src/lib/audio/instrumentBank.ts` | **NEW** — per-track program assignment + mix management |
| `src/lib/audio/gmPrograms.ts` | **NEW** — GM program number/name/category mapping |
| `src/lib/audio/engine.ts` | Extend TrackChannel with SF2 fields, expose SF2 player |
| `src/lib/audio/drumSynth.ts` | Update `triggerSoundWithDuration` to route through SF2 |
| `src/lib/audio/sequencer.ts` | Add `getCurrentTickContinuous()` for smooth playhead |
| `src/components/beatlab/SynthEditor.tsx` | Add instrument picker + layer controls |
| `src-electron/samples/soundfonts/` | **NEW** — bundled .sf2 file |
| `src-electron/main.ts` | IPC handler to read SF2 file from disk |

---

## 7. Testing Strategy

- **Scale lock unit tests**: Verify all note operations snap correctly for every scale type
- **SF2 parser tests**: Load a test SF2, verify instrument zones, sample extraction
- **Instrument routing tests**: Verify triggerSound routes through correct layers based on config
- **Integration test**: Place notes with scale lock, play back, verify correct pitches output
- **Visual smoke test**: Open piano roll, enable scale-only mode, verify collapsed layout renders correctly

---

## 8. Performance Considerations

- **SF2 loading**: Parse in a Web Worker to avoid blocking UI thread (~1-2s for 34MB file)
- **Voice management**: Hard cap at 32 simultaneous SF2 voices with voice stealing
- **Render loop**: `requestAnimationFrame` for playhead; batch note re-renders only when notes array changes
- **Memory**: Decoded AudioBuffers for SF2 samples cached in memory (~50-80MB RAM when all instruments active). Acceptable for desktop Electron app.
- **Lazy loading**: Don't parse SF2 until Beat Lab is first opened. Show loading indicator.

---

## 9. Dependencies

| Dependency | Purpose | License |
|------------|---------|---------|
| Custom SF2 parser (no external dep) | SF2 file parsing | N/A (internal) |
| MuseScore_General.sf2 (bundled asset) | Instrument samples | MIT |

Fallback: `@nicholasgasior/soundfont2` (MIT) if custom parser scope grows beyond estimate.

---

## 10. Success Criteria

1. User selects "C Minor" + lock → can ONLY place notes on C, D, Eb, F, G, Ab, Bb
2. User enables "Scale Only" view → piano roll shows only 7 rows per octave (the scale degrees)
3. User selects "Grand Piano" for a track → notes sound like a real piano, not an oscillator
4. User layers piano + synth pad → both sound simultaneously with adjustable mix
5. Notes glow/flash as playhead crosses them during playback
6. Hovering in draw mode plays the actual instrument sound, not a triangle wave
7. All operations remain smooth at 60fps with 100+ notes on screen
