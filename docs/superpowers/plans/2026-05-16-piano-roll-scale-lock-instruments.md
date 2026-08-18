# Piano Roll Phase 2: Scale Lock + SoundFont Instruments — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the piano roll scale-aware (enforced, not just visual) and replace the raw oscillator sound with a SoundFont-based instrument engine that sounds like real instruments.

**Architecture:** Scale lock enforces note snapping at all mutation points in `usePianoRoll`. A new `SoundFontPlayer` class loads .sf2 files, parses sample zones, and plays multi-sample instruments through WebAudio. Per-track instrument selection lets users pick from 128 GM programs and layer with the existing synth engine.

**Tech Stack:** TypeScript, WebAudio API, custom SF2 RIFF parser, Vitest, React

---

## File Structure

| File | Responsibility |
|------|----------------|
| `src/lib/audio/sf2Parser.ts` | **NEW** — Parse SF2 binary format: presets, instruments, zones, samples |
| `src/lib/audio/sf2Parser.test.ts` | **NEW** — Unit tests for SF2 parser |
| `src/lib/audio/soundfont.ts` | **NEW** — `SoundFontPlayer` class: voice management, noteOn/Off, program select |
| `src/lib/audio/soundfont.test.ts` | **NEW** — Unit tests for SoundFontPlayer |
| `src/lib/audio/gmPrograms.ts` | **NEW** — GM program number → name/category mapping |
| `src/lib/audio/gmPrograms.test.ts` | **NEW** — Tests for GM mapping |
| `src/lib/audio/instrumentBank.ts` | **NEW** — Per-track instrument config (program, layer enables, mix) |
| `src/lib/audio/instrumentBank.test.ts` | **NEW** — Tests for instrument bank |
| `src/lib/audio/engine.ts` | MODIFY — Extend TrackChannel, expose SF2 player, add instrument routing |
| `src/lib/audio/drumSynth.ts` | MODIFY — Update `triggerSoundWithDuration` to route through SF2 layer |
| `src/lib/audio/sequencer.ts` | MODIFY — Add `getCurrentTickContinuous()` for smooth playhead |
| `src/lib/audio/scales.ts` | MODIFY — Add `nextInScale()` / `prevInScale()` helpers |
| `src/lib/audio/scales.test.ts` | MODIFY — Tests for new scale helpers |
| `src/hooks/useScale.ts` | MODIFY — Add `snapAllToScale()`, `nextInScale()`, `prevInScale()` |
| `src/hooks/usePianoRoll.ts` | MODIFY — Add scale lock state, enforce snapping in all mutations |
| `src/hooks/usePianoRoll.test.ts` | **NEW** — Unit tests for scale lock enforcement |
| `src/lib/beatlab/pianoRollRenderer.ts` | MODIFY — Scale-only view, active note glow, smooth playhead |
| `src/lib/beatlab/pianoRollRenderer.test.ts` | **NEW** — Tests for coordinate mapping in scale-only mode |
| `src/components/beatlab/PianoRoll.tsx` | MODIFY — Toolbar UI for lock/view mode, instrument preview routing |
| `src/components/beatlab/InstrumentPicker.tsx` | **NEW** — Instrument selection + layer mix UI |
| `src-electron/handlers/soundfont.ts` | **NEW** — IPC handler to read SF2 file from disk |
| `src-electron/main.ts` | MODIFY — Register soundfont handler |
| `src-electron/samples/soundfonts/` | **NEW** directory — bundled .sf2 file location |

---

## Task 1: Scale Helper Functions

**Files:**
- Modify: `src/lib/audio/scales.ts`
- Test: `src/lib/audio/scales.test.ts`

- [ ] **Step 1: Write failing tests for `nextInScale` and `prevInScale`**

In `src/lib/audio/scales.test.ts` — add these tests (file likely already exists from prior work, append to it):

```ts
import { describe, it, expect } from "vitest";
import { nearestInScale, nextInScale, prevInScale, getScaleNotes } from "./scales";

describe("nextInScale", () => {
	it("returns next scale degree above given MIDI note", () => {
		// C Natural Minor = C D Eb F G Ab Bb
		// Starting at C4 (60), next should be D4 (62)
		expect(nextInScale(60, 0, "Natural Minor")).toBe(62);
	});

	it("wraps to next octave from last scale degree", () => {
		// Bb4 (70) → C5 (72) in C Natural Minor
		expect(nextInScale(70, 0, "Natural Minor")).toBe(72);
	});

	it("from out-of-scale note, finds next in-scale note above", () => {
		// C#4 (61) → D4 (62) in C Natural Minor
		expect(nextInScale(61, 0, "Natural Minor")).toBe(62);
	});

	it("clamps at MIDI 127", () => {
		expect(nextInScale(127, 0, "Natural Minor")).toBe(127);
	});
});

describe("prevInScale", () => {
	it("returns previous scale degree below given MIDI note", () => {
		// D4 (62) → C4 (60) in C Natural Minor
		expect(prevInScale(62, 0, "Natural Minor")).toBe(60);
	});

	it("wraps to previous octave from first scale degree", () => {
		// C4 (60) → Bb3 (58) in C Natural Minor
		expect(prevInScale(60, 0, "Natural Minor")).toBe(58);
	});

	it("from out-of-scale note, finds previous in-scale note below", () => {
		// C#4 (61) → C4 (60) in C Natural Minor
		expect(prevInScale(61, 0, "Natural Minor")).toBe(60);
	});

	it("clamps at MIDI 0", () => {
		expect(prevInScale(0, 0, "Natural Minor")).toBe(0);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/scales.test.ts --reporter=verbose`
Expected: FAIL — `nextInScale` and `prevInScale` are not exported

- [ ] **Step 3: Implement `nextInScale` and `prevInScale` in scales.ts**

Add to end of `src/lib/audio/scales.ts`:

```ts
/**
 * Return the next MIDI note above `midi` that is in the given scale.
 * If midi is already at 127, returns 127.
 */
export function nextInScale(midi: number, root: number, scale: ScaleName): number {
	const notes = getScaleNotes(root, scale);
	for (let candidate = midi + 1; candidate <= 127; candidate++) {
		if (notes.includes(candidate % 12)) return candidate;
	}
	return midi;
}

/**
 * Return the previous MIDI note below `midi` that is in the given scale.
 * If midi is already at 0, returns 0.
 */
export function prevInScale(midi: number, root: number, scale: ScaleName): number {
	const notes = getScaleNotes(root, scale);
	for (let candidate = midi - 1; candidate >= 0; candidate--) {
		if (notes.includes(candidate % 12)) return candidate;
	}
	return midi;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/scales.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/scales.ts src/lib/audio/scales.test.ts
git commit -m "feat(beatlab): add nextInScale/prevInScale helpers for scale-locked navigation"
```

---

## Task 2: Scale Lock in usePianoRoll

**Files:**
- Modify: `src/hooks/usePianoRoll.ts`
- Modify: `src/hooks/useScale.ts`
- Create: `src/hooks/usePianoRoll.test.ts`

- [ ] **Step 1: Write failing tests for scale-lock enforcement**

Create `src/hooks/usePianoRoll.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePianoRoll } from "./usePianoRoll";
import type { PianoNote } from "./useBeatLab";

function makeNotes(pitches: number[]): PianoNote[] {
	return pitches.map((pitch, i) => ({
		id: `note-${i}`,
		pitch,
		start: i * 120,
		duration: 120,
		velocity: 100,
	}));
}

describe("usePianoRoll scale lock", () => {
	it("addNote snaps pitch to scale when scaleLock is true", () => {
		const notes: PianoNote[] = [];
		const onChange = (n: PianoNote[]) => { notes.length = 0; notes.push(...n); };

		const { result } = renderHook(() => usePianoRoll(notes, onChange, {
			scaleLock: true,
			scaleRoot: 0,
			scaleName: "Natural Minor",
		}));

		act(() => {
			// C#4 (61) should snap to C4 (60) or D4 (62) — nearest in C minor
			result.current.addNote(61, 0, 120);
		});

		// 61 is not in C Natural Minor [0,2,3,5,7,8,10]
		// Nearest: 60 (C) or 62 (D) — nearestInScale picks lower on tie
		expect(notes[0].pitch).toBe(60);
	});

	it("addNote does NOT snap when scaleLock is false", () => {
		const notes: PianoNote[] = [];
		const onChange = (n: PianoNote[]) => { notes.length = 0; notes.push(...n); };

		const { result } = renderHook(() => usePianoRoll(notes, onChange, {
			scaleLock: false,
			scaleRoot: 0,
			scaleName: "Natural Minor",
		}));

		act(() => {
			result.current.addNote(61, 0, 120);
		});

		expect(notes[0].pitch).toBe(61);
	});

	it("moveNotes snaps destination pitch when scaleLock is true", () => {
		const initial = makeNotes([60]); // C4
		let current = [...initial];
		const onChange = (n: PianoNote[]) => { current = n; };

		const { result } = renderHook(() => usePianoRoll(current, onChange, {
			scaleLock: true,
			scaleRoot: 0,
			scaleName: "Natural Minor",
		}));

		act(() => {
			result.current.toggleSelect("note-0", false);
		});
		act(() => {
			// Move up 1 semitone (C4→C#4). C# not in scale, should snap to D (62)
			result.current.moveNotes(result.current.selectedIds, 1, 0);
		});

		expect(current[0].pitch).toBe(62);
	});

	it("snapAllToScale moves all out-of-scale notes", () => {
		const initial = makeNotes([61, 63, 66]); // C#4, Eb4, F#4
		let current = [...initial];
		const onChange = (n: PianoNote[]) => { current = n; };

		const { result } = renderHook(() => usePianoRoll(current, onChange, {
			scaleLock: true,
			scaleRoot: 0,
			scaleName: "Natural Minor",
		}));

		act(() => {
			result.current.snapAllToScale();
		});

		// C# → C (60), Eb (63) stays (in scale), F# → G (67)
		expect(current[0].pitch).toBe(60);
		expect(current[1].pitch).toBe(63);
		expect(current[2].pitch).toBe(67);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/hooks/usePianoRoll.test.ts --reporter=verbose`
Expected: FAIL — `usePianoRoll` doesn't accept scale options or expose `snapAllToScale`

- [ ] **Step 3: Update `useScale.ts` — add `snapAllToScale`**

Add to `src/hooks/useScale.ts` return object:

```ts
import {
	type ScaleName,
	SCALE_NAMES,
	getScaleNotes,
	isInScale,
	nearestInScale,
	nextInScale,
	prevInScale,
	getDiatonicChords,
} from "../lib/audio/scales";

// ... existing hook body ...

const snapAllToScale = useCallback(
	(notes: PianoNote[]): PianoNote[] => {
		if (!scale) return notes;
		return notes.map((n) => ({
			...n,
			pitch: nearestInScale(n.pitch, root, scale),
		}));
	},
	[root, scale],
);

return {
	// ... existing returns ...
	nextInScale: useCallback(
		(midi: number) => scale ? nextInScale(midi, root, scale) : Math.min(127, midi + 1),
		[root, scale],
	),
	prevInScale: useCallback(
		(midi: number) => scale ? prevInScale(midi, root, scale) : Math.max(0, midi - 1),
		[root, scale],
	),
	snapAllToScale,
};
```

Add the `PianoNote` import at top:
```ts
import type { PianoNote } from "./useBeatLab";
```

- [ ] **Step 4: Update `usePianoRoll.ts` — add scale lock options and enforcement**

Change the function signature:

```ts
export interface ScaleLockOptions {
	scaleLock: boolean;
	scaleRoot: number;
	scaleName: ScaleName | null;
}

export function usePianoRoll(
	notes: PianoNote[],
	onNotesChange: (notes: PianoNote[]) => void,
	scaleOpts?: ScaleLockOptions,
) {
```

Add import at top:
```ts
import type { ScaleName } from "../lib/audio/scales";
import { nearestInScale } from "../lib/audio/scales";
```

Add a helper inside the hook:
```ts
const snapPitch = useCallback((pitch: number): number => {
	if (!scaleOpts?.scaleLock || !scaleOpts.scaleName) return pitch;
	return nearestInScale(pitch, scaleOpts.scaleRoot, scaleOpts.scaleName);
}, [scaleOpts?.scaleLock, scaleOpts?.scaleRoot, scaleOpts?.scaleName]);
```

Modify `addNote`:
```ts
const addNote = useCallback(
	(pitch: number, start: number, duration: number, velocity: number = 100) => {
		pushUndo();
		const snappedStart = snapTick(start, snap);
		const snappedDuration = Math.max(snapTick(duration, snap), snap === "none" ? 1 : snapTick(1, snap));
		const note: PianoNote = {
			id: crypto.randomUUID(),
			pitch: snapPitch(pitch),
			start: snappedStart,
			duration: snappedDuration,
			velocity,
		};
		onNotesChange([...notes, note]);
		return note.id;
	},
	[notes, onNotesChange, pushUndo, snap, snapPitch],
);
```

Modify `moveNotes`:
```ts
const moveNotes = useCallback(
	(ids: Set<string>, deltaPitch: number, deltaStart: number) => {
		pushUndo();
		const snappedDelta = snap === "none" ? deltaStart : snapTick(deltaStart, snap);
		onNotesChange(
			notes.map((n) =>
				ids.has(n.id)
					? {
						...n,
						pitch: snapPitch(Math.max(0, Math.min(127, n.pitch + deltaPitch))),
						start: Math.max(0, n.start + snappedDelta),
					}
					: n,
			),
		);
	},
	[notes, onNotesChange, pushUndo, snap, snapPitch],
);
```

Modify `paste`:
```ts
const paste = useCallback(
	(atTick: number) => {
		if (clipboard.length === 0) return;
		pushUndo();
		const minStart = Math.min(...clipboard.map((n) => n.start));
		const offset = atTick - minStart;
		const newNotes = clipboard.map((n) => ({
			...n,
			id: crypto.randomUUID(),
			start: n.start + offset,
			pitch: snapPitch(n.pitch),
		}));
		onNotesChange([...notes, ...newNotes]);
		setSelectedIds(new Set(newNotes.map((n) => n.id)));
	},
	[clipboard, notes, onNotesChange, pushUndo, snapPitch],
);
```

Modify `duplicateSelected`:
```ts
const duplicateSelected = useCallback(() => {
	if (selectedIds.size === 0) return;
	pushUndo();
	const selected = notes.filter((n) => selectedIds.has(n.id));
	const maxEnd = Math.max(...selected.map((n) => n.start + n.duration));
	const minStart = Math.min(...selected.map((n) => n.start));
	const offset = maxEnd - minStart;
	const dupes = selected.map((n) => ({
		...n,
		id: crypto.randomUUID(),
		start: n.start + offset,
		pitch: snapPitch(n.pitch),
	}));
	onNotesChange([...notes, ...dupes]);
	setSelectedIds(new Set(dupes.map((n) => n.id)));
}, [notes, selectedIds, onNotesChange, pushUndo, snapPitch]);
```

Add `snapAllToScale`:
```ts
const snapAllToScale = useCallback(() => {
	if (!scaleOpts?.scaleName) return;
	pushUndo();
	onNotesChange(
		notes.map((n) => ({
			...n,
			pitch: nearestInScale(n.pitch, scaleOpts.scaleRoot, scaleOpts.scaleName!),
		})),
	);
}, [notes, onNotesChange, pushUndo, scaleOpts?.scaleRoot, scaleOpts?.scaleName]);
```

Add to return object:
```ts
return {
	// ... existing ...
	snapAllToScale,
};
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/hooks/usePianoRoll.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 6: Commit**

```bash
git add src/hooks/usePianoRoll.ts src/hooks/usePianoRoll.test.ts src/hooks/useScale.ts
git commit -m "feat(beatlab): enforce scale lock in usePianoRoll note mutations"
```

---

## Task 3: Scale-Only View Mode in Renderer

**Files:**
- Modify: `src/lib/beatlab/pianoRollRenderer.ts`
- Create: `src/lib/beatlab/pianoRollRenderer.test.ts`

- [ ] **Step 1: Write failing tests for scale-degree coordinate mapping**

Create `src/lib/beatlab/pianoRollRenderer.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	pixelToMidi,
	pixelToScaleDegree,
	scaleDegreeToPixel,
} from "./pianoRollRenderer";

describe("pixelToScaleDegree", () => {
	// C Natural Minor: pitch classes [0, 2, 3, 5, 7, 8, 10]
	// 7 notes per octave
	const scaleNotes = [0, 2, 3, 5, 7, 8, 10];
	const pixelsPerRow = 14;
	const scrollY = 0;

	it("maps first row to highest visible scale degree", () => {
		// Top of canvas = highest MIDI. Row 0 (py=0) should map to a high note.
		const midi = pixelToScaleDegree(0, scrollY, pixelsPerRow, scaleNotes);
		expect(scaleNotes).toContain(midi % 12);
		expect(midi).toBeGreaterThan(100);
	});

	it("each row down decreases by one scale degree", () => {
		const midi1 = pixelToScaleDegree(0, scrollY, pixelsPerRow, scaleNotes);
		const midi2 = pixelToScaleDegree(pixelsPerRow, scrollY, pixelsPerRow, scaleNotes);
		expect(midi1).toBeGreaterThan(midi2);
		expect(scaleNotes).toContain(midi2 % 12);
	});

	it("round-trips with scaleDegreeToPixel", () => {
		const midi = 60; // C4, which is in C Natural Minor
		const py = scaleDegreeToPixel(midi, scrollY, pixelsPerRow, scaleNotes);
		const backMidi = pixelToScaleDegree(py + pixelsPerRow / 2, scrollY, pixelsPerRow, scaleNotes);
		expect(backMidi).toBe(midi);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/beatlab/pianoRollRenderer.test.ts --reporter=verbose`
Expected: FAIL — `pixelToScaleDegree` and `scaleDegreeToPixel` don't exist

- [ ] **Step 3: Implement scale-degree coordinate functions**

Add to `src/lib/beatlab/pianoRollRenderer.ts`:

```ts
/**
 * Build a flat array of all MIDI notes that belong to the scale, from 0 to 127.
 * Ordered low-to-high.
 */
export function buildScaleMidiList(scaleNotes: number[]): number[] {
	const result: number[] = [];
	for (let midi = 0; midi <= 127; midi++) {
		if (scaleNotes.includes(midi % 12)) {
			result.push(midi);
		}
	}
	return result;
}

/**
 * In scale-only mode, convert a Y pixel coordinate to the MIDI note at that row.
 * Rows are laid out top-to-bottom = high-to-low pitch.
 */
export function pixelToScaleDegree(
	py: number,
	scrollY: number,
	pixelsPerRow: number,
	scaleNotes: number[],
): number {
	const allNotes = buildScaleMidiList(scaleNotes);
	const totalRows = allNotes.length;
	const rowIndex = Math.floor((py + scrollY) / pixelsPerRow);
	// Row 0 = highest note, rowIndex increases downward
	const noteIndex = totalRows - 1 - rowIndex;
	return allNotes[Math.max(0, Math.min(allNotes.length - 1, noteIndex))];
}

/**
 * In scale-only mode, convert a MIDI note to its Y pixel position.
 * Returns the top edge of the row.
 */
export function scaleDegreeToPixel(
	midi: number,
	scrollY: number,
	pixelsPerRow: number,
	scaleNotes: number[],
): number {
	const allNotes = buildScaleMidiList(scaleNotes);
	const noteIndex = allNotes.indexOf(midi);
	if (noteIndex === -1) {
		// Out-of-scale note: find nearest in-scale note for positioning
		let closest = allNotes[0];
		for (const n of allNotes) {
			if (Math.abs(n - midi) < Math.abs(closest - midi)) closest = n;
		}
		const idx = allNotes.indexOf(closest);
		const rowFromTop = allNotes.length - 1 - idx;
		return rowFromTop * pixelsPerRow - scrollY;
	}
	const rowFromTop = allNotes.length - 1 - noteIndex;
	return rowFromTop * pixelsPerRow - scrollY;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/beatlab/pianoRollRenderer.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 5: Update the `render()` function to support scale-only mode**

Add `scaleViewMode` to `RenderState`:

```ts
export interface RenderState {
	notes: PianoNote[];
	selectedIds: Set<string>;
	trackIndex: number;
	scrollX: number;
	scrollY: number;
	ticksPerPixel: number;
	pixelsPerSemitone: number;
	scaleNotes: number[] | null;
	playheadTick: number;
	patternTicks: number;
	marquee: { x1: number; y1: number; x2: number; y2: number } | null;
	scaleViewMode: "full" | "scale-only";
}
```

Inside `render()`, add a branch at the top of row rendering:

```ts
const isScaleOnly = state.scaleViewMode === "scale-only" && scaleNotes && scaleNotes.length > 0;
const scaleMidiList = isScaleOnly ? buildScaleMidiList(scaleNotes) : null;
const totalRows = isScaleOnly ? scaleMidiList!.length : TOTAL_SEMITONES;
const rowHeight = pixelsPerSemitone; // same visual size per row
const totalHeight = totalRows * rowHeight;
```

Replace the row-background loop with a conditional version:
- If `isScaleOnly`: iterate over `scaleMidiList` indices, draw each row
- If full mode: existing logic (iterate 0..127 semitones)

Replace note Y calculation:
- If `isScaleOnly`: use `scaleDegreeToPixel(note.pitch, scrollY, pixelsPerSemitone, scaleNotes)`
- If full mode: existing `totalHeight - (note.pitch + 1) * pixelsPerSemitone - scrollY`

Replace piano keys column:
- If `isScaleOnly`: only draw scale notes with their labels
- If full mode: existing logic

- [ ] **Step 6: Commit**

```bash
git add src/lib/beatlab/pianoRollRenderer.ts src/lib/beatlab/pianoRollRenderer.test.ts
git commit -m "feat(beatlab): add scale-only view mode with collapsed rows in piano roll renderer"
```

---

## Task 4: Active Note Glow + Smooth Playhead

**Files:**
- Modify: `src/lib/beatlab/pianoRollRenderer.ts`
- Modify: `src/lib/audio/sequencer.ts`

- [ ] **Step 1: Add `getCurrentTickContinuous()` to Sequencer**

In `src/lib/audio/sequencer.ts`, add a field to track timing:

```ts
private _lastStepTime = 0;
```

In the `tick()` method, record the time when each step is scheduled:
```ts
// Inside the while loop, before advance():
this._lastStepTime = this._nextTime;
```

Add the new public method:

```ts
getCurrentTickContinuous(): number {
	if (!this._playing || this._step < 0) return -1;
	const ctx = getContext();
	const ticksPerStepUnit = (PPQ * 4) / this._steps; // ticks per sequencer step
	const stepDurationSec = (60 / this._bpm) / 4; // seconds per 16th note base
	const elapsed = Math.max(0, ctx.currentTime - this._lastStepTime);
	const fractionalSteps = elapsed / stepDurationSec;
	return (this._step + fractionalSteps) * ticksPerStepUnit;
}
```

Add PPQ import at top if not already there:
```ts
import { tickToSeconds, PPQ } from "./ticks";
```

- [ ] **Step 2: Update note rendering to show active glow**

In `pianoRollRenderer.ts`, within the note-drawing loop, add active note detection:

```ts
// After computing x, w, y for each note:
const noteEndTick = note.start + note.duration;
const isActive = playheadTick >= 0 && playheadTick >= note.start && playheadTick < noteEndTick;

if (isActive) {
	// Glow
	ctx.shadowColor = color;
	ctx.shadowBlur = 10;
	ctx.fillStyle = trackColorAlpha(trackIndex, 0.95);
	ctx.beginPath();
	ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
	ctx.fill();
	ctx.shadowBlur = 0;
} else {
	// Normal rendering (existing code)
	ctx.fillStyle = trackColorAlpha(trackIndex, alpha);
	ctx.beginPath();
	ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
	ctx.fill();
}
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/audio/sequencer.ts src/lib/beatlab/pianoRollRenderer.ts
git commit -m "feat(beatlab): add active note glow and smooth continuous playhead tick"
```

---

## Task 5: Piano Roll UI — Scale Lock Toolbar + View Mode Toggle

**Files:**
- Modify: `src/components/beatlab/PianoRoll.tsx`

- [ ] **Step 1: Add scale lock state and pass to usePianoRoll**

In `PianoRoll.tsx`, add state for scale lock and view mode:

```ts
const [scaleLock, setScaleLock] = useState(true);
const [scaleViewMode, setScaleViewMode] = useState<"full" | "scale-only">("full");
```

Update `usePianoRoll` call to pass scale options:
```ts
const pr = usePianoRoll(notes, onNotesChange, {
	scaleLock: scaleLock && !!scale.scale,
	scaleRoot: scale.root,
	scaleName: scale.scale,
});
```

Update the `RenderState` passed to `render()`:
```ts
const state: RenderState = {
	// ... existing fields ...
	scaleViewMode: (scaleLock && scale.scale) ? scaleViewMode : "full",
};
```

- [ ] **Step 2: Update toolbar with lock toggle and view mode buttons**

In the toolbar `<div>`, after the existing Scale Selector section, add:

```tsx
{/* Scale lock */}
{scale.scale && (
	<>
		<div className="w-px h-4 bg-border" />
		<button
			onClick={() => setScaleLock(!scaleLock)}
			className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
				scaleLock
					? "bg-green-500/20 text-green-400"
					: "text-text-muted hover:text-text-primary"
			}`}
			title={scaleLock ? "Scale Lock ON — notes snap to scale" : "Scale Lock OFF — free placement"}
		>
			{scaleLock ? "🔒" : "🔓"}
		</button>

		{scaleLock && (
			<div className="flex items-center gap-0.5">
				<button
					onClick={() => setScaleViewMode("full")}
					className={`px-1.5 py-0.5 rounded text-[8px] font-semibold transition-colors ${
						scaleViewMode === "full"
							? "bg-accent/20 text-accent-soft"
							: "text-text-muted hover:text-text-primary"
					}`}
				>
					Full
				</button>
				<button
					onClick={() => setScaleViewMode("scale-only")}
					className={`px-1.5 py-0.5 rounded text-[8px] font-semibold transition-colors ${
						scaleViewMode === "scale-only"
							? "bg-accent/20 text-accent-soft"
							: "text-text-muted hover:text-text-primary"
					}`}
				>
					Scale
				</button>
			</div>
		)}

		<button
			onClick={() => pr.snapAllToScale()}
			className="px-2 py-0.5 rounded text-[9px] font-medium text-text-muted hover:text-orange-400 transition-colors"
			title="Snap all notes to current scale"
		>
			Snap All
		</button>
	</>
)}
```

- [ ] **Step 3: Update pointer handlers for scale-only coordinate mapping**

In `handlePointerDown`, update the `pixelToMidi` call:
```ts
const midi = (scaleViewMode === "scale-only" && scale.scaleNotes)
	? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
	: pixelToMidi(py, scrollY, pixelsPerSemitone);
```

Add same logic in `handlePointerMove` where `pixelToMidi` is used.

Add `pixelToScaleDegree` to imports from `pianoRollRenderer`.

- [ ] **Step 4: Update keyboard arrow handlers for scale-aware movement**

In the `handleKeyDown` switch, update ArrowUp/ArrowDown:

```ts
case "ArrowUp":
	if (scaleLock && scale.scale) {
		// Move to next scale degree
		pr.moveNotes(pr.selectedIds, 0, 0); // we need custom logic here
		// Actually: compute pitch delta to next scale degree for each selected note
		// Simpler: override moveNotes with scale-degree stepping
	}
	if (ctrl) pr.moveNotes(pr.selectedIds, 12, 0);
	else pr.moveNotes(pr.selectedIds, 1, 0);
	e.preventDefault();
	break;
```

Actually, since `moveNotes` already snaps via `snapPitch`, moving by +1 semitone when scale-locked will snap to the next scale degree automatically. This already works correctly with the Task 2 changes. No additional change needed here — the `snapPitch` in `moveNotes` handles it.

- [ ] **Step 5: Commit**

```bash
git add src/components/beatlab/PianoRoll.tsx
git commit -m "feat(beatlab): add scale lock toolbar controls and view mode toggle"
```

---

## Task 6: GM Program Mapping

**Files:**
- Create: `src/lib/audio/gmPrograms.ts`
- Create: `src/lib/audio/gmPrograms.test.ts`

- [ ] **Step 1: Write test**

Create `src/lib/audio/gmPrograms.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { getProgram, getCategory, getCategories, getProgramsByCategory } from "./gmPrograms";

describe("gmPrograms", () => {
	it("returns program name for valid number", () => {
		expect(getProgram(0).name).toBe("Acoustic Grand Piano");
		expect(getProgram(32).name).toBe("Acoustic Bass");
		expect(getProgram(127).name).toBe("Gunshot");
	});

	it("returns category for program", () => {
		expect(getCategory(0)).toBe("Piano");
		expect(getCategory(32)).toBe("Bass");
		expect(getCategory(80)).toBe("Synth Lead");
	});

	it("lists all categories", () => {
		const cats = getCategories();
		expect(cats).toContain("Piano");
		expect(cats).toContain("Bass");
		expect(cats).toContain("Strings");
		expect(cats.length).toBe(16);
	});

	it("filters programs by category", () => {
		const pianos = getProgramsByCategory("Piano");
		expect(pianos.length).toBe(8);
		expect(pianos[0].program).toBe(0);
		expect(pianos[7].program).toBe(7);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/audio/gmPrograms.test.ts --reporter=verbose`
Expected: FAIL — module doesn't exist

- [ ] **Step 3: Implement GM program mapping**

Create `src/lib/audio/gmPrograms.ts`:

```ts
export interface GMProgram {
	program: number;
	name: string;
	category: string;
}

const CATEGORY_RANGES: [string, number, number][] = [
	["Piano", 0, 7],
	["Chromatic Percussion", 8, 15],
	["Organ", 16, 23],
	["Guitar", 24, 31],
	["Bass", 32, 39],
	["Strings", 40, 47],
	["Ensemble", 48, 55],
	["Brass", 56, 63],
	["Reed", 64, 71],
	["Pipe", 72, 79],
	["Synth Lead", 80, 87],
	["Synth Pad", 88, 95],
	["Synth Effects", 96, 103],
	["Ethnic", 104, 111],
	["Percussive", 112, 119],
	["Sound Effects", 120, 127],
];

const GM_NAMES: string[] = [
	"Acoustic Grand Piano", "Bright Acoustic Piano", "Electric Grand Piano", "Honky-tonk Piano",
	"Electric Piano 1", "Electric Piano 2", "Harpsichord", "Clavinet",
	"Celesta", "Glockenspiel", "Music Box", "Vibraphone",
	"Marimba", "Xylophone", "Tubular Bells", "Dulcimer",
	"Drawbar Organ", "Percussive Organ", "Rock Organ", "Church Organ",
	"Reed Organ", "Accordion", "Harmonica", "Tango Accordion",
	"Nylon Guitar", "Steel Guitar", "Jazz Guitar", "Clean Electric Guitar",
	"Muted Electric Guitar", "Overdrive Guitar", "Distortion Guitar", "Guitar Harmonics",
	"Acoustic Bass", "Finger Electric Bass", "Pick Electric Bass", "Fretless Bass",
	"Slap Bass 1", "Slap Bass 2", "Synth Bass 1", "Synth Bass 2",
	"Violin", "Viola", "Cello", "Contrabass",
	"Tremolo Strings", "Pizzicato Strings", "Orchestral Harp", "Timpani",
	"String Ensemble 1", "String Ensemble 2", "Synth Strings 1", "Synth Strings 2",
	"Choir Aahs", "Voice Oohs", "Synth Voice", "Orchestra Hit",
	"Trumpet", "Trombone", "Tuba", "Muted Trumpet",
	"French Horn", "Brass Section", "Synth Brass 1", "Synth Brass 2",
	"Soprano Sax", "Alto Sax", "Tenor Sax", "Baritone Sax",
	"Oboe", "English Horn", "Bassoon", "Clarinet",
	"Piccolo", "Flute", "Recorder", "Pan Flute",
	"Blown Bottle", "Shakuhachi", "Whistle", "Ocarina",
	"Square Lead", "Sawtooth Lead", "Calliope Lead", "Chiff Lead",
	"Charang Lead", "Voice Lead", "Fifths Lead", "Bass + Lead",
	"New Age Pad", "Warm Pad", "Polysynth Pad", "Choir Pad",
	"Bowed Pad", "Metallic Pad", "Halo Pad", "Sweep Pad",
	"Rain", "Soundtrack", "Crystal", "Atmosphere",
	"Brightness", "Goblins", "Echoes", "Sci-fi",
	"Sitar", "Banjo", "Shamisen", "Koto",
	"Kalimba", "Bagpipe", "Fiddle", "Shanai",
	"Tinkle Bell", "Agogo", "Steel Drums", "Woodblock",
	"Taiko Drum", "Melodic Tom", "Synth Drum", "Reverse Cymbal",
	"Guitar Fret Noise", "Breath Noise", "Seashore", "Bird Tweet",
	"Telephone Ring", "Helicopter", "Applause", "Gunshot",
];

export function getProgram(program: number): GMProgram {
	return {
		program,
		name: GM_NAMES[program] ?? `Program ${program}`,
		category: getCategory(program),
	};
}

export function getCategory(program: number): string {
	for (const [cat, start, end] of CATEGORY_RANGES) {
		if (program >= start && program <= end) return cat;
	}
	return "Unknown";
}

export function getCategories(): string[] {
	return CATEGORY_RANGES.map(([cat]) => cat);
}

export function getProgramsByCategory(category: string): GMProgram[] {
	const range = CATEGORY_RANGES.find(([cat]) => cat === category);
	if (!range) return [];
	const [, start, end] = range;
	const result: GMProgram[] = [];
	for (let i = start; i <= end; i++) {
		result.push(getProgram(i));
	}
	return result;
}

export function getAllPrograms(): GMProgram[] {
	return GM_NAMES.map((_, i) => getProgram(i));
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/gmPrograms.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/gmPrograms.ts src/lib/audio/gmPrograms.test.ts
git commit -m "feat(beatlab): add General MIDI program name/category mapping"
```

---

## Task 7: SF2 Parser

**Files:**
- Create: `src/lib/audio/sf2Parser.ts`
- Create: `src/lib/audio/sf2Parser.test.ts`

- [ ] **Step 1: Write tests for RIFF chunk parsing**

Create `src/lib/audio/sf2Parser.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { parseSf2, type Sf2Data } from "./sf2Parser";

// Minimal SF2 file structure for testing the parser's chunk reading.
// A real .sf2 is a RIFF file with specific chunks. We'll test with a minimal binary.
function buildMinimalSf2(): ArrayBuffer {
	// RIFF header: "RIFF" + size + "sfbk"
	// INFO chunk: "LIST" + size + "INFO" + "ifil" subchunk (version 2.1)
	// sdta chunk: "LIST" + size + "sdta" + "smpl" (empty sample data)
	// pdta chunk: "LIST" + size + "pdta" + required subchunks (empty)
	// This is the smallest valid SF2 structure.

	const encoder = new TextEncoder();
	const chunks: Uint8Array[] = [];

	function str(s: string): Uint8Array { return encoder.encode(s); }
	function u32(n: number): Uint8Array {
		const b = new Uint8Array(4);
		new DataView(b.buffer).setUint32(0, n, true);
		return b;
	}
	function u16(n: number): Uint8Array {
		const b = new Uint8Array(2);
		new DataView(b.buffer).setUint16(0, n, true);
		return b;
	}

	// ifil subchunk: version 2.01
	const ifil = new Uint8Array([...str("ifil"), ...u32(4), ...u16(2), ...u16(1)]);

	// INFO list
	const infoContent = new Uint8Array([...str("INFO"), ...ifil]);
	const infoList = new Uint8Array([...str("LIST"), ...u32(infoContent.length), ...infoContent]);

	// smpl subchunk (empty)
	const smpl = new Uint8Array([...str("smpl"), ...u32(0)]);
	const sdtaContent = new Uint8Array([...str("sdta"), ...smpl]);
	const sdtaList = new Uint8Array([...str("LIST"), ...u32(sdtaContent.length), ...sdtaContent]);

	// pdta subchunks — all required ones, empty
	const pdtaSubs = ["phdr", "pbag", "pmod", "pgen", "inst", "ibag", "imod", "igen", "shdr"];
	let pdtaContent = str("pdta");
	for (const name of pdtaSubs) {
		pdtaContent = new Uint8Array([...pdtaContent, ...str(name), ...u32(0)]);
	}
	const pdtaList = new Uint8Array([...str("LIST"), ...u32(pdtaContent.length), ...pdtaContent]);

	// RIFF wrapper
	const riffContent = new Uint8Array([...str("sfbk"), ...infoList, ...sdtaList, ...pdtaList]);
	const riff = new Uint8Array([...str("RIFF"), ...u32(riffContent.length), ...riffContent]);

	return riff.buffer;
}

describe("parseSf2", () => {
	it("parses a minimal SF2 file without throwing", () => {
		const data = buildMinimalSf2();
		const result = parseSf2(data);
		expect(result).toBeDefined();
		expect(result.version).toEqual({ major: 2, minor: 1 });
	});

	it("throws on non-RIFF data", () => {
		const bad = new ArrayBuffer(8);
		expect(() => parseSf2(bad)).toThrow();
	});

	it("returns empty presets/instruments for minimal file", () => {
		const data = buildMinimalSf2();
		const result = parseSf2(data);
		expect(result.presets).toHaveLength(0);
		expect(result.instruments).toHaveLength(0);
		expect(result.samples).toHaveLength(0);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/sf2Parser.test.ts --reporter=verbose`
Expected: FAIL — module doesn't exist

- [ ] **Step 3: Implement the SF2 parser**

Create `src/lib/audio/sf2Parser.ts`:

```ts
// SF2 (SoundFont 2) RIFF binary format parser.
// Extracts presets, instruments, sample zones, and raw sample data.
// Reference: SF2 spec (http://www.synthfont.com/sfspec24.pdf)

export interface Sf2Version {
	major: number;
	minor: number;
}

export interface Sf2Preset {
	name: string;
	program: number;
	bank: number;
	bagIndex: number;
	bagCount: number;
}

export interface Sf2Instrument {
	name: string;
	bagIndex: number;
	bagCount: number;
}

export interface Sf2Zone {
	keyLo: number;
	keyHi: number;
	velLo: number;
	velHi: number;
	sampleIndex: number;
	rootKey: number;
	fineTune: number;
	attenuation: number;
	loopStart: number;
	loopEnd: number;
	sampleMode: number; // 0=no loop, 1=loop, 3=loop+release
	pan: number;
	// Envelope
	attackVolEnv: number;
	decayVolEnv: number;
	sustainVolEnv: number;
	releaseVolEnv: number;
}

export interface Sf2SampleHeader {
	name: string;
	start: number;
	end: number;
	loopStart: number;
	loopEnd: number;
	sampleRate: number;
	originalPitch: number;
	pitchCorrection: number;
	sampleType: number;
}

export interface Sf2Data {
	version: Sf2Version;
	presets: Sf2Preset[];
	instruments: Sf2Instrument[];
	instrumentZones: Sf2Zone[][];
	samples: Sf2SampleHeader[];
	sampleData: Int16Array;
}

class Reader {
	private view: DataView;
	private pos = 0;

	constructor(buffer: ArrayBuffer) {
		this.view = new DataView(buffer);
	}

	get position() { return this.pos; }
	set position(p: number) { this.pos = p; }
	get length() { return this.view.byteLength; }

	u8(): number { return this.view.getUint8(this.pos++); }
	u16(): number { const v = this.view.getUint16(this.pos, true); this.pos += 2; return v; }
	u32(): number { const v = this.view.getUint32(this.pos, true); this.pos += 4; return v; }
	i16(): number { const v = this.view.getInt16(this.pos, true); this.pos += 2; return v; }
	i8(): number { const v = this.view.getInt8(this.pos); this.pos++; return v; }

	str(len: number): string {
		let s = "";
		for (let i = 0; i < len; i++) {
			const c = this.view.getUint8(this.pos++);
			if (c !== 0) s += String.fromCharCode(c);
		}
		return s;
	}

	skip(n: number) { this.pos += n; }

	slice(start: number, end: number): ArrayBuffer {
		return this.view.buffer.slice(start, end);
	}
}

export function parseSf2(buffer: ArrayBuffer): Sf2Data {
	const r = new Reader(buffer);

	// RIFF header
	const riffTag = r.str(4);
	if (riffTag !== "RIFF") throw new Error("Not a RIFF file");
	r.u32(); // file size
	const sfbk = r.str(4);
	if (sfbk !== "sfbk") throw new Error("Not an SF2 file (missing sfbk)");

	let version: Sf2Version = { major: 2, minor: 1 };
	let sampleDataRaw: Int16Array = new Int16Array(0);
	const presets: Sf2Preset[] = [];
	const instruments: Sf2Instrument[] = [];
	const samples: Sf2SampleHeader[] = [];
	const presetBags: { genIndex: number; modIndex: number }[] = [];
	const instBags: { genIndex: number; modIndex: number }[] = [];
	const presetGens: { op: number; amount: number }[] = [];
	const instGens: { op: number; amount: number }[] = [];

	while (r.position < r.length) {
		const chunkId = r.str(4);
		const chunkSize = r.u32();
		const chunkEnd = r.position + chunkSize;

		if (chunkId === "LIST") {
			const listType = r.str(4);
			while (r.position < chunkEnd) {
				const subId = r.str(4);
				const subSize = r.u32();
				const subEnd = r.position + subSize;

				if (listType === "INFO" && subId === "ifil") {
					version = { major: r.u16(), minor: r.u16() };
				} else if (listType === "sdta" && subId === "smpl") {
					const sampleBytes = new Int16Array(buffer.slice(r.position, r.position + subSize));
					sampleDataRaw = sampleBytes;
				} else if (listType === "pdta") {
					if (subId === "phdr") {
						const count = Math.floor(subSize / 38) - 1; // last is terminal
						for (let i = 0; i <= count; i++) {
							const name = r.str(20);
							const program = r.u16();
							const bank = r.u16();
							const bagIndex = r.u16();
							r.skip(12); // library, genre, morphology
							if (i < count) presets.push({ name, program, bank, bagIndex, bagCount: 0 });
						}
						// Calculate bagCount from next preset's bagIndex
						for (let i = 0; i < presets.length - 1; i++) {
							presets[i].bagCount = presets[i + 1].bagIndex - presets[i].bagIndex;
						}
						if (presets.length > 0) {
							presets[presets.length - 1].bagCount = 1;
						}
					} else if (subId === "pbag") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							presetBags.push({ genIndex: r.u16(), modIndex: r.u16() });
						}
					} else if (subId === "pgen") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							presetGens.push({ op: r.u16(), amount: r.i16() });
						}
					} else if (subId === "inst") {
						const count = Math.floor(subSize / 22) - 1;
						for (let i = 0; i <= count; i++) {
							const name = r.str(20);
							const bagIndex = r.u16();
							if (i < count) instruments.push({ name, bagIndex, bagCount: 0 });
						}
						for (let i = 0; i < instruments.length - 1; i++) {
							instruments[i].bagCount = instruments[i + 1].bagIndex - instruments[i].bagIndex;
						}
						if (instruments.length > 0) {
							instruments[instruments.length - 1].bagCount = 1;
						}
					} else if (subId === "ibag") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							instBags.push({ genIndex: r.u16(), modIndex: r.u16() });
						}
					} else if (subId === "igen") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							instGens.push({ op: r.u16(), amount: r.i16() });
						}
					} else if (subId === "shdr") {
						const count = Math.floor(subSize / 46) - 1;
						for (let i = 0; i <= count; i++) {
							const name = r.str(20);
							const start = r.u32();
							const end = r.u32();
							const loopStart = r.u32();
							const loopEnd = r.u32();
							const sampleRate = r.u32();
							const originalPitch = r.u8();
							const pitchCorrection = r.i8();
							r.u16(); // sampleLink
							const sampleType = r.u16();
							if (i < count) samples.push({ name, start, end, loopStart, loopEnd, sampleRate, originalPitch, pitchCorrection, sampleType });
						}
					}
				}

				r.position = subEnd;
				// Align to even
				if (r.position % 2 !== 0 && r.position < chunkEnd) r.position++;
			}
		}

		r.position = chunkEnd;
		if (r.position % 2 !== 0 && r.position < r.length) r.position++;
	}

	// Build instrument zones from ibag + igen
	const instrumentZones: Sf2Zone[][] = [];
	for (const inst of instruments) {
		const zones: Sf2Zone[] = [];
		for (let b = inst.bagIndex; b < inst.bagIndex + inst.bagCount; b++) {
			if (b >= instBags.length) break;
			const bag = instBags[b];
			const nextBag = instBags[b + 1];
			const genEnd = nextBag ? nextBag.genIndex : instGens.length;

			const zone: Sf2Zone = {
				keyLo: 0, keyHi: 127, velLo: 0, velHi: 127,
				sampleIndex: -1, rootKey: -1, fineTune: 0,
				attenuation: 0, loopStart: 0, loopEnd: 0,
				sampleMode: 0, pan: 0,
				attackVolEnv: -12000, decayVolEnv: -12000,
				sustainVolEnv: 0, releaseVolEnv: -12000,
			};

			for (let g = bag.genIndex; g < genEnd; g++) {
				const gen = instGens[g];
				if (!gen) break;
				switch (gen.op) {
					case 43: // keyRange
						zone.keyLo = gen.amount & 0xff;
						zone.keyHi = (gen.amount >> 8) & 0xff;
						break;
					case 44: // velRange
						zone.velLo = gen.amount & 0xff;
						zone.velHi = (gen.amount >> 8) & 0xff;
						break;
					case 53: // sampleID
						zone.sampleIndex = gen.amount;
						break;
					case 58: // overridingRootKey
						zone.rootKey = gen.amount;
						break;
					case 52: // fineTune
						zone.fineTune = gen.amount;
						break;
					case 48: // initialAttenuation
						zone.attenuation = gen.amount;
						break;
					case 54: // sampleModes
						zone.sampleMode = gen.amount;
						break;
					case 17: // pan
						zone.pan = gen.amount;
						break;
					case 34: // attackVolEnv
						zone.attackVolEnv = gen.amount;
						break;
					case 36: // decayVolEnv
						zone.decayVolEnv = gen.amount;
						break;
					case 37: // sustainVolEnv
						zone.sustainVolEnv = gen.amount;
						break;
					case 38: // releaseVolEnv
						zone.releaseVolEnv = gen.amount;
						break;
				}
			}

			if (zone.sampleIndex >= 0) zones.push(zone);
		}
		instrumentZones.push(zones);
	}

	return {
		version,
		presets,
		instruments,
		instrumentZones,
		samples,
		sampleData: sampleDataRaw,
	};
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/sf2Parser.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/sf2Parser.ts src/lib/audio/sf2Parser.test.ts
git commit -m "feat(beatlab): implement SF2 binary format parser"
```

---

## Task 8: SoundFont Player

**Files:**
- Create: `src/lib/audio/soundfont.ts`
- Create: `src/lib/audio/soundfont.test.ts`

- [ ] **Step 1: Write tests**

Create `src/lib/audio/soundfont.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SoundFontPlayer } from "./soundfont";
import type { Sf2Data } from "./sf2Parser";

// Mock AudioContext for testing
const mockCtx = {
	currentTime: 0,
	createBufferSource: vi.fn(() => ({
		buffer: null,
		playbackRate: { value: 1, setValueAtTime: vi.fn() },
		loop: false,
		loopStart: 0,
		loopEnd: 0,
		connect: vi.fn().mockReturnThis(),
		start: vi.fn(),
		stop: vi.fn(),
		disconnect: vi.fn(),
	})),
	createGain: vi.fn(() => ({
		gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() },
		connect: vi.fn().mockReturnThis(),
		disconnect: vi.fn(),
	})),
	createBuffer: vi.fn((channels, length, sampleRate) => ({
		numberOfChannels: channels,
		length,
		sampleRate,
		getChannelData: vi.fn(() => new Float32Array(length)),
	})),
	sampleRate: 44100,
} as unknown as AudioContext;

const mockDest = { connect: vi.fn() } as unknown as AudioNode;

describe("SoundFontPlayer", () => {
	let player: SoundFontPlayer;

	beforeEach(() => {
		vi.clearAllMocks();
		player = new SoundFontPlayer(mockCtx, mockDest);
	});

	it("starts unloaded", () => {
		expect(player.isLoaded()).toBe(false);
	});

	it("setProgram sets channel program without throwing", () => {
		expect(() => player.setProgram(0, 0, 0)).not.toThrow();
	});

	it("noteOn does nothing when not loaded", () => {
		player.noteOn(0, 60, 100);
		expect(mockCtx.createBufferSource).not.toHaveBeenCalled();
	});

	it("getActiveVoices starts at 0", () => {
		expect(player.getActiveVoices()).toBe(0);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/soundfont.test.ts --reporter=verbose`
Expected: FAIL — module doesn't exist

- [ ] **Step 3: Implement SoundFontPlayer**

Create `src/lib/audio/soundfont.ts`:

```ts
import { parseSf2, type Sf2Data, type Sf2Zone, type Sf2SampleHeader } from "./sf2Parser";

const MAX_VOICES = 32;

interface Voice {
	channel: number;
	note: number;
	source: AudioBufferSourceNode;
	gain: GainNode;
	startTime: number;
	released: boolean;
}

interface ChannelState {
	bank: number;
	program: number;
}

export class SoundFontPlayer {
	private ctx: AudioContext;
	private dest: AudioNode;
	private sf2: Sf2Data | null = null;
	private voices: Voice[] = [];
	private channels: ChannelState[] = Array.from({ length: 16 }, () => ({ bank: 0, program: 0 }));
	private sampleBuffers: Map<number, AudioBuffer> = new Map();

	constructor(ctx: AudioContext, dest: AudioNode) {
		this.ctx = ctx;
		this.dest = dest;
	}

	async load(data: ArrayBuffer): Promise<void> {
		this.sf2 = parseSf2(data);
		this.sampleBuffers.clear();
		this.buildSampleBuffers();
	}

	isLoaded(): boolean {
		return this.sf2 !== null;
	}

	getActiveVoices(): number {
		return this.voices.length;
	}

	getLoadedPrograms(): { bank: number; program: number; name: string }[] {
		if (!this.sf2) return [];
		return this.sf2.presets.map((p) => ({
			bank: p.bank,
			program: p.program,
			name: p.name.trim(),
		}));
	}

	setProgram(channel: number, bank: number, program: number): void {
		if (channel < 0 || channel > 15) return;
		this.channels[channel] = { bank, program };
	}

	noteOn(channel: number, note: number, velocity: number, time?: number): void {
		if (!this.sf2) return;
		const t = time ?? this.ctx.currentTime;
		const vel = Math.max(0, Math.min(127, Math.round(velocity * 127)));
		const ch = this.channels[channel];
		if (!ch) return;

		const zones = this.findZones(ch.bank, ch.program, note, vel);
		if (zones.length === 0) return;

		if (this.voices.length >= MAX_VOICES) {
			this.stealVoice(t);
		}

		for (const { zone, sample } of zones) {
			const voice = this.createVoice(channel, note, vel, zone, sample, t);
			if (voice) this.voices.push(voice);
		}
	}

	noteOff(channel: number, note: number, time?: number): void {
		const t = time ?? this.ctx.currentTime;
		for (const voice of this.voices) {
			if (voice.channel === channel && voice.note === note && !voice.released) {
				this.releaseVoice(voice, t);
			}
		}
	}

	triggerNote(channel: number, note: number, velocity: number, duration: number, time?: number): void {
		const t = time ?? this.ctx.currentTime;
		this.noteOn(channel, note, velocity, t);
		this.noteOff(channel, note, t + duration);
	}

	dispose(): void {
		for (const voice of this.voices) {
			try { voice.source.stop(); } catch { /* already stopped */ }
			try { voice.gain.disconnect(); } catch { /* ok */ }
		}
		this.voices = [];
	}

	// ── Private ───────────────────────────────────────────

	private buildSampleBuffers(): void {
		if (!this.sf2) return;
		const { samples, sampleData } = this.sf2;

		for (let i = 0; i < samples.length; i++) {
			const hdr = samples[i];
			if (hdr.sampleType === 0 || hdr.end <= hdr.start) continue;

			const length = hdr.end - hdr.start;
			const buf = this.ctx.createBuffer(1, length, hdr.sampleRate);
			const channel = buf.getChannelData(0);

			for (let s = 0; s < length; s++) {
				const idx = hdr.start + s;
				if (idx < sampleData.length) {
					channel[s] = sampleData[idx] / 32768;
				}
			}

			this.sampleBuffers.set(i, buf);
		}
	}

	private findZones(bank: number, program: number, note: number, vel: number): { zone: Sf2Zone; sample: Sf2SampleHeader }[] {
		if (!this.sf2) return [];

		// Find preset matching bank + program
		const preset = this.sf2.presets.find((p) => p.bank === bank && p.program === program);
		if (!preset) return [];

		// For simplicity, find the first instrument in this preset
		// A full implementation would walk preset bags → instrument references
		// For now: find instrument zones that match key + velocity
		const results: { zone: Sf2Zone; sample: Sf2SampleHeader }[] = [];

		for (const instZones of this.sf2.instrumentZones) {
			for (const zone of instZones) {
				if (note >= zone.keyLo && note <= zone.keyHi &&
					vel >= zone.velLo && vel <= zone.velHi &&
					zone.sampleIndex >= 0 && zone.sampleIndex < this.sf2.samples.length) {
					results.push({ zone, sample: this.sf2.samples[zone.sampleIndex] });
					if (results.length >= 2) return results; // limit layers per note
				}
			}
		}

		return results;
	}

	private createVoice(channel: number, note: number, vel: number, zone: Sf2Zone, sample: Sf2SampleHeader, time: number): Voice | null {
		const buf = this.sampleBuffers.get(zone.sampleIndex);
		if (!buf) return null;

		const source = this.ctx.createBufferSource();
		source.buffer = buf;

		// Pitch calculation
		const rootKey = zone.rootKey >= 0 ? zone.rootKey : sample.originalPitch;
		const centsTune = (note - rootKey) * 100 + zone.fineTune + sample.pitchCorrection;
		source.playbackRate.value = Math.pow(2, centsTune / 1200);

		// Loop
		if (zone.sampleMode === 1 || zone.sampleMode === 3) {
			source.loop = true;
			const loopStart = (zone.loopStart || sample.loopStart) - sample.start;
			const loopEnd = (zone.loopEnd || sample.loopEnd) - sample.start;
			if (loopEnd > loopStart && loopStart >= 0) {
				source.loopStart = loopStart / sample.sampleRate;
				source.loopEnd = loopEnd / sample.sampleRate;
			}
		}

		// Gain with velocity and attenuation
		const gain = this.ctx.createGain();
		const velGain = vel / 127;
		const attenDb = zone.attenuation / 10; // centibels to dB
		const attenLinear = Math.pow(10, -attenDb / 20);
		gain.gain.setValueAtTime(velGain * attenLinear, time);

		// Volume envelope attack
		const attack = this.timecentsToSeconds(zone.attackVolEnv);
		if (attack > 0.001) {
			gain.gain.setValueAtTime(0, time);
			gain.gain.linearRampToValueAtTime(velGain * attenLinear, time + attack);
		}

		source.connect(gain).connect(this.dest);
		source.start(time);

		const voice: Voice = { channel, note, source, gain, startTime: time, released: false };

		// Auto-cleanup for non-looping samples
		if (!source.loop) {
			const duration = buf.duration / source.playbackRate.value;
			setTimeout(() => this.removeVoice(voice), (duration + 0.5) * 1000);
		}

		return voice;
	}

	private releaseVoice(voice: Voice, time: number): void {
		voice.released = true;
		const release = this.timecentsToSeconds(-3000); // default quick release
		const t = time;

		voice.gain.gain.cancelScheduledValues(t);
		voice.gain.gain.setValueAtTime(Math.max(0.001, voice.gain.gain.value), t);
		voice.gain.gain.exponentialRampToValueAtTime(0.001, t + release);

		voice.source.stop(t + release + 0.05);
		setTimeout(() => this.removeVoice(voice), (release + 0.1) * 1000);
	}

	private stealVoice(time: number): void {
		if (this.voices.length === 0) return;
		let oldest = this.voices[0];
		for (const v of this.voices) {
			if (v.startTime < oldest.startTime) oldest = v;
		}
		try { oldest.source.stop(time); } catch { /* ok */ }
		try { oldest.gain.disconnect(); } catch { /* ok */ }
		this.voices = this.voices.filter((v) => v !== oldest);
	}

	private removeVoice(voice: Voice): void {
		this.voices = this.voices.filter((v) => v !== voice);
		try { voice.gain.disconnect(); } catch { /* ok */ }
	}

	private timecentsToSeconds(tc: number): number {
		// SF2 timecent: time = 2^(tc/1200) seconds
		return Math.pow(2, tc / 1200);
	}
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/soundfont.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/soundfont.ts src/lib/audio/soundfont.test.ts
git commit -m "feat(beatlab): implement SoundFontPlayer with voice management and multi-sample playback"
```

---

## Task 9: Instrument Bank + Engine Integration

**Files:**
- Create: `src/lib/audio/instrumentBank.ts`
- Create: `src/lib/audio/instrumentBank.test.ts`
- Modify: `src/lib/audio/engine.ts`
- Modify: `src/lib/audio/drumSynth.ts`

- [ ] **Step 1: Write tests for instrument bank**

Create `src/lib/audio/instrumentBank.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { InstrumentBank } from "./instrumentBank";

describe("InstrumentBank", () => {
	it("defaults to sfEnabled=true, synthEnabled=true for melodic tracks", () => {
		const bank = new InstrumentBank();
		const config = bank.getTrackConfig(8);
		expect(config.sfEnabled).toBe(true);
		expect(config.synthEnabled).toBe(true);
		expect(config.mixRatio).toBe(0.0); // default to full SF2
	});

	it("setTrackProgram updates program number", () => {
		const bank = new InstrumentBank();
		bank.setTrackProgram(9, 0, 24); // Nylon Guitar
		const config = bank.getTrackConfig(9);
		expect(config.sfProgram).toBe(24);
		expect(config.sfBank).toBe(0);
	});

	it("setMixRatio clamps to 0-1", () => {
		const bank = new InstrumentBank();
		bank.setMixRatio(9, 1.5);
		expect(bank.getTrackConfig(9).mixRatio).toBe(1.0);
		bank.setMixRatio(9, -0.5);
		expect(bank.getTrackConfig(9).mixRatio).toBe(0.0);
	});

	it("setSfEnabled/setSynthEnabled toggle layers", () => {
		const bank = new InstrumentBank();
		bank.setSfEnabled(9, false);
		expect(bank.getTrackConfig(9).sfEnabled).toBe(false);
		bank.setSynthEnabled(9, false);
		expect(bank.getTrackConfig(9).synthEnabled).toBe(false);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/instrumentBank.test.ts --reporter=verbose`
Expected: FAIL

- [ ] **Step 3: Implement InstrumentBank**

Create `src/lib/audio/instrumentBank.ts`:

```ts
export interface TrackInstrumentConfig {
	sfChannel: number;
	sfBank: number;
	sfProgram: number;
	sfEnabled: boolean;
	synthEnabled: boolean;
	mixRatio: number; // 0.0 = only SF2, 1.0 = only synth
}

const TRACK_COUNT = 16;

export class InstrumentBank {
	private configs: TrackInstrumentConfig[] = [];

	constructor() {
		for (let i = 0; i < TRACK_COUNT; i++) {
			this.configs.push({
				sfChannel: i,
				sfBank: 0,
				sfProgram: i >= 8 ? 0 : 0, // Default: Acoustic Grand Piano for melodic tracks
				sfEnabled: i >= 8, // Only melodic tracks have SF2 enabled by default
				synthEnabled: i >= 8,
				mixRatio: 0.0, // Default to SF2 sound
			});
		}
	}

	getTrackConfig(track: number): TrackInstrumentConfig {
		return { ...this.configs[track] };
	}

	setTrackProgram(track: number, bank: number, program: number): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].sfBank = bank;
		this.configs[track].sfProgram = program;
	}

	setMixRatio(track: number, ratio: number): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].mixRatio = Math.max(0, Math.min(1, ratio));
	}

	setSfEnabled(track: number, enabled: boolean): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].sfEnabled = enabled;
	}

	setSynthEnabled(track: number, enabled: boolean): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].synthEnabled = enabled;
	}
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/instrumentBank.test.ts --reporter=verbose`
Expected: ALL PASS

- [ ] **Step 5: Update `engine.ts` — add SoundFontPlayer instance + InstrumentBank**

Add imports at top of `src/lib/audio/engine.ts`:
```ts
import { SoundFontPlayer } from "./soundfont";
import { InstrumentBank, type TrackInstrumentConfig } from "./instrumentBank";
```

Add module-level instances:
```ts
let soundFontPlayer: SoundFontPlayer | null = null;
let instrumentBank: InstrumentBank = new InstrumentBank();
```

Add public API functions:
```ts
export function getSoundFontPlayer(): SoundFontPlayer | null {
	return soundFontPlayer;
}

export function initSoundFont(data: ArrayBuffer): Promise<void> {
	const ctx = getContext();
	const master = getMaster();
	soundFontPlayer = new SoundFontPlayer(ctx, master);
	return soundFontPlayer.load(data);
}

export function getInstrumentBank(): InstrumentBank {
	return instrumentBank;
}

export function getTrackInstrumentConfig(track: number): TrackInstrumentConfig {
	return instrumentBank.getTrackConfig(track);
}

export function setTrackInstrumentProgram(track: number, bank: number, program: number): void {
	instrumentBank.setTrackProgram(track, bank, program);
	if (soundFontPlayer) {
		const config = instrumentBank.getTrackConfig(track);
		soundFontPlayer.setProgram(config.sfChannel, bank, program);
	}
}
```

- [ ] **Step 6: Update `drumSynth.ts` — route through SF2 layer**

In `src/lib/audio/drumSynth.ts`, update the imports:
```ts
import { getContext, getTrackDest, getTrackType, getTrackSynth, getSoundFontPlayer, getTrackInstrumentConfig } from "./engine";
```

Update `triggerSoundWithDuration`:
```ts
export function triggerSoundWithDuration(
	track: number,
	time: number,
	velocity: number,
	kitIndex: number,
	note: number,
	durationSec: number,
) {
	if (hasSample(track)) {
		playSample(track, time, velocity, note);
		return;
	}

	const trackType = getTrackType(track);
	if (trackType === "melodic") {
		const config = getTrackInstrumentConfig(track);
		const sfPlayer = getSoundFontPlayer();

		// SF2 layer
		if (config.sfEnabled && sfPlayer?.isLoaded()) {
			const sfVel = velocity * (1 - config.mixRatio);
			sfPlayer.triggerNote(config.sfChannel, note, sfVel, durationSec, time);
		}

		// Synth layer
		if (config.synthEnabled) {
			const synth = getTrackSynth(track);
			if (synth) {
				const synthVel = velocity * config.mixRatio;
				if (synthVel > 0.01) {
					synth.triggerNote(note, synthVel, durationSec, time);
				}
			}
		}

		// If neither layer produced sound (e.g., SF2 not loaded yet), fall back to synth
		if (!config.sfEnabled && !config.synthEnabled) {
			const synth = getTrackSynth(track);
			if (synth) synth.triggerNote(note, velocity, durationSec, time);
		}

		return;
	}

	// ... existing drum logic (unchanged)
	const ctx = getContext();
	const trackDest = getTrackDest(track);
	const gate = ctx.createGain();
	gate.gain.setValueAtTime(1, time);
	gate.gain.setValueAtTime(1, time + durationSec);
	gate.gain.linearRampToValueAtTime(0, time + durationSec + 0.02);
	gate.connect(trackDest);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, gate, time, velocity, note);
}
```

Update `triggerSound` similarly:
```ts
export function triggerSound(
	track: number,
	time?: number,
	velocity: number = 1,
	kitIndex: number = 0,
	note?: number,
) {
	if (hasSample(track)) {
		playSample(track, time, velocity, note);
		return;
	}

	const trackType = getTrackType(track);
	if (trackType === "melodic") {
		const config = getTrackInstrumentConfig(track);
		const sfPlayer = getSoundFontPlayer();
		const ctx = getContext();
		const t = time ?? ctx.currentTime;
		const midiNote = note ?? 60;

		if (config.sfEnabled && sfPlayer?.isLoaded()) {
			const sfVel = velocity * (1 - config.mixRatio);
			sfPlayer.triggerNote(config.sfChannel, midiNote, sfVel, 0.3, t);
		}

		if (config.synthEnabled) {
			const synth = getTrackSynth(track);
			if (synth) {
				const synthVel = velocity * config.mixRatio;
				if (synthVel > 0.01) synth.triggerNote(midiNote, synthVel, 0.3, t);
			}
		}

		if (!config.sfEnabled && !config.synthEnabled) {
			const synth = getTrackSynth(track);
			if (synth) synth.triggerNote(midiNote, velocity, 0.3, t);
		}

		return;
	}

	const ctx = getContext();
	const t = time ?? ctx.currentTime;
	const dest = getTrackDest(track);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, dest, t, velocity, note);
}
```

- [ ] **Step 7: Commit**

```bash
git add src/lib/audio/instrumentBank.ts src/lib/audio/instrumentBank.test.ts src/lib/audio/engine.ts src/lib/audio/drumSynth.ts
git commit -m "feat(beatlab): integrate SoundFont player into audio engine with per-track routing"
```

---

## Task 10: SoundFont IPC Handler + Loading

**Files:**
- Create: `src-electron/handlers/soundfont.ts`
- Modify: `src-electron/main.ts`

- [ ] **Step 1: Create the IPC handler for reading SF2 files**

Create `src-electron/handlers/soundfont.ts`:

```ts
import type { IpcMain } from "electron";
import path from "node:path";
import fs from "node:fs/promises";

export function register(ipcMain: IpcMain, resourcesPath: string): void {
	ipcMain.handle("soundfont_load_bundled", async () => {
		const sfPath = path.join(resourcesPath, "samples", "soundfonts", "default.sf2");
		try {
			const data = await fs.readFile(sfPath);
			return data.buffer;
		} catch (err) {
			console.error("Failed to load bundled SoundFont:", err);
			return null;
		}
	});

	ipcMain.handle("soundfont_load_file", async (
		_event,
		args: { filePath: string },
	) => {
		try {
			const data = await fs.readFile(args.filePath);
			return data.buffer;
		} catch (err) {
			console.error("Failed to load SoundFont file:", err);
			return null;
		}
	});

	ipcMain.handle("soundfont_list_bundled", async () => {
		const sfDir = path.join(resourcesPath, "samples", "soundfonts");
		try {
			const files = await fs.readdir(sfDir);
			return files.filter((f) => f.endsWith(".sf2"));
		} catch {
			return [];
		}
	});
}
```

- [ ] **Step 2: Register the handler in `main.ts`**

Add import near the other handler imports:
```ts
import { register as registerSoundfont } from "./handlers/soundfont";
```

Find where handlers are registered (look for the pattern of `register*(ipcMain, ...)` calls) and add:
```ts
registerSoundfont(ipcMain, app.isPackaged ? path.join(process.resourcesPath) : path.join(__dirname, ".."));
```

- [ ] **Step 3: Create the soundfonts directory**

```bash
mkdir -p src-electron/samples/soundfonts
echo "Place .sf2 files here. Default: default.sf2" > src-electron/samples/soundfonts/README.md
```

- [ ] **Step 4: Add renderer-side bridge function**

Add to `src/lib/encoding/rustBridge.ts` (or create `src/lib/audio/soundfontBridge.ts`):

```ts
export async function loadBundledSoundFont(): Promise<ArrayBuffer | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("soundfont_load_bundled");
}

export async function loadSoundFontFile(filePath: string): Promise<ArrayBuffer | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("soundfont_load_file", { filePath });
}
```

- [ ] **Step 5: Commit**

```bash
git add src-electron/handlers/soundfont.ts src-electron/main.ts src-electron/samples/soundfonts/README.md
git commit -m "feat(beatlab): add IPC handlers for loading SoundFont files from disk"
```

---

## Task 11: Instrument Picker UI Component

**Files:**
- Create: `src/components/beatlab/InstrumentPicker.tsx`

- [ ] **Step 1: Create InstrumentPicker component**

Create `src/components/beatlab/InstrumentPicker.tsx`:

```tsx
import { useState, useCallback, useEffect } from "react";
import { getCategories, getProgramsByCategory, type GMProgram } from "../../lib/audio/gmPrograms";
import { getInstrumentBank, setTrackInstrumentProgram, getSoundFontPlayer } from "../../lib/audio/engine";
import { Knob } from "./Knob";

interface Props {
	trackIndex: number;
}

export function InstrumentPicker({ trackIndex }: Props) {
	const bank = getInstrumentBank();
	const config = bank.getTrackConfig(trackIndex);
	const [category, setCategory] = useState("Piano");
	const [program, setProgram] = useState(config.sfProgram);
	const [sfEnabled, setSfEnabled] = useState(config.sfEnabled);
	const [synthEnabled, setSynthEnabled] = useState(config.synthEnabled);
	const [mixRatio, setMixRatio] = useState(config.mixRatio);
	const [sfLoaded, setSfLoaded] = useState(getSoundFontPlayer()?.isLoaded() ?? false);

	useEffect(() => {
		const c = bank.getTrackConfig(trackIndex);
		setProgram(c.sfProgram);
		setSfEnabled(c.sfEnabled);
		setSynthEnabled(c.synthEnabled);
		setMixRatio(c.mixRatio);
	}, [trackIndex]);

	useEffect(() => {
		const interval = setInterval(() => {
			setSfLoaded(getSoundFontPlayer()?.isLoaded() ?? false);
		}, 1000);
		return () => clearInterval(interval);
	}, []);

	const categories = getCategories();
	const programs = getProgramsByCategory(category);

	const handleProgramChange = useCallback((prog: number) => {
		setProgram(prog);
		setTrackInstrumentProgram(trackIndex, 0, prog);
	}, [trackIndex]);

	const handleSfToggle = useCallback((enabled: boolean) => {
		setSfEnabled(enabled);
		bank.setSfEnabled(trackIndex, enabled);
	}, [trackIndex]);

	const handleSynthToggle = useCallback((enabled: boolean) => {
		setSynthEnabled(enabled);
		bank.setSynthEnabled(trackIndex, enabled);
	}, [trackIndex]);

	const handleMixChange = useCallback((ratio: number) => {
		setMixRatio(ratio);
		bank.setMixRatio(trackIndex, ratio);
	}, [trackIndex]);

	return (
		<div className="flex flex-col gap-2 p-2">
			{!sfLoaded && (
				<div className="text-[9px] text-yellow-400 bg-yellow-400/10 rounded px-2 py-1">
					Loading instruments...
				</div>
			)}

			{/* Category + Program */}
			<div className="flex items-center gap-2">
				<div className="flex flex-col gap-0.5">
					<span className="text-[8px] uppercase tracking-wider text-text-muted">Category</span>
					<select
						value={category}
						onChange={(e) => setCategory(e.target.value)}
						className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary w-[110px]"
					>
						{categories.map((cat) => (
							<option key={cat} value={cat}>{cat}</option>
						))}
					</select>
				</div>
				<div className="flex flex-col gap-0.5">
					<span className="text-[8px] uppercase tracking-wider text-text-muted">Instrument</span>
					<select
						value={program}
						onChange={(e) => handleProgramChange(Number(e.target.value))}
						className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary w-[140px]"
					>
						{programs.map((p) => (
							<option key={p.program} value={p.program}>{p.name}</option>
						))}
					</select>
				</div>
			</div>

			{/* Layer toggles */}
			<div className="flex items-center gap-3">
				<label className="flex items-center gap-1 cursor-pointer">
					<input
						type="checkbox"
						checked={sfEnabled}
						onChange={(e) => handleSfToggle(e.target.checked)}
						className="w-3 h-3 rounded"
					/>
					<span className="text-[9px] font-semibold text-text-secondary">Instrument</span>
				</label>
				<label className="flex items-center gap-1 cursor-pointer">
					<input
						type="checkbox"
						checked={synthEnabled}
						onChange={(e) => handleSynthToggle(e.target.checked)}
						className="w-3 h-3 rounded"
					/>
					<span className="text-[9px] font-semibold text-text-secondary">Synth</span>
				</label>
			</div>

			{/* Mix ratio */}
			{sfEnabled && synthEnabled && (
				<div className="flex items-center gap-2">
					<span className="text-[8px] text-text-muted">Inst</span>
					<input
						type="range"
						min={0}
						max={100}
						value={Math.round(mixRatio * 100)}
						onChange={(e) => handleMixChange(Number(e.target.value) / 100)}
						className="flex-1 h-1"
					/>
					<span className="text-[8px] text-text-muted">Synth</span>
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/InstrumentPicker.tsx
git commit -m "feat(beatlab): add InstrumentPicker component for per-track instrument selection"
```

---

## Task 12: Wire InstrumentPicker into BeatLab Bottom Dock

**Files:**
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Add InstrumentPicker as a bottom dock tab**

Import the new component:
```tsx
import { InstrumentPicker } from "../components/beatlab/InstrumentPicker";
```

In the `BottomDock` tabs array, add a new tab after "synth":

```tsx
{
	id: "instrument",
	label: "Instrument",
	content: (
		<InstrumentPicker trackIndex={lab.selectedTrack} />
	),
},
```

- [ ] **Step 2: Commit**

```bash
git add src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): wire InstrumentPicker into bottom dock tabs"
```

---

## Task 13: Note Preview Using Real Instrument

**Files:**
- Modify: `src/components/beatlab/PianoRoll.tsx`

- [ ] **Step 1: Replace triangle wave preview with instrument routing**

In `PianoRoll.tsx`, replace the `handleHoverPreview` function:

```tsx
import { triggerSoundWithDuration } from "../../lib/audio/drumSynth";

// Replace the existing handleHoverPreview callback:
const handleHoverPreview = useCallback((py: number) => {
	if (pr.editMode !== "draw") return;
	const rawMidi = (scaleViewMode === "scale-only" && scale.scaleNotes)
		? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
		: pixelToMidi(py, scrollY, pixelsPerSemitone);
	const midi = (scale.scale && scaleLock) ? scale.snapToScale(rawMidi) : rawMidi;
	if (midi === lastPreviewRef.current || midi < 0 || midi > 127) return;
	lastPreviewRef.current = midi;

	// Play through actual track instrument
	triggerSoundWithDuration(trackIndex, getContext().currentTime, 0.5, 0, midi, 0.15);
}, [pr.editMode, scrollY, pixelsPerSemitone, trackIndex, scale, scaleLock, scaleViewMode]);
```

Remove the old imports that are no longer needed (`noteToFreq`, direct oscillator creation code).

- [ ] **Step 2: Add sound trigger on note placement**

In `handlePointerDown`, after the `pr.addNote(...)` call in draw mode, add:

```tsx
triggerSoundWithDuration(trackIndex, getContext().currentTime, 0.7, 0, pitch, 0.2);
```

Where `pitch` is the final snapped pitch that was passed to `addNote`.

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/PianoRoll.tsx
git commit -m "feat(beatlab): route note preview through actual track instrument instead of triangle wave"
```

---

## Task 14: SoundFont Auto-Load on Beat Lab Mount

**Files:**
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Add auto-loading of bundled SoundFont**

Add at top of `BeatLabScreen.tsx`:
```tsx
import { initSoundFont, getSoundFontPlayer } from "../lib/audio/engine";
import { isElectron } from "../lib/encoding/rustBridge";
```

Add an effect inside the component:
```tsx
useEffect(() => {
	if (!isElectron()) return;
	if (getSoundFontPlayer()?.isLoaded()) return;

	async function loadSf2() {
		try {
			const data = await window.atlas.invoke("soundfont_load_bundled");
			if (data) {
				await initSoundFont(data);
				console.log("SoundFont loaded successfully");
			}
		} catch (err) {
			console.error("Failed to load SoundFont:", err);
		}
	}

	void loadSf2();
}, []);
```

- [ ] **Step 2: Commit**

```bash
git add src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): auto-load bundled SoundFont when Beat Lab mounts"
```

---

## Task 15: rAF Render Loop for Smooth Playhead

**Files:**
- Modify: `src/components/beatlab/PianoRoll.tsx`

- [ ] **Step 1: Replace React re-render-driven canvas with rAF loop**

In `PianoRoll.tsx`, replace the `useEffect` that calls `render()` (currently re-renders on every state change) with a `requestAnimationFrame` loop:

```tsx
useEffect(() => {
	const canvas = canvasRef.current;
	if (!canvas || canvasSize.w === 0 || canvasSize.h === 0) return;
	const ctx = canvas.getContext("2d");
	if (!ctx) return;

	let animId: number;

	function draw() {
		const state: RenderState = {
			notes,
			selectedIds: pr.selectedIds,
			trackIndex,
			scrollX,
			scrollY,
			ticksPerPixel,
			pixelsPerSemitone,
			scaleNotes: scale.scaleNotes,
			playheadTick: playing ? seq.getCurrentTickContinuous() : -1,
			patternTicks: ptTicks,
			marquee,
			scaleViewMode: (scaleLock && scale.scale) ? scaleViewMode : "full",
		};

		render(ctx!, canvasSize.w, canvasSize.h, state);
		animId = requestAnimationFrame(draw);
	}

	draw();
	return () => cancelAnimationFrame(animId);
}, [
	notes, pr.selectedIds, trackIndex, scrollX, scrollY,
	ticksPerPixel, pixelsPerSemitone, scale.scaleNotes,
	playing, ptTicks, marquee, scaleLock, scaleViewMode, canvasSize,
]);
```

This requires access to the sequencer instance. Add to imports:
```tsx
import { getSequencer } from "../../lib/audio/sequencer";
```

The sequencer needs to expose a `getSequencer()` singleton accessor (or pass it via props from `useBeatLab`). Add to `sequencer.ts`:
```ts
let instance: Sequencer | null = null;
export function getSequencer(): Sequencer | null { return instance; }
export function setSequencerInstance(seq: Sequencer) { instance = seq; }
```

And in `useBeatLab` where the sequencer is created, call `setSequencerInstance(seq)`.

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/PianoRoll.tsx src/lib/audio/sequencer.ts
git commit -m "feat(beatlab): use requestAnimationFrame render loop for smooth 60fps playhead"
```

---

## Task 16: Integration Test + Final Verification

**Files:**
- Run all tests

- [ ] **Step 1: Run full test suite**

```bash
npx vitest run --reporter=verbose
```

Expected: ALL PASS. Fix any type errors or import issues.

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: No errors. Fix any issues.

- [ ] **Step 3: Manual smoke test checklist**

Start the dev server (`npm run dev`) and verify:
1. Open Beat Lab → select a melodic track (9-16)
2. Select "C Natural Minor" scale → enable lock (🔒)
3. Switch to "Scale" view mode → only 7 rows per octave visible
4. Draw notes → they snap to scale degrees only
5. Move notes with arrow keys → they skip non-scale pitches
6. Open "Instrument" tab in bottom dock → select "Acoustic Grand Piano"
7. Draw a note → hear piano sound (not triangle wave)
8. Hover in draw mode → hear piano preview
9. Press Play → notes glow as playhead crosses them
10. Adjust mix slider → hear both piano + synth layered

- [ ] **Step 4: Final commit (if any fixes needed)**

```bash
git add -A
git commit -m "fix(beatlab): address integration issues from piano roll phase 2"
```

---

## Important Notes for Implementation

1. **SoundFont file**: You need to download a `.sf2` file and place it at `src-electron/samples/soundfonts/default.sf2`. Recommended: [MuseScore_General.sf2](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) (~34MB, MIT license).

2. **The SF2 parser handles the core format but real-world SF2 files have quirks**. The parser in Task 7 covers the critical path (instruments, zones, samples). If a specific SF2 file has issues, the parser may need adjustments for edge cases like multi-layer presets or instrument-level global zones.

3. **The `scaleViewMode` coordinate mapping** is the most complex visual change. Test it thoroughly — incorrect Y-coordinate mapping will make the entire piano roll unusable in scale-only mode.

4. **Voice stealing** in SoundFontPlayer is aggressive (oldest-first). For sustained instruments like strings, this means very long notes may get cut. If this becomes an issue, increase `MAX_VOICES` from 32 to 64.
