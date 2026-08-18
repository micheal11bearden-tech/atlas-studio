# Beat Lab Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the Beat Lab from a drum machine into a capable music production tool with pitched sounds, effects chains, pattern arrangement, automation, audio export, and sample import — all styled with a modular patching aesthetic.

**Architecture:** Six phases build incrementally: (1) note system + pitched sounds, (2) effects chain audio engine, (3) modular effects UI with knobs and cables, (4) pattern arrangement timeline, (5) audio export via OfflineAudioContext, (6) sample import via AudioBuffer. Each phase produces working, testable software. Audio engine changes are pure logic with unit tests; UI changes are React+Tailwind components wired to hooks.

**Tech Stack:** React 19, TypeScript, Tailwind CSS 4, Web Audio API, Vitest, Electron 41

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `src/lib/audio/notes.ts` | MIDI note ↔ frequency conversion, note names, scale helpers |
| `src/lib/audio/notes.test.ts` | Unit tests for note utilities |
| `src/lib/audio/effects.ts` | Effect node factories: filter, delay, reverb, distortion, compressor |
| `src/lib/audio/effects.test.ts` | Unit tests for effect parameter logic (non-AudioContext) |
| `src/lib/audio/sampleBank.ts` | AudioBuffer loading, storage, and playback for imported samples |
| `src/lib/audio/offlineRender.ts` | OfflineAudioContext rendering to WAV |
| `src/hooks/useEffectsChain.ts` | Per-track effect configuration state management |
| `src/hooks/useArrangement.ts` | Pattern arrangement timeline state (blocks, playback order) |
| `src/components/beatlab/Knob.tsx` | SVG rotary knob with drag interaction |
| `src/components/beatlab/NoteSelector.tsx` | Note picker popup for melodic step editing |
| `src/components/beatlab/EffectModule.tsx` | Single effect module panel with knobs |
| `src/components/beatlab/EffectChainPanel.tsx` | Full track effects chain with cable SVGs |
| `src/components/beatlab/ArrangementView.tsx` | Horizontal pattern arrangement timeline |
| `src/components/beatlab/AutomationLane.tsx` | Drawable parameter automation curve |
| `src/components/beatlab/ExportDialog.tsx` | Audio export progress dialog |

### Modified Files
| File | Changes |
|------|---------|
| `src/lib/audio/drumSynth.ts` | Extend `SoundFn` type with optional `note` param; add pitched sound factories for tracks 8-15 |
| `src/lib/audio/sequencer.ts` | Pass note data when triggering sounds; add arrangement playback mode |
| `src/lib/audio/engine.ts` | Add per-track effect chain insertion between gain and pan nodes |
| `src/hooks/useBeatLab.ts` | Add noteGrid state, wire effects/arrangement hooks, sample bank integration |
| `src/screens/BeatLabScreen.tsx` | Add effects panel toggle, arrangement view toggle, export button, sample import |
| `src/components/beatlab/StepSequencer.tsx` | Show note indicators on melodic tracks; right-click for note picker |

---

## Phase 1: Note System & Pitched Sounds

### Task 1: Note Utility Module

**Files:**
- Create: `src/lib/audio/notes.ts`
- Test: `src/lib/audio/notes.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// src/lib/audio/notes.test.ts
import { describe, it, expect } from "vitest";
import { noteToFreq, freqToNote, noteName, NOTE_NAMES } from "./notes";

describe("noteToFreq", () => {
	it("converts A4 (MIDI 69) to 440 Hz", () => {
		expect(noteToFreq(69)).toBeCloseTo(440, 2);
	});

	it("converts C4 (MIDI 60) to ~261.63 Hz", () => {
		expect(noteToFreq(60)).toBeCloseTo(261.63, 1);
	});

	it("converts C2 (MIDI 36) to ~65.41 Hz", () => {
		expect(noteToFreq(36)).toBeCloseTo(65.41, 1);
	});

	it("handles octave doubling: note+12 = 2x frequency", () => {
		const f1 = noteToFreq(60);
		const f2 = noteToFreq(72);
		expect(f2).toBeCloseTo(f1 * 2, 2);
	});
});

describe("freqToNote", () => {
	it("converts 440 Hz to MIDI 69", () => {
		expect(freqToNote(440)).toBe(69);
	});

	it("rounds to nearest MIDI note", () => {
		expect(freqToNote(442)).toBe(69);
	});
});

describe("noteName", () => {
	it("returns C4 for MIDI 60", () => {
		expect(noteName(60)).toBe("C4");
	});

	it("returns A4 for MIDI 69", () => {
		expect(noteName(69)).toBe("A4");
	});

	it("returns C#2 for MIDI 37", () => {
		expect(noteName(37)).toBe("C#2");
	});
});

describe("NOTE_NAMES", () => {
	it("has 12 entries", () => {
		expect(NOTE_NAMES).toHaveLength(12);
	});

	it("starts with C", () => {
		expect(NOTE_NAMES[0]).toBe("C");
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/notes.test.ts`
Expected: FAIL — module `./notes` not found

- [ ] **Step 3: Implement the notes module**

```typescript
// src/lib/audio/notes.ts
export const NOTE_NAMES = [
	"C", "C#", "D", "D#", "E", "F",
	"F#", "G", "G#", "A", "A#", "B",
] as const;

export function noteToFreq(note: number): number {
	return 440 * Math.pow(2, (note - 69) / 12);
}

export function freqToNote(freq: number): number {
	return Math.round(12 * Math.log2(freq / 440) + 69);
}

export function noteName(note: number): string {
	const name = NOTE_NAMES[note % 12];
	const octave = Math.floor(note / 12) - 1;
	return `${name}${octave}`;
}

export const DEFAULT_TRACK_NOTES: number[] = [
	36, 38, 42, 39,  // Kick=C2, Snare=D2, Hat=F#2, Clap=D#2
	43, 49, 51, 56,  // Tom=G2, Crash=C#3, Ride=D#3, G#3
	36, 60, 60, 60,  // Bass=C2, Lead=C4, Pad=C4, FX=C4
	60, 60, 60, 60,  // Vocal=C4, Stab=C4, Arp=C4, Fill=C4
];

export const MELODIC_TRACKS = new Set([8, 9, 10, 11, 12, 13, 14, 15]);
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/notes.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/notes.ts src/lib/audio/notes.test.ts
git commit -m "feat(beatlab): add MIDI note utility module with frequency conversion"
```

---

### Task 2: Extend SoundFn for Pitch

**Files:**
- Modify: `src/lib/audio/drumSynth.ts`

- [ ] **Step 1: Update SoundFn type signature**

In `src/lib/audio/drumSynth.ts`, change line 5:

```typescript
// Old:
type SoundFn = (ctx: AudioContext, dest: AudioNode, time: number, vel: number) => void;

// New:
type SoundFn = (ctx: AudioContext, dest: AudioNode, time: number, vel: number, note?: number) => void;
```

- [ ] **Step 2: Add pitched oscillator factory**

Add after the existing factory functions (after `noiseSweep`, around line 187):

```typescript
import { noteToFreq } from "./notes";

function pitchedOsc(wave: OscillatorType, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel, note = 60) => {
		const freq = noteToFreq(note);
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.value = freq;
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

function pitchedFiltered(wave: OscillatorType, filterType: BiquadFilterType, filterRatio: number, filterQ: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel, note = 60) => {
		const freq = noteToFreq(note);
		const osc = ctx.createOscillator();
		const f = ctx.createBiquadFilter();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.value = freq;
		f.type = filterType;
		f.frequency.setValueAtTime(freq * filterRatio, time);
		f.frequency.exponentialRampToValueAtTime(Math.max(freq * 0.5, 1), time + decay * 0.8);
		f.Q.value = filterQ;
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(f).connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

function pitchedPad(wave: OscillatorType, detuneCents: number, attack: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel, note = 60) => {
		const freq = noteToFreq(note);
		const g = ctx.createGain();
		g.gain.setValueAtTime(0, time);
		g.gain.linearRampToValueAtTime(baseGain * vel, time + attack);
		g.gain.linearRampToValueAtTime(0, time + decay);
		g.connect(dest);
		for (const detune of [0, detuneCents, -detuneCents]) {
			const osc = ctx.createOscillator();
			osc.type = wave;
			osc.frequency.value = freq;
			osc.detune.value = detune;
			osc.connect(g);
			osc.start(time);
			osc.stop(time + decay + 0.01);
		}
	};
}
```

- [ ] **Step 3: Replace fixed-pitch sounds with pitched versions in kit808 (tracks 8-15)**

Replace tracks 8-15 in the `kit808` sounds array:

```typescript
// Old tracks 8-15:
// oscHit("triangle", 55, 55, 0.01, 0.3, 0.6),                           // Bass
// filteredOsc("sawtooth", 220, "lowpass", 3000, 500, 1, 0.25, 0.3),      // Lead
// multiOsc("sine", [220, 222], 0.1, 0.6, 0.2),                          // Pad
// noiseSweep(500, 8000, 5, 0.35, 0.3),                                   // FX
// filteredOsc("sawtooth", 150, "bandpass", 800, 800, 5, 0.3, 0.3),       // Vocal
// multiOsc("square", [261, 329, 392], 0.005, 0.1, 0.25),                 // Stab
// rapidHits("sine", [523, 659, 784, 1047], 0.04, 0.08, 0.2),             // Arp
// noiseBurst(4, 0.03, 3000, 0.05, 0.3, 0.05),                            // Fill

// New pitched tracks 8-15:
pitchedOsc("triangle", 0.3, 0.6),                                   // Bass
pitchedFiltered("sawtooth", "lowpass", 8, 1, 0.25, 0.3),            // Lead
pitchedPad("sine", 3, 0.1, 0.6, 0.2),                               // Pad
noiseSweep(500, 8000, 5, 0.35, 0.3),                                // FX (stays unpitched)
pitchedFiltered("sawtooth", "bandpass", 4, 5, 0.3, 0.3),            // Vocal
pitchedOsc("square", 0.1, 0.25),                                    // Stab
pitchedOsc("sine", 0.08, 0.2),                                      // Arp
noiseBurst(4, 0.03, 3000, 0.05, 0.3, 0.05),                        // Fill (stays unpitched)
```

Apply the same pattern to kitTrap, kitLoFi, kitAcoustic, kitElectronic — replace their tracks 8-15 with pitched equivalents using appropriate wave types and parameters per kit.

- [ ] **Step 4: Update triggerSound to pass note**

```typescript
// Old:
export function triggerSound(
	track: number,
	time?: number,
	velocity: number = 1,
	kitIndex: number = 0,
) {
	const ctx = getContext();
	const t = time ?? ctx.currentTime;
	const dest = getTrackDest(track);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, dest, t, velocity);
}

// New:
export function triggerSound(
	track: number,
	time?: number,
	velocity: number = 1,
	kitIndex: number = 0,
	note?: number,
) {
	const ctx = getContext();
	const t = time ?? ctx.currentTime;
	const dest = getTrackDest(track);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, dest, t, velocity, note);
}
```

- [ ] **Step 5: Run existing tests to verify nothing breaks**

Run: `npx vitest run`
Expected: All existing tests PASS (drum sounds still work, just ignore the new optional param)

- [ ] **Step 6: Commit**

```bash
git add src/lib/audio/drumSynth.ts
git commit -m "feat(beatlab): add pitched sound factories and note parameter to triggerSound"
```

---

### Task 3: Note Grid in Sequencer & Hook

**Files:**
- Modify: `src/lib/audio/sequencer.ts`
- Modify: `src/hooks/useBeatLab.ts`

- [ ] **Step 1: Add note grid to Sequencer class**

In `src/lib/audio/sequencer.ts`, add a `_notePattern` field and update the tick method:

```typescript
// Add field after _pattern declaration:
private _notePattern: number[][] = [];

// Add in constructor after _pattern init:
this._notePattern = Sequencer.emptyPattern(this._steps);

// Add methods:
setNotePattern(pattern: number[][]) {
	this._notePattern = pattern;
}

// Update tick() — change the triggerSound call:
// Old:
triggerSound(t, this._nextTime, vel / 127, this._kitIndex);

// New:
const note = this._notePattern[t]?.[step] ?? 0;
triggerSound(t, this._nextTime, vel / 127, this._kitIndex, note || undefined);
```

- [ ] **Step 2: Add noteGrid state to useBeatLab**

In `src/hooks/useBeatLab.ts`, add parallel note grid state:

```typescript
import { DEFAULT_TRACK_NOTES, MELODIC_TRACKS } from "../lib/audio/notes";

// Inside useBeatLab(), after grid-related state:
function emptyNoteGrid(steps: number): number[][] {
	return Array.from({ length: TRACKS }, (_, t) =>
		new Array<number>(steps).fill(DEFAULT_TRACK_NOTES[t] ?? 60)
	);
}

// Add state:
const [noteGrids, setNoteGrids] = useState<number[][][]>(() =>
	[emptyNoteGrid(16)]
);

const noteGrid = noteGrids[activePatternIndex] ?? emptyNoteGrid(stepCount);

// Add setNote callback:
const setNote = useCallback((track: number, step: number, note: number) => {
	pushUndo();
	setNoteGrids((prev) => {
		const next = [...prev];
		const grid = (next[activePatternIndex] ?? emptyNoteGrid(stepCount)).map(r => [...r]);
		grid[track][step] = note;
		next[activePatternIndex] = grid;
		return next;
	});
}, [activePatternIndex, stepCount, pushUndo]);
```

- [ ] **Step 3: Sync noteGrid to sequencer**

Add to the useEffect that syncs sequencer state:

```typescript
// In the existing useEffect([bpm, swing, kitIndex, grid]):
useEffect(() => {
	const seq = seqRef.current;
	if (!seq) return;
	seq.bpm = bpm;
	seq.swing = swing;
	seq.kitIndex = kitIndex;
	seq.setPattern(cloneGrid(grid));
	seq.setNotePattern(cloneGrid(noteGrid)); // ADD THIS
}, [bpm, swing, kitIndex, grid, noteGrid]); // ADD noteGrid to deps
```

- [ ] **Step 4: Expose noteGrid and setNote in the return object**

```typescript
return {
	// ... existing returns ...
	noteGrid,
	setNote,
};
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run`
Expected: All PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/audio/sequencer.ts src/hooks/useBeatLab.ts
git commit -m "feat(beatlab): add note grid state and sequencer pitch support"
```

---

### Task 4: NoteSelector Component

**Files:**
- Create: `src/components/beatlab/NoteSelector.tsx`

- [ ] **Step 1: Build the NoteSelector popup**

```tsx
// src/components/beatlab/NoteSelector.tsx
import { useCallback, useEffect, useRef } from "react";
import { NOTE_NAMES, noteName } from "../../lib/audio/notes";

interface Props {
	note: number;
	onChange: (note: number) => void;
	onClose: () => void;
	position: { x: number; y: number };
}

const OCTAVES = [2, 3, 4, 5, 6];

export function NoteSelector({ note, onChange, onClose, position }: Props) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		function handleClick(e: MouseEvent) {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				onClose();
			}
		}
		document.addEventListener("pointerdown", handleClick);
		return () => document.removeEventListener("pointerdown", handleClick);
	}, [onClose]);

	const handleSelect = useCallback((noteValue: number) => {
		onChange(noteValue);
		onClose();
	}, [onChange, onClose]);

	const currentOctave = Math.floor(note / 12) - 1;
	const currentPitch = note % 12;

	return (
		<div
			ref={ref}
			className="fixed z-50 rounded-lg border shadow-xl p-2 min-w-[200px]"
			style={{
				left: position.x,
				top: position.y,
				background: "var(--color-panel-elevated)",
				borderColor: "var(--color-border)",
			}}
		>
			<div className="flex items-center justify-between mb-2 px-1">
				<span className="text-[10px] font-semibold uppercase tracking-wider"
					style={{ color: "var(--color-text-muted)" }}>
					Note
				</span>
				<span className="text-xs font-bold" style={{ color: "var(--color-brand)" }}>
					{noteName(note)}
				</span>
			</div>

			{/* Piano keys layout */}
			<div className="grid gap-px" style={{ gridTemplateColumns: `repeat(12, 1fr)` }}>
				{NOTE_NAMES.map((name, pitchIndex) => (
					<div key={name} className="flex flex-col gap-px">
						{OCTAVES.map((oct) => {
							const midiNote = (oct + 1) * 12 + pitchIndex;
							const isActive = midiNote === note;
							const isSharp = name.includes("#");
							return (
								<button
									key={oct}
									onClick={() => handleSelect(midiNote)}
									className={[
										"px-0.5 py-1 text-[8px] font-semibold rounded-sm transition-colors cursor-pointer",
										isActive
											? "text-white"
											: isSharp
												? "text-text-muted hover:text-text-primary"
												: "text-text-secondary hover:text-text-primary",
									].join(" ")}
									style={{
										background: isActive
											? "var(--color-accent)"
											: isSharp
												? "rgba(30, 30, 30, 0.8)"
												: "var(--color-card)",
									}}
								>
									{oct === currentOctave && pitchIndex === currentPitch
										? noteName(midiNote)
										: `${name}${oct}`}
								</button>
							);
						})}
					</div>
				))}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/NoteSelector.tsx
git commit -m "feat(beatlab): add NoteSelector popup component for pitch selection"
```

---

### Task 5: Wire Pitch into StepSequencer

**Files:**
- Modify: `src/components/beatlab/StepSequencer.tsx`
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Add note display and right-click handler to StepSequencer**

Update StepSequencer Props interface:

```typescript
// Add to Props:
noteGrid?: number[][];
onSetNote?: (track: number, step: number, note: number) => void;
```

Import the NoteSelector and notes module:

```typescript
import { useState } from "react"; // add useState
import { NoteSelector } from "./NoteSelector";
import { MELODIC_TRACKS, noteName } from "../../lib/audio/notes";
```

Inside the StepSequencer component, add note selector state:

```typescript
const [noteTarget, setNoteTarget] = useState<{
	track: number;
	step: number;
	x: number;
	y: number;
} | null>(null);
```

Add a context menu handler for melodic tracks:

```typescript
const handleContextMenu = useCallback((track: number, step: number, e: React.MouseEvent) => {
	if (!MELODIC_TRACKS.has(track) || !onSetNote) return;
	e.preventDefault();
	const vel = grid[track]?.[step] ?? 0;
	if (vel === 0) {
		onToggleStep(track, step);
	}
	setNoteTarget({ track, step, x: e.clientX, y: e.clientY });
}, [grid, onToggleStep, onSetNote]);
```

On each step button, add `onContextMenu`:

```typescript
onContextMenu={(e) => handleContextMenu(t, s, e)}
```

Inside the step button, after the velocity fill div, add a note label for melodic tracks:

```typescript
{active && MELODIC_TRACKS.has(t) && noteGrid?.[t]?.[s] && (
	<span className="absolute inset-0 flex items-center justify-center text-[7px] font-bold text-white/80 pointer-events-none z-10">
		{noteName(noteGrid[t][s]).replace(/\d/, "")}
	</span>
)}
```

At the end of the component return, before the closing `</div>`, render the NoteSelector:

```typescript
{noteTarget && onSetNote && (
	<NoteSelector
		note={noteGrid?.[noteTarget.track]?.[noteTarget.step] ?? 60}
		onChange={(n) => onSetNote(noteTarget.track, noteTarget.step, n)}
		onClose={() => setNoteTarget(null)}
		position={{ x: noteTarget.x, y: noteTarget.y }}
	/>
)}
```

- [ ] **Step 2: Pass noteGrid and setNote from BeatLabScreen**

In `src/screens/BeatLabScreen.tsx`, update the StepSequencer usage:

```tsx
<StepSequencer
	grid={lab.grid}
	stepCount={lab.stepCount}
	currentStep={lab.currentStep}
	onToggleStep={lab.toggleStep}
	onSetVelocity={lab.setVelocity}
	onClearTrack={lab.clearTrack}
	onCopyTrack={lab.copyTrack}
	onPasteTrack={lab.pasteTrack}
	hasClipboard={lab.clipboard !== null}
	noteGrid={lab.noteGrid}
	onSetNote={lab.setNote}
/>
```

- [ ] **Step 3: Run dev server and verify**

Run: `npm run dev`
Verify: Right-clicking a melodic track step (Bass, Lead, Pad, etc.) opens the note picker. Selecting a note changes the pitch on playback.

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/StepSequencer.tsx src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): wire pitch selection into step sequencer with right-click note picker"
```

---

## Phase 2: Effects Chain Engine

### Task 6: Effect Node Factories

**Files:**
- Create: `src/lib/audio/effects.ts`
- Test: `src/lib/audio/effects.test.ts`

- [ ] **Step 1: Write failing tests for effect config validation**

```typescript
// src/lib/audio/effects.test.ts
import { describe, it, expect } from "vitest";
import {
	EFFECT_TYPES,
	defaultParams,
	clampParams,
	type EffectType,
} from "./effects";

describe("EFFECT_TYPES", () => {
	it("contains all five effect types", () => {
		expect(EFFECT_TYPES).toEqual(["filter", "delay", "reverb", "distortion", "compressor"]);
	});
});

describe("defaultParams", () => {
	it("returns frequency + Q + type index for filter", () => {
		const p = defaultParams("filter");
		expect(p).toEqual({ frequency: 2000, Q: 1, type: 0 });
	});

	it("returns time + feedback + mix for delay", () => {
		const p = defaultParams("delay");
		expect(p).toEqual({ time: 0.25, feedback: 0.3, mix: 0.3 });
	});

	it("returns decay + mix for reverb", () => {
		const p = defaultParams("reverb");
		expect(p).toEqual({ decay: 1.5, mix: 0.25 });
	});

	it("returns amount + mix for distortion", () => {
		const p = defaultParams("distortion");
		expect(p).toEqual({ amount: 0.5, mix: 0.5 });
	});

	it("returns threshold + ratio + attack + release for compressor", () => {
		const p = defaultParams("compressor");
		expect(p).toEqual({ threshold: -24, ratio: 4, attack: 0.003, release: 0.25 });
	});
});

describe("clampParams", () => {
	it("clamps filter frequency to 20-20000", () => {
		const p = clampParams("filter", { frequency: 50000, Q: 1, type: 0 });
		expect(p.frequency).toBe(20000);
	});

	it("clamps delay feedback to 0-0.95", () => {
		const p = clampParams("delay", { time: 0.25, feedback: 1.5, mix: 0.3 });
		expect(p.feedback).toBe(0.95);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/effects.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement effects module**

```typescript
// src/lib/audio/effects.ts

export const EFFECT_TYPES = ["filter", "delay", "reverb", "distortion", "compressor"] as const;
export type EffectType = (typeof EFFECT_TYPES)[number];

export interface EffectConfig {
	type: EffectType;
	enabled: boolean;
	params: Record<string, number>;
}

export interface EffectInstance {
	input: AudioNode;
	output: AudioNode;
	update: (params: Record<string, number>) => void;
	dispose: () => void;
}

// ── Default parameters per effect type ────────────────────

const DEFAULTS: Record<EffectType, Record<string, number>> = {
	filter:     { frequency: 2000, Q: 1, type: 0 },
	delay:      { time: 0.25, feedback: 0.3, mix: 0.3 },
	reverb:     { decay: 1.5, mix: 0.25 },
	distortion: { amount: 0.5, mix: 0.5 },
	compressor: { threshold: -24, ratio: 4, attack: 0.003, release: 0.25 },
};

export function defaultParams(type: EffectType): Record<string, number> {
	return { ...DEFAULTS[type] };
}

// ── Parameter ranges ──────────────────────────────────────

const RANGES: Record<EffectType, Record<string, [number, number]>> = {
	filter:     { frequency: [20, 20000], Q: [0.1, 20], type: [0, 3] },
	delay:      { time: [0.01, 2], feedback: [0, 0.95], mix: [0, 1] },
	reverb:     { decay: [0.1, 10], mix: [0, 1] },
	distortion: { amount: [0, 1], mix: [0, 1] },
	compressor: { threshold: [-60, 0], ratio: [1, 20], attack: [0, 1], release: [0.01, 1] },
};

export function clampParams(type: EffectType, params: Record<string, number>): Record<string, number> {
	const ranges = RANGES[type];
	const result: Record<string, number> = {};
	for (const [key, value] of Object.entries(params)) {
		const range = ranges[key];
		result[key] = range ? Math.max(range[0], Math.min(range[1], value)) : value;
	}
	return result;
}

export function getParamRange(type: EffectType, param: string): [number, number] {
	return RANGES[type]?.[param] ?? [0, 1];
}

// ── Filter type names ─────────────────────────────────────

const FILTER_TYPES: BiquadFilterType[] = ["lowpass", "highpass", "bandpass", "notch"];

// ── Factory functions (create AudioNode graphs) ───────────

export function createEffect(ctx: AudioContext, config: EffectConfig): EffectInstance {
	switch (config.type) {
		case "filter":     return createFilter(ctx, config.params);
		case "delay":      return createDelay(ctx, config.params);
		case "reverb":     return createReverb(ctx, config.params);
		case "distortion": return createDistortion(ctx, config.params);
		case "compressor": return createCompressor(ctx, config.params);
	}
}

function createFilter(ctx: AudioContext, params: Record<string, number>): EffectInstance {
	const filter = ctx.createBiquadFilter();
	filter.type = FILTER_TYPES[params.type ?? 0] ?? "lowpass";
	filter.frequency.value = params.frequency ?? 2000;
	filter.Q.value = params.Q ?? 1;

	return {
		input: filter,
		output: filter,
		update(p) {
			if (p.type !== undefined) filter.type = FILTER_TYPES[p.type] ?? "lowpass";
			if (p.frequency !== undefined) filter.frequency.value = p.frequency;
			if (p.Q !== undefined) filter.Q.value = p.Q;
		},
		dispose() { filter.disconnect(); },
	};
}

function createDelay(ctx: AudioContext, params: Record<string, number>): EffectInstance {
	const input = ctx.createGain();
	const output = ctx.createGain();
	const dry = ctx.createGain();
	const wet = ctx.createGain();
	const delay = ctx.createDelay(2);
	const feedback = ctx.createGain();

	delay.delayTime.value = params.time ?? 0.25;
	feedback.gain.value = params.feedback ?? 0.3;
	dry.gain.value = 1 - (params.mix ?? 0.3);
	wet.gain.value = params.mix ?? 0.3;

	input.connect(dry).connect(output);
	input.connect(delay).connect(wet).connect(output);
	delay.connect(feedback).connect(delay);

	return {
		input,
		output,
		update(p) {
			if (p.time !== undefined) delay.delayTime.value = p.time;
			if (p.feedback !== undefined) feedback.gain.value = p.feedback;
			if (p.mix !== undefined) { dry.gain.value = 1 - p.mix; wet.gain.value = p.mix; }
		},
		dispose() {
			[input, output, dry, wet, delay, feedback].forEach(n => n.disconnect());
		},
	};
}

function createReverb(ctx: AudioContext, params: Record<string, number>): EffectInstance {
	const input = ctx.createGain();
	const output = ctx.createGain();
	const dry = ctx.createGain();
	const wet = ctx.createGain();
	const convolver = ctx.createConvolver();

	const decay = params.decay ?? 1.5;
	const length = ctx.sampleRate * decay;
	const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
	for (let ch = 0; ch < 2; ch++) {
		const data = impulse.getChannelData(ch);
		for (let i = 0; i < length; i++) {
			data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
		}
	}
	convolver.buffer = impulse;

	dry.gain.value = 1 - (params.mix ?? 0.25);
	wet.gain.value = params.mix ?? 0.25;

	input.connect(dry).connect(output);
	input.connect(convolver).connect(wet).connect(output);

	return {
		input,
		output,
		update(p) {
			if (p.mix !== undefined) { dry.gain.value = 1 - p.mix; wet.gain.value = p.mix; }
			// decay changes require rebuilding the impulse — skip for real-time updates
		},
		dispose() {
			[input, output, dry, wet, convolver].forEach(n => n.disconnect());
		},
	};
}

function createDistortion(ctx: AudioContext, params: Record<string, number>): EffectInstance {
	const input = ctx.createGain();
	const output = ctx.createGain();
	const dry = ctx.createGain();
	const wet = ctx.createGain();
	const shaper = ctx.createWaveShaper();

	function makeCurve(amount: number): Float32Array {
		const samples = 44100;
		const curve = new Float32Array(samples);
		const k = amount * 100;
		for (let i = 0; i < samples; i++) {
			const x = (i * 2) / samples - 1;
			curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
		}
		return curve;
	}

	shaper.curve = makeCurve(params.amount ?? 0.5);
	shaper.oversample = "4x";
	dry.gain.value = 1 - (params.mix ?? 0.5);
	wet.gain.value = params.mix ?? 0.5;

	input.connect(dry).connect(output);
	input.connect(shaper).connect(wet).connect(output);

	return {
		input,
		output,
		update(p) {
			if (p.amount !== undefined) shaper.curve = makeCurve(p.amount);
			if (p.mix !== undefined) { dry.gain.value = 1 - p.mix; wet.gain.value = p.mix; }
		},
		dispose() {
			[input, output, dry, wet, shaper].forEach(n => n.disconnect());
		},
	};
}

function createCompressor(ctx: AudioContext, params: Record<string, number>): EffectInstance {
	const comp = ctx.createDynamicsCompressor();
	comp.threshold.value = params.threshold ?? -24;
	comp.ratio.value = params.ratio ?? 4;
	comp.attack.value = params.attack ?? 0.003;
	comp.release.value = params.release ?? 0.25;

	return {
		input: comp,
		output: comp,
		update(p) {
			if (p.threshold !== undefined) comp.threshold.value = p.threshold;
			if (p.ratio !== undefined) comp.ratio.value = p.ratio;
			if (p.attack !== undefined) comp.attack.value = p.attack;
			if (p.release !== undefined) comp.release.value = p.release;
		},
		dispose() { comp.disconnect(); },
	};
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/audio/effects.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/effects.ts src/lib/audio/effects.test.ts
git commit -m "feat(beatlab): add audio effect factories with filter, delay, reverb, distortion, compressor"
```

---

### Task 7: Effect Chain in Audio Engine

**Files:**
- Modify: `src/lib/audio/engine.ts`

- [ ] **Step 1: Extend TrackChannel with effects chain**

```typescript
import { createEffect, type EffectConfig, type EffectInstance } from "./effects";

// Update TrackChannel interface:
interface TrackChannel {
	gain: GainNode;
	pan: StereoPannerNode;
	volume: number;
	muted: boolean;
	effects: EffectInstance[];
	effectConfigs: EffectConfig[];
}

// Update ensureChannels to init empty effects:
channels.push({ gain, pan, volume: 1, muted: false, effects: [], effectConfigs: [] });
```

- [ ] **Step 2: Add setTrackEffects function**

```typescript
export function setTrackEffects(track: number, configs: EffectConfig[]) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	const ctx = getContext();
	const master = getMaster();

	// Dispose old effects
	for (const fx of ch.effects) fx.dispose();

	// Disconnect existing chain
	ch.gain.disconnect();
	ch.pan.disconnect();

	// Create new effect instances
	const enabled = configs.filter(c => c.enabled);
	ch.effects = enabled.map(c => createEffect(ctx, c));
	ch.effectConfigs = configs;

	// Rebuild chain: gain → [effects] → pan → master
	let prev: AudioNode = ch.gain;
	for (const fx of ch.effects) {
		prev.connect(fx.input);
		prev = fx.output;
	}
	prev.connect(ch.pan);
	ch.pan.connect(master);
}

export function updateTrackEffect(track: number, effectIndex: number, params: Record<string, number>) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	const enabledIndex = ch.effectConfigs
		.filter(c => c.enabled)
		.findIndex((_, i) => i === effectIndex);
	ch.effects[enabledIndex]?.update(params);
}
```

- [ ] **Step 3: Run tests**

Run: `npx vitest run`
Expected: All PASS

- [ ] **Step 4: Commit**

```bash
git add src/lib/audio/engine.ts
git commit -m "feat(beatlab): add per-track effect chain to audio engine"
```

---

### Task 8: Effects State Hook

**Files:**
- Create: `src/hooks/useEffectsChain.ts`

- [ ] **Step 1: Implement the effects chain state hook**

```typescript
// src/hooks/useEffectsChain.ts
import { useState, useCallback, useEffect } from "react";
import { setTrackEffects, updateTrackEffect } from "../lib/audio/engine";
import { defaultParams, clampParams, EFFECT_TYPES, type EffectConfig, type EffectType } from "../lib/audio/effects";

const TRACKS = 16;

function emptyChains(): EffectConfig[][] {
	return Array.from({ length: TRACKS }, () => []);
}

export function useEffectsChain() {
	const [chains, setChains] = useState<EffectConfig[][]>(emptyChains);
	const [selectedTrack, setSelectedTrack] = useState<number | null>(null);

	// Sync to audio engine whenever chains change
	useEffect(() => {
		for (let t = 0; t < TRACKS; t++) {
			setTrackEffects(t, chains[t]);
		}
	}, [chains]);

	const addEffect = useCallback((track: number, type: EffectType) => {
		setChains(prev => {
			const next = prev.map(c => [...c]);
			next[track].push({
				type,
				enabled: true,
				params: defaultParams(type),
			});
			return next;
		});
	}, []);

	const removeEffect = useCallback((track: number, index: number) => {
		setChains(prev => {
			const next = prev.map(c => [...c]);
			next[track].splice(index, 1);
			return next;
		});
	}, []);

	const toggleEffect = useCallback((track: number, index: number) => {
		setChains(prev => {
			const next = prev.map(c => [...c]);
			next[track][index] = {
				...next[track][index],
				enabled: !next[track][index].enabled,
			};
			return next;
		});
	}, []);

	const setParam = useCallback((track: number, index: number, param: string, value: number) => {
		setChains(prev => {
			const next = prev.map(c => [...c]);
			const fx = next[track][index];
			const newParams = clampParams(fx.type, { ...fx.params, [param]: value });
			next[track][index] = { ...fx, params: newParams };
			return next;
		});
		// Also update live audio node
		updateTrackEffect(track, index, { [param]: value });
	}, []);

	return {
		chains,
		selectedTrack,
		setSelectedTrack,
		addEffect,
		removeEffect,
		toggleEffect,
		setParam,
		effectTypes: EFFECT_TYPES,
	};
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useEffectsChain.ts
git commit -m "feat(beatlab): add useEffectsChain hook for per-track effect state management"
```

---

## Phase 3: Modular Effects UI

### Task 9: Knob Component

**Files:**
- Create: `src/components/beatlab/Knob.tsx`

- [ ] **Step 1: Build the SVG rotary knob**

```tsx
// src/components/beatlab/Knob.tsx
import { useCallback, useRef } from "react";

interface Props {
	value: number;
	min: number;
	max: number;
	label: string;
	onChange: (value: number) => void;
	size?: number;
	color?: string;
}

export function Knob({ value, min, max, label, onChange, size = 36, color = "var(--color-brand)" }: Props) {
	const dragging = useRef<{ startY: number; startVal: number } | null>(null);

	const pct = (value - min) / (max - min);
	const angle = -135 + pct * 270;
	const r = size / 2 - 4;
	const cx = size / 2;
	const cy = size / 2;

	// Arc path for the track
	const arcStart = -135 * (Math.PI / 180);
	const arcEnd = (angle) * (Math.PI / 180);
	const arcTrackEnd = 135 * (Math.PI / 180);

	function polarToCart(a: number) {
		return { x: cx + r * Math.cos(a - Math.PI / 2), y: cy + r * Math.sin(a - Math.PI / 2) };
	}

	const trackStart = polarToCart(arcStart);
	const trackEnd = polarToCart(arcTrackEnd);
	const valEnd = polarToCart(arcEnd);

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		dragging.current = { startY: e.clientY, startVal: value };
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
	}, [value]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (!dragging.current) return;
		const dy = dragging.current.startY - e.clientY;
		const range = max - min;
		const sensitivity = range / 100;
		const newVal = Math.max(min, Math.min(max, dragging.current.startVal + dy * sensitivity));
		onChange(newVal);
	}, [min, max, onChange]);

	const handlePointerUp = useCallback(() => {
		dragging.current = null;
	}, []);

	const handleDoubleClick = useCallback(() => {
		const defaultVal = min + (max - min) / 2;
		onChange(defaultVal);
	}, [min, max, onChange]);

	const displayValue = max >= 100
		? Math.round(value).toString()
		: value >= 10
			? value.toFixed(1)
			: value.toFixed(2);

	return (
		<div className="flex flex-col items-center gap-0.5 select-none">
			<svg
				width={size}
				height={size}
				className="cursor-ns-resize"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onDoubleClick={handleDoubleClick}
			>
				{/* Background circle */}
				<circle cx={cx} cy={cy} r={r + 1} fill="var(--color-card)" stroke="var(--color-border)" strokeWidth={1} />

				{/* Track arc (gray) */}
				<path
					d={`M ${trackStart.x} ${trackStart.y} A ${r} ${r} 0 1 1 ${trackEnd.x} ${trackEnd.y}`}
					fill="none"
					stroke="var(--color-border)"
					strokeWidth={2}
					strokeLinecap="round"
				/>

				{/* Value arc (colored) */}
				{pct > 0.01 && (
					<path
						d={`M ${trackStart.x} ${trackStart.y} A ${r} ${r} 0 ${pct > 0.5 ? 1 : 0} 1 ${valEnd.x} ${valEnd.y}`}
						fill="none"
						stroke={color}
						strokeWidth={2}
						strokeLinecap="round"
					/>
				)}

				{/* Indicator dot */}
				<circle cx={valEnd.x} cy={valEnd.y} r={2.5} fill={color} />
			</svg>

			<span className="text-[8px] font-mono" style={{ color: "var(--color-text-muted)" }}>
				{displayValue}
			</span>
			<span className="text-[7px] uppercase tracking-wider" style={{ color: "var(--color-text-tertiary)" }}>
				{label}
			</span>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/Knob.tsx
git commit -m "feat(beatlab): add SVG rotary Knob component with drag interaction"
```

---

### Task 10: EffectModule Component

**Files:**
- Create: `src/components/beatlab/EffectModule.tsx`

- [ ] **Step 1: Build the effect module panel**

```tsx
// src/components/beatlab/EffectModule.tsx
import { Knob } from "./Knob";
import { getParamRange, type EffectConfig, type EffectType } from "../../lib/audio/effects";

interface Props {
	config: EffectConfig;
	index: number;
	onToggle: () => void;
	onRemove: () => void;
	onSetParam: (param: string, value: number) => void;
}

const EFFECT_LABELS: Record<EffectType, string> = {
	filter: "FILTER",
	delay: "DELAY",
	reverb: "REVERB",
	distortion: "CRUSH",
	compressor: "COMP",
};

const PARAM_LABELS: Record<string, string> = {
	frequency: "Freq",
	Q: "Q",
	type: "Type",
	time: "Time",
	feedback: "Fdbk",
	mix: "Mix",
	decay: "Decay",
	amount: "Amt",
	threshold: "Thresh",
	ratio: "Ratio",
	attack: "Atk",
	release: "Rel",
};

export function EffectModule({ config, index, onToggle, onRemove, onSetParam }: Props) {
	return (
		<div
			className="rounded-lg border p-2 min-w-[120px] transition-opacity"
			style={{
				borderColor: config.enabled ? "var(--color-brand)" : "var(--color-border)",
				background: config.enabled ? "rgba(244, 208, 138, 0.04)" : "var(--color-card)",
				opacity: config.enabled ? 1 : 0.5,
			}}
		>
			{/* Header */}
			<div className="flex items-center justify-between mb-2">
				<button
					onClick={onToggle}
					className="flex items-center gap-1.5 cursor-pointer"
				>
					<div
						className="w-2 h-2 rounded-full transition-colors"
						style={{
							background: config.enabled ? "var(--color-brand)" : "var(--color-border)",
						}}
					/>
					<span
						className="text-[9px] font-bold uppercase tracking-wider"
						style={{ color: config.enabled ? "var(--color-brand)" : "var(--color-text-muted)" }}
					>
						{EFFECT_LABELS[config.type]}
					</span>
				</button>
				<button
					onClick={onRemove}
					className="text-[10px] text-text-muted hover:text-red-400 transition-colors cursor-pointer"
					title="Remove effect"
				>
					×
				</button>
			</div>

			{/* Knobs */}
			<div className="flex items-center gap-2 flex-wrap">
				{Object.entries(config.params).map(([param, value]) => {
					const [min, max] = getParamRange(config.type, param);
					return (
						<Knob
							key={param}
							value={value}
							min={min}
							max={max}
							label={PARAM_LABELS[param] ?? param}
							onChange={(v) => onSetParam(param, v)}
							color={config.enabled ? "var(--color-brand)" : "var(--color-border)"}
						/>
					);
				})}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/EffectModule.tsx
git commit -m "feat(beatlab): add EffectModule panel component with knob controls"
```

---

### Task 11: EffectChainPanel with Cable SVGs

**Files:**
- Create: `src/components/beatlab/EffectChainPanel.tsx`

- [ ] **Step 1: Build the effects chain panel with modular cable connections**

```tsx
// src/components/beatlab/EffectChainPanel.tsx
import { useRef, useEffect, useState, useCallback } from "react";
import { EffectModule } from "./EffectModule";
import { TRACK_LABELS } from "../../lib/audio/drumSynth";
import { EFFECT_TYPES, type EffectConfig, type EffectType } from "../../lib/audio/effects";

interface Props {
	track: number;
	chain: EffectConfig[];
	onAddEffect: (type: EffectType) => void;
	onRemoveEffect: (index: number) => void;
	onToggleEffect: (index: number) => void;
	onSetParam: (index: number, param: string, value: number) => void;
	onClose: () => void;
}

const EFFECT_MENU_LABELS: Record<EffectType, string> = {
	filter: "+ Filter",
	delay: "+ Delay",
	reverb: "+ Reverb",
	distortion: "+ Crush",
	compressor: "+ Comp",
};

export function EffectChainPanel({
	track,
	chain,
	onAddEffect,
	onRemoveEffect,
	onToggleEffect,
	onSetParam,
	onClose,
}: Props) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [moduleRects, setModuleRects] = useState<DOMRect[]>([]);
	const [showAddMenu, setShowAddMenu] = useState(false);

	// Measure module positions for cable rendering
	useEffect(() => {
		if (!containerRef.current) return;
		const modules = containerRef.current.querySelectorAll("[data-fx-module]");
		setModuleRects(Array.from(modules).map(el => el.getBoundingClientRect()));
	}, [chain]);

	const containerRect = containerRef.current?.getBoundingClientRect();

	return (
		<div
			className="border-t border-border overflow-hidden"
			style={{ background: "var(--color-panel)", height: 200 }}
		>
			{/* Header */}
			<div className="flex items-center justify-between px-3 py-1.5 border-b border-border">
				<div className="flex items-center gap-2">
					<span className="text-[9px] font-bold uppercase tracking-wider"
						style={{ color: "var(--color-brand)" }}>
						FX Chain
					</span>
					<span className="text-[10px] font-semibold" style={{ color: "var(--color-text-secondary)" }}>
						{TRACK_LABELS[track]}
					</span>
				</div>
				<div className="flex items-center gap-2">
					{/* Add effect dropdown */}
					<div className="relative">
						<button
							onClick={() => setShowAddMenu(!showAddMenu)}
							className="px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer"
							style={{
								color: "var(--color-brand)",
								background: "rgba(244, 208, 138, 0.1)",
								border: "1px solid rgba(244, 208, 138, 0.2)",
							}}
						>
							+ Effect
						</button>
						{showAddMenu && (
							<div className="absolute right-0 top-full mt-1 rounded-lg border shadow-xl py-1 min-w-[100px] z-30"
								style={{ background: "var(--color-panel-elevated)", borderColor: "var(--color-border)" }}>
								{EFFECT_TYPES.map(type => (
									<button
										key={type}
										onClick={() => { onAddEffect(type); setShowAddMenu(false); }}
										className="w-full text-left px-3 py-1 text-[10px] hover:bg-card transition-colors cursor-pointer"
										style={{ color: "var(--color-text-secondary)" }}
									>
										{EFFECT_MENU_LABELS[type]}
									</button>
								))}
							</div>
						)}
					</div>
					<button
						onClick={onClose}
						className="text-text-muted hover:text-text-primary text-sm cursor-pointer"
					>
						×
					</button>
				</div>
			</div>

			{/* Chain layout with cables */}
			<div className="relative px-3 py-3 overflow-x-auto" ref={containerRef}>
				{/* SVG cables between modules */}
				{containerRect && moduleRects.length > 1 && (
					<svg className="absolute inset-0 pointer-events-none z-0" style={{ overflow: "visible" }}>
						{moduleRects.slice(0, -1).map((rect, i) => {
							const next = moduleRects[i + 1];
							if (!next) return null;
							const x1 = rect.right - containerRect.left;
							const y1 = rect.top + rect.height / 2 - containerRect.top;
							const x2 = next.left - containerRect.left;
							const y2 = next.top + next.height / 2 - containerRect.top;
							const cpx = (x1 + x2) / 2;
							return (
								<path
									key={i}
									d={`M ${x1} ${y1} C ${cpx} ${y1}, ${cpx} ${y2}, ${x2} ${y2}`}
									fill="none"
									stroke="var(--color-brand)"
									strokeWidth={2}
									strokeDasharray={chain[i]?.enabled && chain[i + 1]?.enabled ? "none" : "4 4"}
									opacity={0.4}
								/>
							);
						})}
					</svg>
				)}

				{/* Effect modules */}
				<div className="flex items-start gap-3 relative z-10">
					{/* Input node */}
					<div className="flex flex-col items-center justify-center min-w-[50px] pt-4">
						<div className="w-3 h-3 rounded-full" style={{ background: "var(--color-accent)" }} />
						<span className="text-[8px] mt-1" style={{ color: "var(--color-text-muted)" }}>IN</span>
					</div>

					{chain.map((fx, i) => (
						<div key={`${fx.type}-${i}`} data-fx-module>
							<EffectModule
								config={fx}
								index={i}
								onToggle={() => onToggleEffect(i)}
								onRemove={() => onRemoveEffect(i)}
								onSetParam={(param, val) => onSetParam(i, param, val)}
							/>
						</div>
					))}

					{chain.length === 0 && (
						<div className="flex items-center justify-center py-8 px-12 border border-dashed rounded-lg"
							style={{ borderColor: "var(--color-border)" }}>
							<span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
								No effects — click "+ Effect" to add
							</span>
						</div>
					)}

					{/* Output node */}
					<div className="flex flex-col items-center justify-center min-w-[50px] pt-4">
						<div className="w-3 h-3 rounded-full" style={{ background: "var(--color-brand)" }} />
						<span className="text-[8px] mt-1" style={{ color: "var(--color-text-muted)" }}>OUT</span>
					</div>
				</div>
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/EffectChainPanel.tsx
git commit -m "feat(beatlab): add EffectChainPanel with modular layout and SVG cable connections"
```

---

### Task 12: Integrate Effects into BeatLabScreen

**Files:**
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Import and wire effects hook**

Add imports at the top of BeatLabScreen.tsx:

```typescript
import { useEffectsChain } from "../hooks/useEffectsChain";
import { EffectChainPanel } from "../components/beatlab/EffectChainPanel";
```

Inside BeatLabScreen function, add:

```typescript
const fx = useEffectsChain();
```

- [ ] **Step 2: Add FX button to each track in the header area**

In the right actions section of the header, add an FX toggle button:

```tsx
<button
	onClick={() => fx.setSelectedTrack(fx.selectedTrack !== null ? null : 0)}
	className={`px-2 py-1 text-[10px] font-semibold rounded-lg transition-colors ${
		fx.selectedTrack !== null
			? "bg-brand/20 text-brand border border-brand/30"
			: "bg-card text-text-muted hover:text-text-primary border border-border"
	}`}
>
	FX
</button>
```

- [ ] **Step 3: Render EffectChainPanel below the main workspace**

Between the main workspace div and the PatternBank, add:

```tsx
{fx.selectedTrack !== null && (
	<EffectChainPanel
		track={fx.selectedTrack}
		chain={fx.chains[fx.selectedTrack]}
		onAddEffect={(type) => fx.addEffect(fx.selectedTrack!, type)}
		onRemoveEffect={(index) => fx.removeEffect(fx.selectedTrack!, index)}
		onToggleEffect={(index) => fx.toggleEffect(fx.selectedTrack!, index)}
		onSetParam={(index, param, val) => fx.setParam(fx.selectedTrack!, index, param, val)}
		onClose={() => fx.setSelectedTrack(null)}
	/>
)}
```

- [ ] **Step 4: Add track FX indicators in TrackStrip**

Make the TrackStrip's track labels clickable to select a track for FX editing. In TrackStrip, add an `onSelectTrack` prop and call it when the track name is clicked. In BeatLabScreen, pass `onSelectTrack={(t) => fx.setSelectedTrack(t)}`.

- [ ] **Step 5: Run dev server and verify**

Run: `npm run dev`
Verify: Clicking FX opens the effects panel. Adding filter/delay/reverb creates modules with knobs. Gold cables connect modules. Knobs change effect parameters in real-time.

- [ ] **Step 6: Commit**

```bash
git add src/screens/BeatLabScreen.tsx src/components/beatlab/TrackStrip.tsx
git commit -m "feat(beatlab): integrate effects chain panel into Beat Lab screen"
```

---

## Phase 4: Pattern Arrangement

### Task 13: Arrangement State Hook

**Files:**
- Create: `src/hooks/useArrangement.ts`

- [ ] **Step 1: Implement arrangement state management**

```typescript
// src/hooks/useArrangement.ts
import { useState, useCallback } from "react";

export interface ArrangementBlock {
	id: string;
	patternId: string;
	patternName: string;
	bars: number;
}

let blockCounter = 0;

export function useArrangement() {
	const [blocks, setBlocks] = useState<ArrangementBlock[]>([]);
	const [playbackIndex, setPlaybackIndex] = useState(-1);
	const [isArranging, setIsArranging] = useState(false);

	const addBlock = useCallback((patternId: string, patternName: string, bars: number = 4) => {
		setBlocks(prev => [
			...prev,
			{
				id: `block-${Date.now()}-${blockCounter++}`,
				patternId,
				patternName,
				bars,
			},
		]);
	}, []);

	const removeBlock = useCallback((blockId: string) => {
		setBlocks(prev => prev.filter(b => b.id !== blockId));
	}, []);

	const moveBlock = useCallback((fromIndex: number, toIndex: number) => {
		setBlocks(prev => {
			const next = [...prev];
			const [moved] = next.splice(fromIndex, 1);
			next.splice(toIndex, 0, moved);
			return next;
		});
	}, []);

	const setBlockBars = useCallback((blockId: string, bars: number) => {
		setBlocks(prev => prev.map(b =>
			b.id === blockId ? { ...b, bars: Math.max(1, Math.min(64, bars)) } : b
		));
	}, []);

	const duplicateBlock = useCallback((blockId: string) => {
		setBlocks(prev => {
			const idx = prev.findIndex(b => b.id === blockId);
			if (idx < 0) return prev;
			const src = prev[idx];
			const dup: ArrangementBlock = {
				...src,
				id: `block-${Date.now()}-${blockCounter++}`,
			};
			const next = [...prev];
			next.splice(idx + 1, 0, dup);
			return next;
		});
	}, []);

	const totalBars = blocks.reduce((sum, b) => sum + b.bars, 0);

	return {
		blocks,
		playbackIndex,
		setPlaybackIndex,
		isArranging,
		setIsArranging,
		addBlock,
		removeBlock,
		moveBlock,
		setBlockBars,
		duplicateBlock,
		totalBars,
	};
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useArrangement.ts
git commit -m "feat(beatlab): add useArrangement hook for pattern timeline state"
```

---

### Task 14: ArrangementView Component

**Files:**
- Create: `src/components/beatlab/ArrangementView.tsx`

- [ ] **Step 1: Build the arrangement timeline**

```tsx
// src/components/beatlab/ArrangementView.tsx
import { useCallback } from "react";
import type { ArrangementBlock } from "../../hooks/useArrangement";
import type { BeatPattern } from "../../hooks/useBeatLab";

interface Props {
	blocks: ArrangementBlock[];
	patterns: BeatPattern[];
	playbackIndex: number;
	totalBars: number;
	onAddBlock: (patternId: string, patternName: string) => void;
	onRemoveBlock: (blockId: string) => void;
	onDuplicateBlock: (blockId: string) => void;
	onSetBlockBars: (blockId: string, bars: number) => void;
	onClose: () => void;
}

const BLOCK_COLORS = [
	"rgba(244, 208, 138, 0.15)",
	"rgba(0, 120, 212, 0.15)",
	"rgba(139, 92, 246, 0.15)",
	"rgba(16, 185, 129, 0.15)",
	"rgba(239, 68, 68, 0.15)",
	"rgba(245, 158, 11, 0.15)",
];

const BLOCK_BORDERS = [
	"rgba(244, 208, 138, 0.4)",
	"rgba(0, 120, 212, 0.4)",
	"rgba(139, 92, 246, 0.4)",
	"rgba(16, 185, 129, 0.4)",
	"rgba(239, 68, 68, 0.4)",
	"rgba(245, 158, 11, 0.4)",
];

export function ArrangementView({
	blocks,
	patterns,
	playbackIndex,
	totalBars,
	onAddBlock,
	onRemoveBlock,
	onDuplicateBlock,
	onSetBlockBars,
	onClose,
}: Props) {
	return (
		<div
			className="border-t border-border"
			style={{ background: "var(--color-panel)", height: 140 }}
		>
			{/* Header */}
			<div className="flex items-center justify-between px-3 py-1.5 border-b border-border">
				<div className="flex items-center gap-3">
					<span className="text-[9px] font-bold uppercase tracking-wider"
						style={{ color: "var(--color-accent-soft)" }}>
						Arrangement
					</span>
					<span className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>
						{totalBars} bars • {blocks.length} blocks
					</span>
				</div>
				<div className="flex items-center gap-2">
					{/* Add pattern buttons */}
					{patterns.map((pat, i) => (
						<button
							key={pat.id}
							onClick={() => onAddBlock(pat.id, pat.name)}
							className="px-2 py-0.5 rounded text-[9px] font-semibold border transition-colors cursor-pointer"
							style={{
								background: BLOCK_COLORS[i % BLOCK_COLORS.length],
								borderColor: BLOCK_BORDERS[i % BLOCK_BORDERS.length],
								color: "var(--color-text-secondary)",
							}}
						>
							+ {pat.name}
						</button>
					))}
					<button
						onClick={onClose}
						className="text-text-muted hover:text-text-primary text-sm cursor-pointer ml-2"
					>
						×
					</button>
				</div>
			</div>

			{/* Timeline */}
			<div className="px-3 py-2 overflow-x-auto">
				{blocks.length === 0 ? (
					<div className="flex items-center justify-center py-6 border border-dashed rounded-lg"
						style={{ borderColor: "var(--color-border)" }}>
						<span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
							Add patterns above to build your arrangement
						</span>
					</div>
				) : (
					<div className="flex items-stretch gap-1" style={{ minHeight: 80 }}>
						{blocks.map((block, i) => {
							const patIndex = patterns.findIndex(p => p.id === block.patternId);
							const colorIdx = patIndex >= 0 ? patIndex : i;
							const isPlaying = i === playbackIndex;

							return (
								<div
									key={block.id}
									className="group relative rounded-lg border flex flex-col p-2 transition-all"
									style={{
										background: BLOCK_COLORS[colorIdx % BLOCK_COLORS.length],
										borderColor: isPlaying
											? "var(--color-accent)"
											: BLOCK_BORDERS[colorIdx % BLOCK_BORDERS.length],
										minWidth: block.bars * 40,
										boxShadow: isPlaying ? "0 0 12px rgba(0, 120, 212, 0.3)" : "none",
									}}
								>
									<span className="text-[10px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
										{block.patternName}
									</span>
									<span className="text-[8px] mt-auto" style={{ color: "var(--color-text-muted)" }}>
										{block.bars} bars
									</span>

									{/* Hover actions */}
									<div className="absolute top-1 right-1 hidden group-hover:flex gap-0.5">
										<button
											onClick={() => onSetBlockBars(block.id, block.bars + 1)}
											className="w-4 h-4 rounded text-[8px] flex items-center justify-center cursor-pointer"
											style={{ background: "var(--color-card)", color: "var(--color-text-muted)" }}
										>
											+
										</button>
										<button
											onClick={() => onSetBlockBars(block.id, block.bars - 1)}
											className="w-4 h-4 rounded text-[8px] flex items-center justify-center cursor-pointer"
											style={{ background: "var(--color-card)", color: "var(--color-text-muted)" }}
										>
											−
										</button>
										<button
											onClick={() => onDuplicateBlock(block.id)}
											className="w-4 h-4 rounded text-[8px] flex items-center justify-center cursor-pointer"
											style={{ background: "var(--color-card)", color: "var(--color-text-muted)" }}
											title="Duplicate"
										>
											⊕
										</button>
										<button
											onClick={() => onRemoveBlock(block.id)}
											className="w-4 h-4 rounded text-[8px] flex items-center justify-center cursor-pointer"
											style={{ background: "var(--color-card)", color: "var(--color-text-muted)" }}
											title="Remove"
										>
											×
										</button>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Integrate into BeatLabScreen**

Add imports and wire up in BeatLabScreen.tsx:

```typescript
import { useArrangement } from "../hooks/useArrangement";
import { ArrangementView } from "../components/beatlab/ArrangementView";

// Inside BeatLabScreen:
const arr = useArrangement();

// Add Arrange toggle button next to FX button:
<button
	onClick={() => arr.setIsArranging(!arr.isArranging)}
	className={`px-2 py-1 text-[10px] font-semibold rounded-lg transition-colors ${
		arr.isArranging
			? "bg-accent/20 text-accent-soft border border-accent/30"
			: "bg-card text-text-muted hover:text-text-primary border border-border"
	}`}
>
	Arrange
</button>

// Render below effects panel, above PatternBank:
{arr.isArranging && (
	<ArrangementView
		blocks={arr.blocks}
		patterns={lab.patterns}
		playbackIndex={arr.playbackIndex}
		totalBars={arr.totalBars}
		onAddBlock={arr.addBlock}
		onRemoveBlock={arr.removeBlock}
		onDuplicateBlock={arr.duplicateBlock}
		onSetBlockBars={arr.setBlockBars}
		onClose={() => arr.setIsArranging(false)}
	/>
)}
```

- [ ] **Step 3: Run dev server and verify**

Run: `npm run dev`
Verify: Clicking "Arrange" shows the arrangement timeline. Patterns can be added as blocks. Blocks show with color-coding and bar counts.

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/ArrangementView.tsx src/hooks/useArrangement.ts src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): add pattern arrangement timeline view"
```

---

## Phase 5: Audio Export

### Task 15: Offline Rendering Module

**Files:**
- Create: `src/lib/audio/offlineRender.ts`

- [ ] **Step 1: Implement offline WAV rendering**

```typescript
// src/lib/audio/offlineRender.ts
import { triggerSound } from "./drumSynth";

interface RenderOptions {
	bpm: number;
	swing: number;
	kitIndex: number;
	pattern: number[][];
	notePattern: number[][];
	steps: number;
	bars: number;
	sampleRate?: number;
	onProgress?: (pct: number) => void;
}

export async function renderToWav(options: RenderOptions): Promise<Blob> {
	const {
		bpm,
		swing,
		kitIndex,
		pattern,
		notePattern,
		steps,
		bars,
		sampleRate = 44100,
	} = options;

	const stepDuration = 60 / bpm / 4;
	const totalSteps = steps * bars;
	const totalDuration = totalSteps * stepDuration + 2; // +2s tail for reverb/decay
	const totalFrames = Math.ceil(totalDuration * sampleRate);

	const offCtx = new OfflineAudioContext(2, totalFrames, sampleRate);
	const master = offCtx.createGain();
	master.gain.value = 0.8;
	master.connect(offCtx.destination);

	// Schedule all sounds
	for (let bar = 0; bar < bars; bar++) {
		for (let step = 0; step < steps; step++) {
			const absoluteStep = bar * steps + step;
			let swingOffset = 0;
			if (absoluteStep % 2 === 1) {
				swingOffset = (swing - 50) / 50 * stepDuration * 0.5;
			}
			const time = absoluteStep * stepDuration + swingOffset;

			for (let track = 0; track < pattern.length; track++) {
				const vel = pattern[track]?.[step] ?? 0;
				if (vel <= 0) continue;

				const note = notePattern[track]?.[step];
				const kit = (await import("./drumSynth")).KITS[kitIndex] ?? (await import("./drumSynth")).KITS[0];
				kit.sounds[track]?.(offCtx as unknown as AudioContext, master, time, vel / 127, note || undefined);
			}
		}
	}

	const rendered = await offCtx.startRendering();
	options.onProgress?.(1);

	return audioBufferToWav(rendered);
}

function audioBufferToWav(buffer: AudioBuffer): Blob {
	const numChannels = buffer.numberOfChannels;
	const sampleRate = buffer.sampleRate;
	const length = buffer.length;
	const bytesPerSample = 2; // 16-bit
	const dataLength = length * numChannels * bytesPerSample;
	const headerLength = 44;
	const totalLength = headerLength + dataLength;

	const arrayBuffer = new ArrayBuffer(totalLength);
	const view = new DataView(arrayBuffer);

	// WAV header
	writeString(view, 0, "RIFF");
	view.setUint32(4, totalLength - 8, true);
	writeString(view, 8, "WAVE");
	writeString(view, 12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true); // PCM
	view.setUint16(22, numChannels, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
	view.setUint16(32, numChannels * bytesPerSample, true);
	view.setUint16(34, bytesPerSample * 8, true);
	writeString(view, 36, "data");
	view.setUint32(40, dataLength, true);

	// Interleave channels
	const channels: Float32Array[] = [];
	for (let ch = 0; ch < numChannels; ch++) {
		channels.push(buffer.getChannelData(ch));
	}

	let offset = 44;
	for (let i = 0; i < length; i++) {
		for (let ch = 0; ch < numChannels; ch++) {
			const sample = Math.max(-1, Math.min(1, channels[ch][i]));
			view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
			offset += 2;
		}
	}

	return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, str: string) {
	for (let i = 0; i < str.length; i++) {
		view.setUint8(offset + i, str.charCodeAt(i));
	}
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/audio/offlineRender.ts
git commit -m "feat(beatlab): add offline WAV rendering via OfflineAudioContext"
```

---

### Task 16: Export Dialog Component

**Files:**
- Create: `src/components/beatlab/ExportDialog.tsx`
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Build export dialog**

```tsx
// src/components/beatlab/ExportDialog.tsx
import { useState, useCallback } from "react";
import { renderToWav } from "../../lib/audio/offlineRender";

interface Props {
	bpm: number;
	swing: number;
	kitIndex: number;
	pattern: number[][];
	notePattern: number[][];
	steps: number;
	onClose: () => void;
}

export function ExportDialog({ bpm, swing, kitIndex, pattern, notePattern, steps, onClose }: Props) {
	const [bars, setBars] = useState(4);
	const [exporting, setExporting] = useState(false);
	const [progress, setProgress] = useState(0);

	const handleExport = useCallback(async () => {
		setExporting(true);
		setProgress(0);

		const blob = await renderToWav({
			bpm, swing, kitIndex, pattern, notePattern, steps, bars,
			onProgress: setProgress,
		});

		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `beatlab-export-${Date.now()}.wav`;
		a.click();
		URL.revokeObjectURL(url);

		setExporting(false);
		onClose();
	}, [bpm, swing, kitIndex, pattern, notePattern, steps, bars, onClose]);

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.6)" }}>
			<div className="rounded-xl border p-6 w-80"
				style={{ background: "var(--color-panel-elevated)", borderColor: "var(--color-border)" }}>
				<h3 className="text-sm font-bold mb-4" style={{ color: "var(--color-text-primary)" }}>
					Export Audio
				</h3>

				<div className="mb-4">
					<label className="text-[10px] uppercase tracking-wider block mb-1"
						style={{ color: "var(--color-text-muted)" }}>
						Loop Count (bars)
					</label>
					<input
						type="number"
						min={1}
						max={64}
						value={bars}
						onChange={(e) => setBars(Number(e.target.value))}
						className="w-full px-3 py-1.5 rounded border text-sm outline-none"
						style={{
							background: "var(--color-card)",
							borderColor: "var(--color-border)",
							color: "var(--color-text-primary)",
						}}
					/>
				</div>

				<div className="mb-4 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
					Duration: ~{((steps * bars * 60) / bpm / 4).toFixed(1)}s at {bpm} BPM
				</div>

				{exporting && (
					<div className="mb-4">
						<div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-border)" }}>
							<div
								className="h-full rounded-full transition-all"
								style={{
									width: `${progress * 100}%`,
									background: "var(--color-brand)",
								}}
							/>
						</div>
						<span className="text-[10px] mt-1 block" style={{ color: "var(--color-text-muted)" }}>
							Rendering...
						</span>
					</div>
				)}

				<div className="flex gap-2 justify-end">
					<button
						onClick={onClose}
						disabled={exporting}
						className="px-3 py-1.5 rounded text-[11px] font-semibold border cursor-pointer"
						style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
					>
						Cancel
					</button>
					<button
						onClick={handleExport}
						disabled={exporting}
						className="px-4 py-1.5 rounded text-[11px] font-semibold text-white cursor-pointer"
						style={{ background: "var(--color-accent)" }}
					>
						{exporting ? "Exporting..." : "Export WAV"}
					</button>
				</div>
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Add export button to BeatLabScreen header**

```tsx
// Add state:
const [showExport, setShowExport] = useState(false);

// Add button in the right actions area:
<button
	onClick={() => setShowExport(true)}
	className="px-3 py-1.5 text-[10px] font-semibold text-white rounded-lg transition-colors"
	style={{ background: "var(--color-brand)" }}
>
	Export
</button>

// Render dialog:
{showExport && (
	<ExportDialog
		bpm={lab.bpm}
		swing={lab.swing}
		kitIndex={lab.kitIndex}
		pattern={lab.grid}
		notePattern={lab.noteGrid}
		steps={lab.stepCount}
		onClose={() => setShowExport(false)}
	/>
)}
```

- [ ] **Step 3: Run dev server and verify**

Run: `npm run dev`
Verify: Clicking Export opens dialog. Setting bars and clicking Export WAV downloads a .wav file that plays correctly.

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/ExportDialog.tsx src/lib/audio/offlineRender.ts src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): add audio export dialog with WAV rendering"
```

---

## Phase 6: Sample Import

### Task 17: Sample Bank Module

**Files:**
- Create: `src/lib/audio/sampleBank.ts`

- [ ] **Step 1: Implement sample loading and storage**

```typescript
// src/lib/audio/sampleBank.ts
import { getContext, getTrackDest } from "./engine";

export interface LoadedSample {
	name: string;
	buffer: AudioBuffer;
	path: string;
}

const samples: Map<number, LoadedSample> = new Map();

export async function loadSample(track: number, file: File): Promise<LoadedSample> {
	const ctx = getContext();
	const arrayBuffer = await file.arrayBuffer();
	const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

	const sample: LoadedSample = {
		name: file.name.replace(/\.\w+$/, ""),
		buffer: audioBuffer,
		path: file.name,
	};

	samples.set(track, sample);
	return sample;
}

export function getSample(track: number): LoadedSample | undefined {
	return samples.get(track);
}

export function clearSample(track: number) {
	samples.delete(track);
}

export function hasSample(track: number): boolean {
	return samples.has(track);
}

export function playSample(track: number, time?: number, velocity: number = 1, note?: number) {
	const sample = samples.get(track);
	if (!sample) return;

	const ctx = getContext();
	const t = time ?? ctx.currentTime;
	const dest = getTrackDest(track);

	const source = ctx.createBufferSource();
	source.buffer = sample.buffer;

	// Pitch shift via playback rate if note is provided
	if (note !== undefined) {
		const semitones = note - 60; // C4 = no shift
		source.playbackRate.value = Math.pow(2, semitones / 12);
	}

	const gain = ctx.createGain();
	gain.gain.value = velocity;

	source.connect(gain).connect(dest);
	source.start(t);
}

export function getAllSamples(): Map<number, LoadedSample> {
	return new Map(samples);
}
```

- [ ] **Step 2: Integrate sample playback into triggerSound**

In `src/lib/audio/drumSynth.ts`, modify `triggerSound`:

```typescript
import { hasSample, playSample } from "./sampleBank";

export function triggerSound(
	track: number,
	time?: number,
	velocity: number = 1,
	kitIndex: number = 0,
	note?: number,
) {
	// If a sample is loaded for this track, use it instead
	if (hasSample(track)) {
		playSample(track, time, velocity, note);
		return;
	}

	const ctx = getContext();
	const t = time ?? ctx.currentTime;
	const dest = getTrackDest(track);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, dest, t, velocity, note);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/audio/sampleBank.ts src/lib/audio/drumSynth.ts
git commit -m "feat(beatlab): add sample bank with file loading and pitched playback"
```

---

### Task 18: Sample Import UI

**Files:**
- Modify: `src/components/beatlab/PadGrid.tsx`
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Add drag-and-drop sample loading to PadGrid**

In PadGrid.tsx, add file drop handling:

```tsx
import { useCallback, useState } from "react";
import { loadSample, hasSample, getSample, clearSample } from "../../lib/audio/sampleBank";

// Add to Props:
interface Props {
	activePads: Set<number>;
	kitIndex: number;
	onHitPad: (track: number) => void;
	onKitChange: (kitIndex: number) => void;
	onSampleLoaded?: () => void;
}
```

Add state and handlers inside PadGrid:

```tsx
const [sampleTracks, setSampleTracks] = useState<Set<number>>(new Set());

const handleDrop = useCallback(async (track: number, e: React.DragEvent) => {
	e.preventDefault();
	const file = e.dataTransfer.files[0];
	if (!file) return;
	const exts = [".wav", ".mp3", ".ogg", ".flac", ".m4a"];
	if (!exts.some(ext => file.name.toLowerCase().endsWith(ext))) return;

	await loadSample(track, file);
	setSampleTracks(prev => new Set(prev).add(track));
	onSampleLoaded?.();
}, [onSampleLoaded]);

const handleDragOver = useCallback((e: React.DragEvent) => {
	e.preventDefault();
	e.dataTransfer.dropEffect = "copy";
}, []);

const handleClearSample = useCallback((track: number, e: React.MouseEvent) => {
	e.stopPropagation();
	clearSample(track);
	setSampleTracks(prev => {
		const next = new Set(prev);
		next.delete(track);
		return next;
	});
}, []);
```

On each pad button, add drag handlers and sample indicator:

```tsx
<button
	key={label}
	onPointerDown={() => onHitPad(i)}
	onDrop={(e) => handleDrop(i, e)}
	onDragOver={handleDragOver}
	className={/* existing classes */}
>
	{/* Existing content */}
	<span className="text-[9px] font-bold text-text-primary/80 uppercase tracking-wider leading-none">
		{sampleTracks.has(i) ? getSample(i)?.name ?? label : label}
	</span>

	{/* Sample indicator */}
	{sampleTracks.has(i) && (
		<button
			onClick={(e) => handleClearSample(i, e)}
			className="absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-brand/60 text-[7px] text-white flex items-center justify-center"
			title="Remove sample"
		>
			×
		</button>
	)}
</button>
```

- [ ] **Step 2: Run dev server and verify**

Run: `npm run dev`
Verify: Dragging a .wav file onto a pad loads it. The pad shows the sample name. Playing the pattern uses the sample instead of the synth. The × button clears the sample.

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/PadGrid.tsx src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): add drag-and-drop sample import on pads"
```

---

## Final Integration

### Task 19: Full Integration Test

- [ ] **Step 1: Run all unit tests**

Run: `npx vitest run`
Expected: All PASS

- [ ] **Step 2: Manual smoke test checklist**

Run: `npm run dev`

1. [ ] Existing step sequencer works — click steps, play, hear sounds
2. [ ] Right-click melodic track step → note picker appears → selecting note changes pitch
3. [ ] FX button → effects panel opens → add filter → twist frequency knob → hear filter change
4. [ ] Add delay + reverb → gold cables connect modules → effects chain audible
5. [ ] Arrange button → arrangement timeline opens → add pattern blocks → blocks appear with correct names
6. [ ] Export button → dialog opens → set 4 bars → Export WAV → file downloads and plays correctly
7. [ ] Drag .wav file onto pad → pad shows sample name → play pattern → sample plays instead of synth
8. [ ] All existing features still work: BPM, swing, kit selector, mute/solo, copy/paste, undo/redo, pattern bank

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "feat(beatlab): complete Beat Lab overhaul with pitch, effects, arrangement, export, and samples"
```

---

## Dependency Graph

```
Task 1 (notes.ts) ──► Task 2 (pitched sounds) ──► Task 3 (note grid) ──► Task 5 (sequencer UI)
                                                        │
                                                   Task 4 (NoteSelector)
                                                        │
Task 6 (effects.ts) ──► Task 7 (engine chain) ──► Task 8 (effects hook)
                                                        │
Task 9 (Knob) ──► Task 10 (EffectModule) ──► Task 11 (EffectChainPanel) ──► Task 12 (integrate)
                                                                                    │
Task 13 (arrangement hook) ──► Task 14 (ArrangementView) ───────────────────────────┤
                                                                                    │
Task 15 (offline render) ──► Task 16 (ExportDialog) ────────────────────────────────┤
                                                                                    │
Task 17 (sample bank) ──► Task 18 (sample import UI) ──────────────────────────────┤
                                                                                    │
                                                                          Task 19 (integration test)
```

**Parallelizable groups:**
- Tasks 1-5 (notes/pitch) and Tasks 6-8 (effects engine) can run in parallel
- Tasks 9-11 (effects UI) and Task 13 (arrangement hook) can run in parallel
- Tasks 15 (export) and Task 17 (sample bank) can run in parallel
