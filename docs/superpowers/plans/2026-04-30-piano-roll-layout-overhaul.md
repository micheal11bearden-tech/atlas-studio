# Piano Roll + Layout Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a full-featured piano roll editor and restructure Beat Lab into a professional zone-based DAW layout with resizable panels.

**Architecture:** Tick-based note model (480 PPQ) stored as `PianoNote[][]` per pattern. Canvas-rendered piano roll with draw/select modes, scale highlighting, chord helpers, and velocity lane. Zone layout uses a custom `ResizableSplit` component with draggable dividers. Center view auto-switches between step sequencer and piano roll based on selected track type.

**Tech Stack:** React 18, TypeScript, HTML5 Canvas, Web Audio API, Tailwind CSS

---

## File Structure

### New Files

| File | Responsibility |
|------|---------------|
| `src/lib/audio/ticks.ts` | Tick ↔ beat ↔ step conversion, snap quantization, PPQ constant |
| `src/lib/audio/ticks.test.ts` | Unit tests for tick math |
| `src/lib/audio/scales.ts` | Scale definitions, interval arrays, chord formulas, in-key checking |
| `src/lib/audio/scales.test.ts` | Unit tests for scales |
| `src/lib/beatlab/pianoRollRenderer.ts` | Canvas rendering: grid, notes, scale tint, playhead, selection |
| `src/lib/beatlab/trackColors.ts` | TRACK_COLORS hex array + helper to get color by index |
| `src/hooks/usePianoRoll.ts` | PianoNote CRUD, selection, clipboard, undo/redo for piano roll |
| `src/hooks/useScale.ts` | Scale state, root note, in-key checking, diatonic chord generation |
| `src/components/beatlab/ResizableSplit.tsx` | Draggable divider between two children (horiz/vert) |
| `src/components/beatlab/CenterView.tsx` | Switches between StepSequencer and PianoRoll |
| `src/components/beatlab/BottomDock.tsx` | Tabbed dock: FX Chain / Instrument / Arrange |
| `src/components/beatlab/PianoRoll.tsx` | Main piano roll: canvas, toolbar, mouse interactions |
| `src/components/beatlab/PianoKeys.tsx` | Left-side piano keyboard column |
| `src/components/beatlab/VelocityLane.tsx` | Velocity bar chart below piano roll |
| `src/components/beatlab/ScaleSelector.tsx` | Root + scale dropdown |
| `src/components/beatlab/ChordHelper.tsx` | Diatonic chord buttons with preview/drag |

### Modified Files

| File | Changes |
|------|---------|
| `src/hooks/useBeatLab.ts` | Add `pianoNotes` to BeatPattern, migration, selectedTrack, centerView state |
| `src/lib/audio/sequencer.ts` | Schedule notes from PianoNote[] using tick timing |
| `src/lib/audio/engine.ts` | Add `triggerNote` / `releaseNote` / `glideNote` for variable-duration notes |
| `src/lib/audio/drumSynth.ts` | Export `triggerSoundWithDuration` for sustained melodic notes |
| `src/screens/BeatLabScreen.tsx` | Replace flat layout with ResizableSplit zones + CenterView + BottomDock |
| `src/components/beatlab/TrackStrip.tsx` | Per-track hex colors, click-to-select with highlight, perc/melodic separator |
| `src/components/beatlab/StepSequencer.tsx` | Accept per-track hex colors from trackColors |
| `src/components/beatlab/PadGrid.tsx` | Use hex track colors instead of Tailwind classes |

---

## Task 1: Tick Utilities

**Files:**
- Create: `src/lib/audio/ticks.ts`
- Create: `src/lib/audio/ticks.test.ts`

- [ ] **Step 1: Write failing tests for tick utilities**

```typescript
// src/lib/audio/ticks.test.ts
import { describe, it, expect } from "vitest";
import {
	PPQ,
	ticksPerStep,
	tickToBeat,
	beatToTick,
	stepToTick,
	tickToStep,
	snapTick,
	SNAP_VALUES,
} from "./ticks";

describe("ticks", () => {
	it("PPQ is 480", () => {
		expect(PPQ).toBe(480);
	});

	it("ticksPerStep calculates correctly for 16 steps", () => {
		// 16 steps = 4 beats, each beat = 480 ticks, each step = 480/4 = 120
		expect(ticksPerStep(16)).toBe(120);
	});

	it("ticksPerStep calculates correctly for 32 steps", () => {
		// 32 steps = 8 beats = 3840 ticks, each step = 120
		expect(ticksPerStep(32)).toBe(120);
	});

	it("tickToBeat converts correctly", () => {
		expect(tickToBeat(0)).toBe(0);
		expect(tickToBeat(480)).toBe(1);
		expect(tickToBeat(960)).toBe(2);
		expect(tickToBeat(240)).toBe(0.5);
	});

	it("beatToTick converts correctly", () => {
		expect(beatToTick(0)).toBe(0);
		expect(beatToTick(1)).toBe(480);
		expect(beatToTick(0.5)).toBe(240);
	});

	it("stepToTick converts correctly", () => {
		expect(stepToTick(0, 16)).toBe(0);
		expect(stepToTick(1, 16)).toBe(120);
		expect(stepToTick(4, 16)).toBe(480);
	});

	it("tickToStep converts correctly", () => {
		expect(tickToStep(0, 16)).toBe(0);
		expect(tickToStep(120, 16)).toBe(1);
		expect(tickToStep(480, 16)).toBe(4);
	});

	it("snapTick snaps to nearest grid value", () => {
		// 1/4 snap = 480 ticks
		expect(snapTick(100, "1/4")).toBe(0);
		expect(snapTick(300, "1/4")).toBe(480);
		expect(snapTick(480, "1/4")).toBe(480);
	});

	it("snapTick with 1/16 snap", () => {
		// 1/16 snap = 120 ticks
		expect(snapTick(50, "1/16")).toBe(0);
		expect(snapTick(80, "1/16")).toBe(120);
		expect(snapTick(120, "1/16")).toBe(120);
	});

	it("snapTick with none returns original", () => {
		expect(snapTick(123, "none")).toBe(123);
	});

	it("SNAP_VALUES contains expected entries", () => {
		expect(SNAP_VALUES).toContain("1/4");
		expect(SNAP_VALUES).toContain("1/8");
		expect(SNAP_VALUES).toContain("1/16");
		expect(SNAP_VALUES).toContain("1/32");
		expect(SNAP_VALUES).toContain("none");
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/ticks.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement tick utilities**

```typescript
// src/lib/audio/ticks.ts
export const PPQ = 480;

export const SNAP_VALUES = [
	"1/1", "1/2", "1/4", "1/8", "1/16", "1/32",
	"1/4T", "1/8T", "1/16T",
	"none",
] as const;

export type SnapValue = (typeof SNAP_VALUES)[number];

const SNAP_TICKS: Record<SnapValue, number> = {
	"1/1": PPQ * 4,
	"1/2": PPQ * 2,
	"1/4": PPQ,
	"1/8": PPQ / 2,
	"1/16": PPQ / 4,
	"1/32": PPQ / 8,
	"1/4T": PPQ / 1.5,
	"1/8T": PPQ / 3,
	"1/16T": PPQ / 6,
	"none": 1,
};

export function ticksPerStep(stepCount: 16 | 32 | 64): number {
	const beatsPerPattern = stepCount / 4;
	return (PPQ * beatsPerPattern) / stepCount;
}

export function tickToBeat(tick: number): number {
	return tick / PPQ;
}

export function beatToTick(beat: number): number {
	return Math.round(beat * PPQ);
}

export function stepToTick(step: number, stepCount: 16 | 32 | 64): number {
	return step * ticksPerStep(stepCount);
}

export function tickToStep(tick: number, stepCount: 16 | 32 | 64): number {
	return Math.round(tick / ticksPerStep(stepCount));
}

export function snapTick(tick: number, snap: SnapValue): number {
	if (snap === "none") return tick;
	const grid = SNAP_TICKS[snap];
	return Math.round(tick / grid) * grid;
}

export function patternTicks(stepCount: 16 | 32 | 64): number {
	return stepCount * ticksPerStep(stepCount);
}

export function tickToSeconds(tick: number, bpm: number): number {
	return (tick / PPQ) * (60 / bpm);
}

export function secondsToTick(seconds: number, bpm: number): number {
	return Math.round((seconds * bpm * PPQ) / 60);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/ticks.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/ticks.ts src/lib/audio/ticks.test.ts
git commit -m "feat(beatlab): add tick utilities — PPQ, snap, tick↔beat↔step conversion"
```

---

## Task 2: Scale System

**Files:**
- Create: `src/lib/audio/scales.ts`
- Create: `src/lib/audio/scales.test.ts`

- [ ] **Step 1: Write failing tests for scales**

```typescript
// src/lib/audio/scales.test.ts
import { describe, it, expect } from "vitest";
import {
	SCALES,
	getScaleNotes,
	isInScale,
	getDiatonicChords,
	nearestInScale,
	type ScaleName,
} from "./scales";

describe("scales", () => {
	it("has 15 scale definitions", () => {
		expect(Object.keys(SCALES).length).toBe(15);
	});

	it("getScaleNotes returns correct notes for C Major", () => {
		const notes = getScaleNotes(0, "Major");
		// C Major: C D E F G A B = 0 2 4 5 7 9 11
		expect(notes).toEqual([0, 2, 4, 5, 7, 9, 11]);
	});

	it("getScaleNotes returns correct notes for A Minor", () => {
		// A=9, Natural Minor intervals: 0,2,3,5,7,8,10
		const notes = getScaleNotes(9, "Natural Minor");
		// A B C D E F G = 9 11 0 2 4 5 7
		expect(notes).toEqual([9, 11, 0, 2, 4, 5, 7]);
	});

	it("isInScale checks correctly", () => {
		// C Major
		expect(isInScale(60, 0, "Major")).toBe(true);  // C4
		expect(isInScale(62, 0, "Major")).toBe(true);  // D4
		expect(isInScale(61, 0, "Major")).toBe(false); // C#4
	});

	it("nearestInScale snaps to closest in-key note", () => {
		// C Major: C D E F G A B (0 2 4 5 7 9 11)
		// C#4 (61) should snap to C4 (60) or D4 (62)
		const result = nearestInScale(61, 0, "Major");
		expect(result === 60 || result === 62).toBe(true);
	});

	it("getDiatonicChords returns 7 chords", () => {
		const chords = getDiatonicChords(0, "Major");
		expect(chords).toHaveLength(7);
		expect(chords[0].numeral).toBe("I");
		expect(chords[0].name).toBe("C");
		expect(chords[0].pitches).toEqual([0, 4, 7]); // C E G
	});

	it("getDiatonicChords labels minor chords lowercase", () => {
		const chords = getDiatonicChords(0, "Major");
		// ii chord in C Major = Dm
		expect(chords[1].numeral).toBe("ii");
		expect(chords[1].name).toBe("Dm");
	});

	it("Chromatic scale contains all 12 notes", () => {
		const notes = getScaleNotes(0, "Chromatic");
		expect(notes).toHaveLength(12);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/audio/scales.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement scales module**

```typescript
// src/lib/audio/scales.ts
import { NOTE_NAMES } from "./notes";

export type ScaleName =
	| "Major"
	| "Natural Minor"
	| "Harmonic Minor"
	| "Melodic Minor"
	| "Dorian"
	| "Phrygian"
	| "Lydian"
	| "Mixolydian"
	| "Locrian"
	| "Major Pentatonic"
	| "Minor Pentatonic"
	| "Blues"
	| "Whole Tone"
	| "Diminished"
	| "Chromatic";

export const SCALES: Record<ScaleName, number[]> = {
	"Major":            [0, 2, 4, 5, 7, 9, 11],
	"Natural Minor":    [0, 2, 3, 5, 7, 8, 10],
	"Harmonic Minor":   [0, 2, 3, 5, 7, 8, 11],
	"Melodic Minor":    [0, 2, 3, 5, 7, 9, 11],
	"Dorian":           [0, 2, 3, 5, 7, 9, 10],
	"Phrygian":         [0, 1, 3, 5, 7, 8, 10],
	"Lydian":           [0, 2, 4, 6, 7, 9, 11],
	"Mixolydian":       [0, 2, 4, 5, 7, 9, 10],
	"Locrian":          [0, 1, 3, 5, 6, 8, 10],
	"Major Pentatonic": [0, 2, 4, 7, 9],
	"Minor Pentatonic": [0, 3, 5, 7, 10],
	"Blues":             [0, 3, 5, 6, 7, 10],
	"Whole Tone":       [0, 2, 4, 6, 8, 10],
	"Diminished":       [0, 1, 3, 4, 6, 7, 9, 10],
	"Chromatic":        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];

export function getScaleNotes(root: number, scale: ScaleName): number[] {
	return SCALES[scale].map((interval) => (root + interval) % 12);
}

export function isInScale(midi: number, root: number, scale: ScaleName): boolean {
	const pc = midi % 12;
	return getScaleNotes(root, scale).includes(pc);
}

export function nearestInScale(midi: number, root: number, scale: ScaleName): number {
	const notes = getScaleNotes(root, scale);
	let best = midi;
	let bestDist = Infinity;
	for (let offset = -6; offset <= 6; offset++) {
		const candidate = midi + offset;
		if (candidate < 0 || candidate > 127) continue;
		if (notes.includes(candidate % 12) && Math.abs(offset) < bestDist) {
			bestDist = Math.abs(offset);
			best = candidate;
		}
	}
	return best;
}

export interface DiatonicChord {
	numeral: string;
	name: string;
	pitches: number[];
}

const MAJOR_NUMERALS = ["I", "ii", "iii", "IV", "V", "vi", "vii°"];
const MINOR_NUMERALS = ["i", "ii°", "III", "iv", "v", "VI", "VII"];

function chordQuality(intervals: number[]): "major" | "minor" | "diminished" | "augmented" {
	const has3 = intervals.includes(3);
	const has4 = intervals.includes(4);
	const has6 = intervals.includes(6);
	const has7 = intervals.includes(7);
	const has8 = intervals.includes(8);
	if (has3 && has6) return "diminished";
	if (has4 && has8) return "augmented";
	if (has3 && has7) return "minor";
	return "major";
}

function pitchClassName(pc: number): string {
	return NOTE_NAMES[pc % 12];
}

export function getDiatonicChords(root: number, scale: ScaleName): DiatonicChord[] {
	const scaleIntervals = SCALES[scale];
	if (!scaleIntervals || scaleIntervals.length < 7) return [];

	const isMinor = scale.includes("Minor") || scale === "Dorian" ||
		scale === "Phrygian" || scale === "Locrian";
	const numerals = isMinor ? MINOR_NUMERALS : MAJOR_NUMERALS;

	return scaleIntervals.slice(0, 7).map((interval, i) => {
		const chordRoot = (root + interval) % 12;
		const third = (root + scaleIntervals[(i + 2) % scaleIntervals.length]) % 12;
		const fifth = (root + scaleIntervals[(i + 4) % scaleIntervals.length]) % 12;

		const thirdInterval = (third - chordRoot + 12) % 12;
		const fifthInterval = (fifth - chordRoot + 12) % 12;
		const quality = chordQuality([thirdInterval, fifthInterval]);

		let name = pitchClassName(chordRoot);
		if (quality === "minor") name += "m";
		else if (quality === "diminished") name += "dim";
		else if (quality === "augmented") name += "aug";

		return {
			numeral: numerals[i] ?? `${i + 1}`,
			name,
			pitches: [chordRoot, third, fifth],
		};
	});
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/audio/scales.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/scales.ts src/lib/audio/scales.test.ts
git commit -m "feat(beatlab): add scale system — 15 presets, in-key check, diatonic chords"
```

---

## Task 3: Track Colors + PianoNote Type

**Files:**
- Create: `src/lib/beatlab/trackColors.ts`
- Modify: `src/hooks/useBeatLab.ts` (add PianoNote to BeatPattern interface)

- [ ] **Step 1: Create track colors module**

```typescript
// src/lib/beatlab/trackColors.ts
export const TRACK_COLORS: string[] = [
	"#e74c3c", // 0  Kick     — red
	"#e67e22", // 1  Snare    — orange
	"#f1c40f", // 2  Hi-Hat   — yellow
	"#2ecc71", // 3  Clap     — green
	"#3498db", // 4  Perc 1   — blue
	"#e91e8c", // 5  Perc 2   — pink
	"#f39c12", // 6  Perc 3   — amber
	"#1abc9c", // 7  Fill     — teal
	"#9b59b6", // 8  Bass     — purple
	"#00bcd4", // 9  Lead     — cyan
	"#ff5722", // 10 Pad      — deep orange
	"#66bb6a", // 11 Keys     — light green
	"#ab47bc", // 12 Pluck    — violet
	"#ff8a65", // 13 String   — peach
	"#4dd0e1", // 14 Bell     — light cyan
	"#78909c", // 15 Misc     — blue grey
];

export function trackColor(index: number): string {
	return TRACK_COLORS[index % TRACK_COLORS.length];
}

export function trackColorAlpha(index: number, alpha: number): string {
	const hex = trackColor(index);
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return `rgba(${r},${g},${b},${alpha})`;
}
```

- [ ] **Step 2: Add PianoNote type and pianoNotes field to BeatPattern**

In `src/hooks/useBeatLab.ts`, add the PianoNote interface and update BeatPattern:

Add after the existing `TrackControl` interface (~line 17):
```typescript
export interface PianoNote {
	id: string;
	pitch: number;
	start: number;
	duration: number;
	velocity: number;
	glide?: boolean;
}
```

Update `BeatPattern` interface to include `pianoNotes`:
```typescript
export interface BeatPattern {
	id: string;
	name: string;
	steps: 16 | 32 | 64;
	grid: number[][];
	noteGrid: number[][];
	pianoNotes: PianoNote[][];
}
```

Update `createPattern` to initialize `pianoNotes`:
```typescript
function createPattern(name: string, steps: 16 | 32 | 64 = 16): BeatPattern {
	return {
		id: `pat-${Date.now()}-${patternCounter++}`,
		name,
		steps,
		grid: emptyGrid(steps),
		noteGrid: emptyNoteGrid(steps),
		pianoNotes: Array.from({ length: TRACKS }, () => [] as PianoNote[]),
	};
}
```

Update `duplicatePattern` to clone `pianoNotes`:
```typescript
const duplicatePattern = useCallback(() => {
	const src = patterns[activePatternIndex];
	const dup = createPattern(`${src.name} (copy)`, src.steps);
	dup.grid = cloneGrid(src.grid);
	dup.noteGrid = cloneGrid(src.noteGrid ?? emptyNoteGrid(src.steps));
	dup.pianoNotes = src.pianoNotes.map((track) =>
		track.map((n) => ({ ...n }))
	);
	setPatterns((prev) => [...prev, dup]);
	setActivePatternIndex(patterns.length);
}, [patterns, activePatternIndex]);
```

Add `selectedTrack` and `centerView` state after the existing `clipboard` state:
```typescript
const [selectedTrack, setSelectedTrack] = useState(0);
const [centerView, setCenterView] = useState<"auto" | "steps" | "pianoroll">("auto");
```

Add to the return object:
```typescript
// Piano roll data
pianoNotes: activePattern.pianoNotes ?? Array.from({ length: TRACKS }, () => []),
selectedTrack,
setSelectedTrack,
centerView,
setCenterView,
```

- [ ] **Step 3: Run existing tests to check nothing broke**

Run: `npx vitest run`
Expected: All existing tests PASS

- [ ] **Step 4: Commit**

```bash
git add src/lib/beatlab/trackColors.ts src/hooks/useBeatLab.ts
git commit -m "feat(beatlab): add track colors, PianoNote type, selectedTrack + centerView state"
```

---

## Task 4: ResizableSplit Component

**Files:**
- Create: `src/components/beatlab/ResizableSplit.tsx`

- [ ] **Step 1: Build the ResizableSplit component**

```typescript
// src/components/beatlab/ResizableSplit.tsx
import { useRef, useCallback, useEffect, useState, type ReactNode } from "react";

interface Props {
	direction: "horizontal" | "vertical";
	initialSize: number;
	minSize: number;
	maxSize: number;
	storageKey?: string;
	side: "first" | "second";
	first: ReactNode;
	second: ReactNode;
	collapsed?: boolean;
	onCollapse?: (collapsed: boolean) => void;
	collapseThreshold?: number;
	className?: string;
}

export function ResizableSplit({
	direction,
	initialSize,
	minSize,
	maxSize,
	storageKey,
	side,
	first,
	second,
	collapsed = false,
	onCollapse,
	collapseThreshold = 0,
	className = "",
}: Props) {
	const [size, setSize] = useState(() => {
		if (storageKey) {
			const saved = localStorage.getItem(`beatlab-split-${storageKey}`);
			if (saved) return Math.max(minSize, Math.min(maxSize, Number(saved)));
		}
		return initialSize;
	});
	const dragging = useRef(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const startPos = useRef(0);
	const startSize = useRef(0);

	useEffect(() => {
		if (storageKey) {
			localStorage.setItem(`beatlab-split-${storageKey}`, String(size));
		}
	}, [size, storageKey]);

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		dragging.current = true;
		startPos.current = direction === "horizontal" ? e.clientX : e.clientY;
		startSize.current = size;
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
		document.body.style.cursor = direction === "horizontal" ? "col-resize" : "row-resize";
		document.body.style.userSelect = "none";

		const container = containerRef.current;
		if (container) {
			const iframes = container.querySelectorAll("iframe, canvas");
			iframes.forEach((el) => {
				(el as HTMLElement).style.pointerEvents = "none";
			});
		}
	}, [direction, size]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (!dragging.current) return;
		const pos = direction === "horizontal" ? e.clientX : e.clientY;
		const delta = pos - startPos.current;
		const multiplier = side === "first" ? 1 : -1;
		const newSize = Math.max(minSize, Math.min(maxSize, startSize.current + delta * multiplier));

		if (collapseThreshold > 0 && newSize <= minSize + collapseThreshold) {
			onCollapse?.(true);
		} else if (collapsed) {
			onCollapse?.(false);
		}

		requestAnimationFrame(() => setSize(newSize));
	}, [direction, side, minSize, maxSize, collapseThreshold, collapsed, onCollapse]);

	const handlePointerUp = useCallback(() => {
		dragging.current = false;
		document.body.style.cursor = "";
		document.body.style.userSelect = "";

		const container = containerRef.current;
		if (container) {
			const iframes = container.querySelectorAll("iframe, canvas");
			iframes.forEach((el) => {
				(el as HTMLElement).style.pointerEvents = "";
			});
		}
	}, []);

	const isHoriz = direction === "horizontal";
	const dividerClass = isHoriz
		? "w-1 cursor-col-resize hover:bg-accent/30 active:bg-accent/50 transition-colors flex-shrink-0"
		: "h-1 cursor-row-resize hover:bg-accent/30 active:bg-accent/50 transition-colors flex-shrink-0";

	const firstStyle = side === "first"
		? { [isHoriz ? "width" : "height"]: collapsed ? 0 : size, flexShrink: 0, overflow: "hidden" }
		: { flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" };

	const secondStyle = side === "second"
		? { [isHoriz ? "width" : "height"]: collapsed ? 0 : size, flexShrink: 0, overflow: "hidden" }
		: { flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" };

	return (
		<div
			ref={containerRef}
			className={`flex ${isHoriz ? "flex-row" : "flex-col"} ${className}`}
			style={{ width: "100%", height: "100%" }}
		>
			<div style={firstStyle}>{first}</div>
			<div
				className={dividerClass}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				style={{ background: "var(--color-border)" }}
			/>
			<div style={secondStyle}>{second}</div>
		</div>
	);
}
```

- [ ] **Step 2: Smoke-test by adding to BeatLabScreen temporarily**

Quick manual test: import ResizableSplit into BeatLabScreen and wrap two divs. Verify dragging works in browser. Revert after confirming.

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/ResizableSplit.tsx
git commit -m "feat(beatlab): add ResizableSplit — custom draggable panel divider component"
```

---

## Task 5: BottomDock + CenterView Components

**Files:**
- Create: `src/components/beatlab/BottomDock.tsx`
- Create: `src/components/beatlab/CenterView.tsx`

- [ ] **Step 1: Build BottomDock**

```typescript
// src/components/beatlab/BottomDock.tsx
import { useState, type ReactNode } from "react";

interface TabDef {
	id: string;
	label: string;
	content: ReactNode;
}

interface Props {
	tabs: TabDef[];
	defaultTab?: string;
}

export function BottomDock({ tabs, defaultTab }: Props) {
	const [activeTab, setActiveTab] = useState(defaultTab ?? tabs[0]?.id ?? "");
	const [collapsed, setCollapsed] = useState(false);

	const active = tabs.find((t) => t.id === activeTab);

	return (
		<div className="flex flex-col bg-card/30">
			{/* Tab bar */}
			<div className="flex items-center border-t-2 border-border">
				{tabs.map((tab) => (
					<button
						key={tab.id}
						onClick={() => {
							if (activeTab === tab.id && !collapsed) {
								setCollapsed(true);
							} else {
								setActiveTab(tab.id);
								setCollapsed(false);
							}
						}}
						className={`px-3 py-1.5 text-[10px] font-semibold transition-colors ${
							activeTab === tab.id && !collapsed
								? "text-brand border-b-2 border-brand bg-panel/50"
								: "text-text-muted hover:text-text-primary"
						}`}
					>
						{tab.label}
					</button>
				))}
				<div className="flex-1" />
				<button
					onClick={() => setCollapsed(!collapsed)}
					className="px-2 py-1 text-[9px] text-text-muted hover:text-text-primary"
				>
					{collapsed ? "▲ Expand" : "▼ Collapse"}
				</button>
			</div>

			{/* Content */}
			{!collapsed && active && (
				<div className="min-h-[80px]">
					{active.content}
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 2: Build CenterView**

```typescript
// src/components/beatlab/CenterView.tsx
import { useMemo, type ReactNode } from "react";
import { MELODIC_TRACKS } from "../../lib/audio/notes";

interface Props {
	selectedTrack: number;
	centerView: "auto" | "steps" | "pianoroll";
	onSetCenterView: (view: "auto" | "steps" | "pianoroll") => void;
	stepSequencer: ReactNode;
	pianoRoll: ReactNode;
}

export function CenterView({
	selectedTrack,
	centerView,
	onSetCenterView,
	stepSequencer,
	pianoRoll,
}: Props) {
	const showPianoRoll = useMemo(() => {
		if (centerView === "steps") return false;
		if (centerView === "pianoroll") return true;
		// auto: melodic tracks 8-14 show piano roll, everything else shows steps
		return MELODIC_TRACKS.has(selectedTrack) && selectedTrack !== 15;
	}, [centerView, selectedTrack]);

	return (
		<div className="flex flex-col flex-1 min-w-0 min-h-0">
			{/* View toggle toolbar */}
			<div className="flex items-center gap-2 px-3 py-1 bg-card/30 border-b border-border/50">
				<span className="text-[9px] text-text-muted uppercase tracking-wider">View</span>
				<button
					onClick={() => onSetCenterView(centerView === "steps" ? "auto" : "steps")}
					className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
						!showPianoRoll
							? "bg-accent text-white"
							: "bg-panel text-text-muted hover:text-text-primary"
					}`}
				>
					Steps
				</button>
				<button
					onClick={() => onSetCenterView(centerView === "pianoroll" ? "auto" : "pianoroll")}
					className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
						showPianoRoll
							? "bg-accent text-white"
							: "bg-panel text-text-muted hover:text-text-primary"
					}`}
				>
					Piano Roll
				</button>
				{centerView !== "auto" && (
					<button
						onClick={() => onSetCenterView("auto")}
						className="px-2 py-0.5 text-[9px] text-text-muted hover:text-text-primary"
					>
						Auto
					</button>
				)}
			</div>

			{/* Active view */}
			<div className="flex-1 min-h-0">
				{showPianoRoll ? pianoRoll : stepSequencer}
			</div>
		</div>
	);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/BottomDock.tsx src/components/beatlab/CenterView.tsx
git commit -m "feat(beatlab): add BottomDock (tabbed panels) and CenterView (step/pianoroll switcher)"
```

---

## Task 6: Layout Overhaul — Rewire BeatLabScreen

**Files:**
- Modify: `src/screens/BeatLabScreen.tsx`
- Modify: `src/components/beatlab/TrackStrip.tsx`

- [ ] **Step 1: Update TrackStrip with hex colors and selectedTrack highlight**

Replace the entire `src/components/beatlab/TrackStrip.tsx` with the updated version that uses hex track colors, adds a selected state highlight, and includes a percussion/melodic separator. Key changes:

- Import `trackColor` from `../../lib/beatlab/trackColors`
- Remove the Tailwind `DOT_COLORS` array
- Add `selectedTrack: number` prop
- Add colored left border via inline `style={{ borderLeftColor: trackColor(index) }}`
- Add highlight background on selected row
- Add separator between track 7 and track 8

The `Props` interface becomes:
```typescript
interface Props {
	trackControls: TrackControl[];
	grid: number[][];
	selectedTrack: number;
	onSetVolume: (track: number, vol: number) => void;
	onSetPan: (track: number, pan: number) => void;
	onToggleMute: (track: number) => void;
	onToggleSolo: (track: number) => void;
	onSelectTrack: (track: number) => void;
}
```

The `TrackRow` gets a colored left border and selected highlight:
```typescript
<div
	className={`flex items-center gap-1 px-1.5 py-0.5 cursor-pointer transition-colors ${
		selected ? "bg-accent/10" : "hover:bg-card/50"
	} ${control.muted ? "opacity-40" : ""}`}
	style={{ borderLeft: `3px solid ${color}` }}
	onClick={() => onSelectTrack()}
>
```

The dot uses inline style instead of Tailwind class:
```typescript
<span
	className="w-1.5 h-1.5 rounded-full shrink-0"
	style={{ backgroundColor: color }}
/>
```

Add separator before track 8:
```typescript
{i === 8 && (
	<div className="flex items-center gap-2 px-2 py-0.5">
		<div className="flex-1 h-px bg-border/50" />
		<span className="text-[7px] text-brand/60 uppercase tracking-widest">Melodic</span>
		<div className="flex-1 h-px bg-border/50" />
	</div>
)}
```

- [ ] **Step 2: Rewire BeatLabScreen with zone layout**

Replace the `BeatLabScreen` layout with `ResizableSplit` zones. The transport bar stays as-is at the top. The main workspace becomes:

```
ResizableSplit(vertical, side=second) {
	first: ResizableSplit(horizontal, side=first) {
		first: TrackStrip
		second: ResizableSplit(horizontal, side=second) {
			first: CenterView(StepSequencer | PianoRoll placeholder)
			second: PadGrid
		}
	}
	second: BottomDock(FX Chain, Instrument placeholder, Arrange)
}
```

Key changes to `BeatLabScreen.tsx`:
- Import `ResizableSplit`, `CenterView`, `BottomDock`
- Replace the flat `flex` layout with nested `ResizableSplit` calls
- Pass `lab.selectedTrack` and `lab.setSelectedTrack` through
- Move `EffectChainPanel` and `ArrangementView` into `BottomDock` tabs
- Remove the old FX/Arrange toggle buttons from header; they're now dock tabs
- Piano Roll placeholder: `<div className="flex-1 flex items-center justify-center text-text-muted">Piano Roll (coming next)</div>`

The return JSX structure becomes:
```tsx
<div className="h-full flex flex-col">
	{/* Transport bar — same as before */}
	<div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/30">
		{/* ... existing transport controls, minus FX/Arrange toggles ... */}
	</div>

	{/* Zone layout */}
	<ResizableSplit
		direction="vertical"
		initialSize={200}
		minSize={32}
		maxSize={400}
		side="second"
		storageKey="bottom-dock"
		first={
			<ResizableSplit
				direction="horizontal"
				initialSize={180}
				minSize={120}
				maxSize={300}
				side="first"
				storageKey="track-list"
				first={
					<TrackStrip
						trackControls={lab.trackControls}
						grid={lab.grid}
						selectedTrack={lab.selectedTrack}
						onSetVolume={lab.setVolume}
						onSetPan={lab.setPan}
						onToggleMute={lab.toggleMute}
						onToggleSolo={lab.toggleSolo}
						onSelectTrack={lab.setSelectedTrack}
					/>
				}
				second={
					<ResizableSplit
						direction="horizontal"
						initialSize={220}
						minSize={140}
						maxSize={280}
						side="second"
						storageKey="pads"
						first={
							<CenterView
								selectedTrack={lab.selectedTrack}
								centerView={lab.centerView}
								onSetCenterView={lab.setCenterView}
								stepSequencer={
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
								}
								pianoRoll={
									<div className="flex-1 h-full flex items-center justify-center text-text-muted text-sm">
										Piano Roll — coming in next task
									</div>
								}
							/>
						}
						second={
							<PadGrid
								activePads={lab.activePads}
								kitIndex={lab.kitIndex}
								onHitPad={lab.hitPad}
								onKitChange={lab.setKitIndex}
							/>
						}
					/>
				}
			/>
		}
		second={
			<BottomDock
				tabs={[
					{
						id: "fx",
						label: "FX Chain",
						content: fx.selectedTrack !== null ? (
							<EffectChainPanel
								track={fx.selectedTrack}
								chain={fx.chains[fx.selectedTrack]}
								onAddEffect={(type) => fx.addEffect(fx.selectedTrack!, type)}
								onRemoveEffect={(index) => fx.removeEffect(fx.selectedTrack!, index)}
								onToggleEffect={(index) => fx.toggleEffect(fx.selectedTrack!, index)}
								onSetParam={(index, param, val) => fx.setParam(fx.selectedTrack!, index, param, val)}
								onClose={() => fx.setSelectedTrack(null)}
							/>
						) : (
							<div className="flex items-center justify-center h-full text-text-muted text-[11px] py-4">
								Select a track to edit its FX chain
							</div>
						),
					},
					{
						id: "instrument",
						label: "Instrument",
						content: (
							<div className="flex items-center justify-center h-full text-text-muted text-[11px] py-4">
								Instrument editor — coming soon
							</div>
						),
					},
					{
						id: "arrange",
						label: "Arrange",
						content: (
							<ArrangementView
								blocks={arr.blocks}
								patterns={lab.patterns}
								playbackIndex={arr.playbackIndex}
								totalBars={arr.totalBars}
								onAddBlock={arr.addBlock}
								onRemoveBlock={arr.removeBlock}
								onDuplicateBlock={arr.duplicateBlock}
								onSetBlockBars={arr.setBlockBars}
								onClose={() => {}}
							/>
						),
					},
				]}
				defaultTab="fx"
			/>
		}
	/>

	{/* Pattern bank — stays at bottom */}
	<PatternBank ... />

	{/* Export dialog — same as before */}
	{showExport && <ExportDialog ... />}
</div>
```

- [ ] **Step 3: Test in browser**

Run dev server: `npm run dev`
Verify:
- Layout renders with 3 zones: track list | center | pads
- Dragging dividers resizes panels
- Bottom dock tabs switch between FX Chain / Instrument / Arrange
- Selecting a track highlights it in the track list
- Center view shows "Piano Roll" placeholder when selecting melodic tracks 8-14
- Step sequencer works for percussion tracks
- All existing functionality (play, BPM, patterns, etc.) still works

- [ ] **Step 4: Commit**

```bash
git add src/screens/BeatLabScreen.tsx src/components/beatlab/TrackStrip.tsx
git commit -m "feat(beatlab): zone-based layout with ResizableSplit, BottomDock, CenterView"
```

---

## Task 7: useScale Hook + ScaleSelector Component

**Files:**
- Create: `src/hooks/useScale.ts`
- Create: `src/components/beatlab/ScaleSelector.tsx`

- [ ] **Step 1: Build useScale hook**

```typescript
// src/hooks/useScale.ts
import { useState, useMemo, useCallback } from "react";
import {
	type ScaleName,
	SCALE_NAMES,
	getScaleNotes,
	isInScale,
	nearestInScale,
	getDiatonicChords,
} from "../lib/audio/scales";

export function useScale() {
	const [root, setRoot] = useState(0); // C
	const [scale, setScale] = useState<ScaleName | null>("Natural Minor");

	const scaleNotes = useMemo(() => {
		if (!scale) return null;
		return getScaleNotes(root, scale);
	}, [root, scale]);

	const isNoteInScale = useCallback(
		(midi: number): boolean => {
			if (!scale) return true;
			return isInScale(midi, root, scale);
		},
		[root, scale],
	);

	const snapToScale = useCallback(
		(midi: number): number => {
			if (!scale) return midi;
			return nearestInScale(midi, root, scale);
		},
		[root, scale],
	);

	const chords = useMemo(() => {
		if (!scale) return [];
		return getDiatonicChords(root, scale);
	}, [root, scale]);

	return {
		root,
		setRoot,
		scale,
		setScale,
		scaleNotes,
		scaleNames: SCALE_NAMES,
		isNoteInScale,
		snapToScale,
		chords,
	};
}
```

- [ ] **Step 2: Build ScaleSelector component**

```typescript
// src/components/beatlab/ScaleSelector.tsx
import { NOTE_NAMES } from "../../lib/audio/notes";
import type { ScaleName } from "../../lib/audio/scales";

interface Props {
	root: number;
	scale: ScaleName | null;
	scaleNames: ScaleName[];
	onSetRoot: (root: number) => void;
	onSetScale: (scale: ScaleName | null) => void;
}

export function ScaleSelector({ root, scale, scaleNames, onSetRoot, onSetScale }: Props) {
	return (
		<div className="flex items-center gap-2">
			<span className="text-[9px] text-text-muted uppercase tracking-wider">Scale</span>
			<select
				value={root}
				onChange={(e) => onSetRoot(Number(e.target.value))}
				className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary outline-none"
			>
				{NOTE_NAMES.map((name, i) => (
					<option key={i} value={i}>{name}</option>
				))}
			</select>
			<select
				value={scale ?? ""}
				onChange={(e) => onSetScale(e.target.value === "" ? null : e.target.value as ScaleName)}
				className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary outline-none"
			>
				<option value="">None</option>
				{scaleNames.map((name) => (
					<option key={name} value={name}>{name}</option>
				))}
			</select>
		</div>
	);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useScale.ts src/components/beatlab/ScaleSelector.tsx
git commit -m "feat(beatlab): add useScale hook and ScaleSelector dropdown"
```

---

## Task 8: usePianoRoll Hook

**Files:**
- Create: `src/hooks/usePianoRoll.ts`

- [ ] **Step 1: Build usePianoRoll hook**

This is the core state manager for the piano roll. It handles note CRUD, selection, clipboard, and undo/redo.

```typescript
// src/hooks/usePianoRoll.ts
import { useState, useRef, useCallback } from "react";
import type { PianoNote } from "./useBeatLab";
import { PPQ, snapTick, type SnapValue } from "../lib/audio/ticks";

const MAX_UNDO = 50;

export type EditMode = "draw" | "select";

export function usePianoRoll(
	notes: PianoNote[],
	onNotesChange: (notes: PianoNote[]) => void,
) {
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [editMode, setEditMode] = useState<EditMode>("draw");
	const [snap, setSnap] = useState<SnapValue>("1/16");
	const [clipboard, setClipboard] = useState<PianoNote[]>([]);
	const [showVelocity, setShowVelocity] = useState(true);

	const undoStack = useRef<PianoNote[][]>([]);
	const redoStack = useRef<PianoNote[][]>([]);

	const pushUndo = useCallback(() => {
		undoStack.current.push(notes.map((n) => ({ ...n })));
		if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
		redoStack.current = [];
	}, [notes]);

	const undo = useCallback(() => {
		const prev = undoStack.current.pop();
		if (!prev) return;
		redoStack.current.push(notes.map((n) => ({ ...n })));
		onNotesChange(prev);
	}, [notes, onNotesChange]);

	const redo = useCallback(() => {
		const next = redoStack.current.pop();
		if (!next) return;
		undoStack.current.push(notes.map((n) => ({ ...n })));
		onNotesChange(next);
	}, [notes, onNotesChange]);

	const addNote = useCallback(
		(pitch: number, start: number, duration: number, velocity: number = 100) => {
			pushUndo();
			const snappedStart = snapTick(start, snap);
			const snappedDuration = Math.max(snapTick(duration, snap), snap === "none" ? 1 : snapTick(1, snap));
			const note: PianoNote = {
				id: crypto.randomUUID(),
				pitch,
				start: snappedStart,
				duration: snappedDuration,
				velocity,
			};
			onNotesChange([...notes, note]);
			return note.id;
		},
		[notes, onNotesChange, pushUndo, snap],
	);

	const deleteNotes = useCallback(
		(ids: Set<string>) => {
			if (ids.size === 0) return;
			pushUndo();
			onNotesChange(notes.filter((n) => !ids.has(n.id)));
			setSelectedIds((prev) => {
				const next = new Set(prev);
				ids.forEach((id) => next.delete(id));
				return next;
			});
		},
		[notes, onNotesChange, pushUndo],
	);

	const deleteSelected = useCallback(() => {
		deleteNotes(selectedIds);
	}, [deleteNotes, selectedIds]);

	const moveNotes = useCallback(
		(ids: Set<string>, deltaPitch: number, deltaStart: number) => {
			pushUndo();
			const snappedDelta = snap === "none" ? deltaStart : snapTick(deltaStart, snap);
			onNotesChange(
				notes.map((n) =>
					ids.has(n.id)
						? {
							...n,
							pitch: Math.max(0, Math.min(127, n.pitch + deltaPitch)),
							start: Math.max(0, n.start + snappedDelta),
						}
						: n,
				),
			);
		},
		[notes, onNotesChange, pushUndo, snap],
	);

	const resizeNote = useCallback(
		(id: string, newDuration: number) => {
			pushUndo();
			const minDur = snap === "none" ? 1 : PPQ / 8;
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, duration: Math.max(minDur, newDuration) } : n,
				),
			);
		},
		[notes, onNotesChange, pushUndo, snap],
	);

	const setNoteVelocity = useCallback(
		(id: string, velocity: number) => {
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, velocity: Math.max(1, Math.min(127, velocity)) } : n,
				),
			);
		},
		[notes, onNotesChange],
	);

	const toggleGlide = useCallback(
		(id: string) => {
			pushUndo();
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, glide: !n.glide } : n,
				),
			);
		},
		[notes, onNotesChange, pushUndo],
	);

	const selectAll = useCallback(() => {
		setSelectedIds(new Set(notes.map((n) => n.id)));
	}, [notes]);

	const clearSelection = useCallback(() => {
		setSelectedIds(new Set());
	}, []);

	const toggleSelect = useCallback((id: string, additive: boolean) => {
		setSelectedIds((prev) => {
			const next = additive ? new Set(prev) : new Set<string>();
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const selectInRect = useCallback(
		(startTick: number, endTick: number, lowPitch: number, highPitch: number) => {
			const minT = Math.min(startTick, endTick);
			const maxT = Math.max(startTick, endTick);
			const minP = Math.min(lowPitch, highPitch);
			const maxP = Math.max(lowPitch, highPitch);
			const ids = new Set<string>();
			for (const n of notes) {
				if (n.pitch >= minP && n.pitch <= maxP && n.start + n.duration > minT && n.start < maxT) {
					ids.add(n.id);
				}
			}
			setSelectedIds(ids);
		},
		[notes],
	);

	const copySelected = useCallback(() => {
		setClipboard(notes.filter((n) => selectedIds.has(n.id)).map((n) => ({ ...n })));
	}, [notes, selectedIds]);

	const cutSelected = useCallback(() => {
		copySelected();
		deleteSelected();
	}, [copySelected, deleteSelected]);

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
			}));
			onNotesChange([...notes, ...newNotes]);
			setSelectedIds(new Set(newNotes.map((n) => n.id)));
		},
		[clipboard, notes, onNotesChange, pushUndo],
	);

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
		}));
		onNotesChange([...notes, ...dupes]);
		setSelectedIds(new Set(dupes.map((n) => n.id)));
	}, [notes, selectedIds, onNotesChange, pushUndo]);

	const noteAt = useCallback(
		(tick: number, pitch: number): PianoNote | undefined => {
			return notes.find(
				(n) => n.pitch === pitch && tick >= n.start && tick < n.start + n.duration,
			);
		},
		[notes],
	);

	return {
		notes,
		selectedIds,
		editMode,
		setEditMode,
		snap,
		setSnap,
		showVelocity,
		setShowVelocity,
		clipboard,
		canUndo: undoStack.current.length > 0,
		canRedo: redoStack.current.length > 0,

		addNote,
		deleteNotes,
		deleteSelected,
		moveNotes,
		resizeNote,
		setNoteVelocity,
		toggleGlide,

		selectAll,
		clearSelection,
		toggleSelect,
		selectInRect,

		copySelected,
		cutSelected,
		paste,
		duplicateSelected,

		undo,
		redo,
		noteAt,
	};
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/usePianoRoll.ts
git commit -m "feat(beatlab): add usePianoRoll hook — note CRUD, selection, clipboard, undo/redo"
```

---

## Task 9: Piano Roll Canvas Renderer

**Files:**
- Create: `src/lib/beatlab/pianoRollRenderer.ts`

- [ ] **Step 1: Build the canvas renderer**

This module draws the piano roll grid, notes, scale highlighting, playhead, and selection marquee onto an HTML5 Canvas.

```typescript
// src/lib/beatlab/pianoRollRenderer.ts
import type { PianoNote } from "../../hooks/useBeatLab";
import { trackColor, trackColorAlpha } from "./trackColors";
import { NOTE_NAMES } from "../audio/notes";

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
}

const PIANO_KEY_WIDTH = 40;
const TOTAL_SEMITONES = 128;
const GRID_LINE_COLOR = "rgba(255,255,255,0.04)";
const BEAT_LINE_COLOR = "rgba(255,255,255,0.08)";
const BAR_LINE_COLOR = "rgba(255,255,255,0.15)";
const OCTAVE_LINE_COLOR = "rgba(255,255,255,0.12)";
const BLACK_KEY_BG = "rgba(0,0,0,0.15)";
const SCALE_TINT = "rgba(0,120,212,0.035)";
const PLAYHEAD_COLOR = "rgba(255,255,255,0.6)";

function isBlackKey(midi: number): boolean {
	const pc = midi % 12;
	return [1, 3, 6, 8, 10].includes(pc);
}

export function render(ctx: CanvasRenderingContext2D, width: number, height: number, state: RenderState) {
	const {
		notes, selectedIds, trackIndex,
		scrollX, scrollY, ticksPerPixel, pixelsPerSemitone,
		scaleNotes, playheadTick, patternTicks, marquee,
	} = state;

	ctx.clearRect(0, 0, width, height);
	ctx.fillStyle = "#1a1a2e";
	ctx.fillRect(0, 0, width, height);

	const gridWidth = width - PIANO_KEY_WIDTH;
	const totalHeight = TOTAL_SEMITONES * pixelsPerSemitone;
	const color = trackColor(trackIndex);

	// ── Row backgrounds (black keys, scale tint) ──────────
	for (let midi = 0; midi < TOTAL_SEMITONES; midi++) {
		const y = totalHeight - (midi + 1) * pixelsPerSemitone - scrollY;
		if (y + pixelsPerSemitone < 0 || y > height) continue;

		// Black key darker background
		if (isBlackKey(midi)) {
			ctx.fillStyle = BLACK_KEY_BG;
			ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);
		}

		// Scale highlighting
		if (scaleNotes && scaleNotes.includes(midi % 12)) {
			ctx.fillStyle = SCALE_TINT;
			ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);
		}

		// Octave separator (C notes)
		if (midi % 12 === 0) {
			ctx.strokeStyle = OCTAVE_LINE_COLOR;
			ctx.beginPath();
			ctx.moveTo(PIANO_KEY_WIDTH, y + pixelsPerSemitone);
			ctx.lineTo(width, y + pixelsPerSemitone);
			ctx.stroke();
		}

		// Row grid line
		ctx.strokeStyle = GRID_LINE_COLOR;
		ctx.beginPath();
		ctx.moveTo(PIANO_KEY_WIDTH, y);
		ctx.lineTo(width, y);
		ctx.stroke();
	}

	// ── Vertical grid lines (beats, bars) ─────────────────
	const pxPerTick = 1 / ticksPerPixel;
	const tickStart = Math.floor(scrollX * ticksPerPixel);
	const tickEnd = Math.ceil((scrollX + gridWidth) * ticksPerPixel);
	const beatTicks = 480;
	const barTicks = beatTicks * 4;
	const sixteenthTicks = beatTicks / 4;

	for (let tick = Math.floor(tickStart / sixteenthTicks) * sixteenthTicks; tick <= tickEnd; tick += sixteenthTicks) {
		if (tick < 0) continue;
		const x = PIANO_KEY_WIDTH + tick * pxPerTick - scrollX;
		if (x < PIANO_KEY_WIDTH || x > width) continue;

		if (tick % barTicks === 0) {
			ctx.strokeStyle = BAR_LINE_COLOR;
		} else if (tick % beatTicks === 0) {
			ctx.strokeStyle = BEAT_LINE_COLOR;
		} else {
			ctx.strokeStyle = GRID_LINE_COLOR;
		}
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, height);
		ctx.stroke();
	}

	// ── Notes ─────────────────────────────────────────────
	for (const note of notes) {
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
		const w = note.duration * pxPerTick;
		const y = totalHeight - (note.pitch + 1) * pixelsPerSemitone - scrollY;

		if (x + w < PIANO_KEY_WIDTH || x > width || y + pixelsPerSemitone < 0 || y > height) continue;

		const selected = selectedIds.has(note.id);
		const alpha = 0.5 + (note.velocity / 127) * 0.4;

		// Note body
		ctx.fillStyle = trackColorAlpha(trackIndex, alpha);
		ctx.beginPath();
		ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
		ctx.fill();

		// Selection border
		if (selected) {
			ctx.strokeStyle = "#ffffff";
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
			ctx.stroke();
			ctx.lineWidth = 1;
		}

		// Glide indicator
		if (note.glide) {
			ctx.fillStyle = "rgba(255,255,255,0.4)";
			ctx.beginPath();
			ctx.arc(x + w - 4, y + pixelsPerSemitone / 2, 2, 0, Math.PI * 2);
			ctx.fill();
		}

		// Note label (only if wide enough)
		if (w > 24) {
			ctx.fillStyle = "rgba(255,255,255,0.8)";
			ctx.font = "bold 8px system-ui";
			ctx.textBaseline = "middle";
			const label = `${NOTE_NAMES[note.pitch % 12]}${Math.floor(note.pitch / 12) - 1}`;
			ctx.fillText(label, x + 3, y + pixelsPerSemitone / 2);
		}
	}

	// ── Playhead ──────────────────────────────────────────
	if (playheadTick >= 0) {
		const px = PIANO_KEY_WIDTH + playheadTick * pxPerTick - scrollX;
		if (px >= PIANO_KEY_WIDTH && px <= width) {
			ctx.strokeStyle = PLAYHEAD_COLOR;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(px, 0);
			ctx.lineTo(px, height);
			ctx.stroke();
			ctx.lineWidth = 1;
		}
	}

	// ── Pattern boundary ──────────────────────────────────
	const patternEndX = PIANO_KEY_WIDTH + patternTicks * pxPerTick - scrollX;
	if (patternEndX >= PIANO_KEY_WIDTH && patternEndX <= width) {
		ctx.fillStyle = "rgba(0,0,0,0.3)";
		ctx.fillRect(patternEndX, 0, width - patternEndX, height);
		ctx.strokeStyle = "rgba(255,100,100,0.4)";
		ctx.beginPath();
		ctx.moveTo(patternEndX, 0);
		ctx.lineTo(patternEndX, height);
		ctx.stroke();
	}

	// ── Selection marquee ─────────────────────────────────
	if (marquee) {
		ctx.strokeStyle = "rgba(0,120,212,0.6)";
		ctx.fillStyle = "rgba(0,120,212,0.1)";
		ctx.setLineDash([4, 4]);
		const mx = Math.min(marquee.x1, marquee.x2);
		const my = Math.min(marquee.y1, marquee.y2);
		const mw = Math.abs(marquee.x2 - marquee.x1);
		const mh = Math.abs(marquee.y2 - marquee.y1);
		ctx.fillRect(mx, my, mw, mh);
		ctx.strokeRect(mx, my, mw, mh);
		ctx.setLineDash([]);
	}

	// ── Piano keys column ─────────────────────────────────
	ctx.fillStyle = "#111118";
	ctx.fillRect(0, 0, PIANO_KEY_WIDTH, height);

	for (let midi = 0; midi < TOTAL_SEMITONES; midi++) {
		const y = totalHeight - (midi + 1) * pixelsPerSemitone - scrollY;
		if (y + pixelsPerSemitone < 0 || y > height) continue;

		const black = isBlackKey(midi);
		ctx.fillStyle = black ? "#222" : "#ddd";
		ctx.fillRect(0, y, black ? PIANO_KEY_WIDTH * 0.65 : PIANO_KEY_WIDTH - 1, pixelsPerSemitone - 1);

		// Label C notes
		if (midi % 12 === 0) {
			ctx.fillStyle = black ? "#888" : "#333";
			ctx.font = "bold 8px system-ui";
			ctx.textBaseline = "middle";
			ctx.fillText(`C${Math.floor(midi / 12) - 1}`, PIANO_KEY_WIDTH - 20, y + pixelsPerSemitone / 2);
		}
	}
}

// ── Hit-testing helpers ───────────────────────────────────

export function pixelToTick(px: number, scrollX: number, ticksPerPixel: number): number {
	return (px - PIANO_KEY_WIDTH + scrollX) * ticksPerPixel;
}

export function pixelToMidi(py: number, scrollY: number, pixelsPerSemitone: number): number {
	const totalHeight = TOTAL_SEMITONES * pixelsPerSemitone;
	return Math.floor((totalHeight - py - scrollY) / pixelsPerSemitone);
}

export function noteEdgeAt(
	px: number, py: number, notes: PianoNote[],
	scrollX: number, scrollY: number,
	ticksPerPixel: number, pixelsPerSemitone: number,
): { note: PianoNote; edge: "left" | "right" | "body" } | null {
	const pxPerTick = 1 / ticksPerPixel;
	const totalHeight = TOTAL_SEMITONES * pixelsPerSemitone;

	for (let i = notes.length - 1; i >= 0; i--) {
		const note = notes[i];
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
		const w = note.duration * pxPerTick;
		const y = totalHeight - (note.pitch + 1) * pixelsPerSemitone - scrollY;

		if (px >= x && px <= x + w && py >= y && py <= y + pixelsPerSemitone) {
			const edgeThreshold = Math.min(6, w * 0.25);
			if (px - x < edgeThreshold) return { note, edge: "left" };
			if (x + w - px < edgeThreshold) return { note, edge: "right" };
			return { note, edge: "body" };
		}
	}
	return null;
}

export { PIANO_KEY_WIDTH };
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/beatlab/pianoRollRenderer.ts
git commit -m "feat(beatlab): add piano roll canvas renderer — grid, notes, scale tint, playhead"
```

---

## Task 10: PianoRoll Component

**Files:**
- Create: `src/components/beatlab/PianoRoll.tsx`
- Create: `src/components/beatlab/PianoKeys.tsx`
- Create: `src/components/beatlab/VelocityLane.tsx`

- [ ] **Step 1: Build PianoKeys component (separate from canvas for standalone use)**

```typescript
// src/components/beatlab/PianoKeys.tsx
// Intentionally left empty — piano keys are rendered directly in the canvas
// by pianoRollRenderer.ts. This file exists only if we need a standalone
// React-based piano keys column in the future.
export {};
```

Actually, since the renderer draws keys directly, we don't need this file. Skip it.

- [ ] **Step 2: Build VelocityLane component**

```typescript
// src/components/beatlab/VelocityLane.tsx
import { useCallback, useRef } from "react";
import type { PianoNote } from "../../hooks/useBeatLab";
import { trackColor, trackColorAlpha } from "../../lib/beatlab/trackColors";

interface Props {
	notes: PianoNote[];
	trackIndex: number;
	scrollX: number;
	ticksPerPixel: number;
	patternTicks: number;
	onSetVelocity: (id: string, velocity: number) => void;
}

const LANE_HEIGHT = 56;
const PIANO_KEY_WIDTH = 40;

export function VelocityLane({ notes, trackIndex, scrollX, ticksPerPixel, patternTicks, onSetVelocity }: Props) {
	const dragging = useRef<string | null>(null);
	const laneRef = useRef<HTMLDivElement>(null);

	const pxPerTick = 1 / ticksPerPixel;
	const color = trackColor(trackIndex);

	const handlePointerDown = useCallback((e: React.PointerEvent, noteId: string) => {
		dragging.current = noteId;
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
		updateVelocity(e, noteId);
	}, []);

	const updateVelocity = useCallback((e: React.PointerEvent, noteId: string) => {
		const rect = laneRef.current?.getBoundingClientRect();
		if (!rect) return;
		const y = e.clientY - rect.top;
		const vel = Math.round(Math.max(1, Math.min(127, (1 - y / LANE_HEIGHT) * 127)));
		onSetVelocity(noteId, vel);
	}, [onSetVelocity]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (dragging.current) updateVelocity(e, dragging.current);
	}, [updateVelocity]);

	const handlePointerUp = useCallback(() => {
		dragging.current = null;
	}, []);

	return (
		<div
			ref={laneRef}
			className="relative border-t border-border bg-card/20"
			style={{ height: LANE_HEIGHT }}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
		>
			<span className="absolute left-1 top-1 text-[8px] text-text-muted/50 uppercase">Vel</span>
			{notes.map((note) => {
				const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
				const w = Math.max(4, note.duration * pxPerTick);
				const h = (note.velocity / 127) * (LANE_HEIGHT - 4);
				const alpha = 0.4 + (note.velocity / 127) * 0.5;

				if (x + w < PIANO_KEY_WIDTH || x > 2000) return null;

				return (
					<div
						key={note.id}
						className="absolute bottom-0 cursor-ns-resize rounded-t-sm"
						style={{
							left: x,
							width: w,
							height: h,
							backgroundColor: trackColorAlpha(trackIndex, alpha),
						}}
						onPointerDown={(e) => handlePointerDown(e, note.id)}
					/>
				);
			})}
		</div>
	);
}
```

- [ ] **Step 3: Build PianoRoll component**

```typescript
// src/components/beatlab/PianoRoll.tsx
import { useRef, useEffect, useCallback, useState } from "react";
import type { PianoNote } from "../../hooks/useBeatLab";
import { usePianoRoll, type EditMode } from "../../hooks/usePianoRoll";
import { useScale } from "../../hooks/useScale";
import { ScaleSelector } from "./ScaleSelector";
import { ChordHelper } from "./ChordHelper";
import { VelocityLane } from "./VelocityLane";
import { SNAP_VALUES, type SnapValue, patternTicks as calcPatternTicks, snapTick } from "../../lib/audio/ticks";
import { trackColor } from "../../lib/beatlab/trackColors";
import {
	render,
	pixelToTick,
	pixelToMidi,
	noteEdgeAt,
	PIANO_KEY_WIDTH,
	type RenderState,
} from "../../lib/beatlab/pianoRollRenderer";
import { TRACK_LABELS } from "../../lib/audio/drumSynth";
import { getContext, getTrackDest } from "../../lib/audio/engine";
import { noteToFreq } from "../../lib/audio/notes";

interface Props {
	trackIndex: number;
	notes: PianoNote[];
	onNotesChange: (notes: PianoNote[]) => void;
	stepCount: 16 | 32 | 64;
	currentStep: number;
	bpm: number;
	playing: boolean;
}

const DEFAULT_TICKS_PER_PIXEL = 2;
const DEFAULT_PX_PER_SEMITONE = 14;

export function PianoRoll({
	trackIndex, notes, onNotesChange, stepCount, currentStep, bpm, playing,
}: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const [scrollX, setScrollX] = useState(0);
	const [scrollY, setScrollY] = useState(DEFAULT_PX_PER_SEMITONE * 60);
	const [ticksPerPixel, setTicksPerPixel] = useState(DEFAULT_TICKS_PER_PIXEL);
	const [pixelsPerSemitone, setPixelsPerSemitone] = useState(DEFAULT_PX_PER_SEMITONE);
	const [showChordHelper, setShowChordHelper] = useState(false);
	const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

	const pr = usePianoRoll(notes, onNotesChange);
	const scale = useScale();
	const ptTicks = calcPatternTicks(stepCount);

	// Convert currentStep to tick for playhead
	const playheadTick = playing && currentStep >= 0
		? currentStep * (ptTicks / stepCount)
		: -1;

	// ── Canvas render loop ────────────────────────────────
	useEffect(() => {
		const canvas = canvasRef.current;
		const container = containerRef.current;
		if (!canvas || !container) return;

		const obs = new ResizeObserver(() => {
			canvas.width = container.clientWidth;
			canvas.height = container.clientHeight;
		});
		obs.observe(container);
		canvas.width = container.clientWidth;
		canvas.height = container.clientHeight;
		return () => obs.disconnect();
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const state: RenderState = {
			notes,
			selectedIds: pr.selectedIds,
			trackIndex,
			scrollX,
			scrollY,
			ticksPerPixel,
			pixelsPerSemitone,
			scaleNotes: scale.scaleNotes,
			playheadTick,
			patternTicks: ptTicks,
			marquee,
		};

		render(ctx, canvas.width, canvas.height, state);
	});

	// ── Mouse interactions ─────────────────────────────────
	const dragState = useRef<{
		type: "none" | "draw" | "move" | "resize-right" | "resize-left" | "marquee" | "pan";
		startX: number;
		startY: number;
		noteId?: string;
		origStart?: number;
		origDuration?: number;
	}>({ type: "none", startX: 0, startY: 0 });

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;

		// Middle click = pan
		if (e.button === 1) {
			dragState.current = { type: "pan", startX: e.clientX, startY: e.clientY };
			canvas.setPointerCapture(e.pointerId);
			return;
		}

		if (px < PIANO_KEY_WIDTH) return;

		const tick = pixelToTick(px, scrollX, ticksPerPixel);
		const midi = pixelToMidi(py, scrollY, pixelsPerSemitone);

		if (pr.editMode === "draw") {
			const existing = pr.noteAt(snapTick(tick, pr.snap), midi);
			if (existing) {
				pr.deleteNotes(new Set([existing.id]));
			} else {
				const snapped = snapTick(tick, pr.snap);
				const defaultDuration = pr.snap === "none" ? 120 : snapTick(120, pr.snap);
				dragState.current = { type: "draw", startX: px, startY: py };
				const shiftHeld = e.shiftKey;
				const pitch = shiftHeld ? scale.snapToScale(midi) : midi;
				pr.addNote(pitch, snapped, defaultDuration);
			}
		} else {
			// Select mode
			const hit = noteEdgeAt(px, py, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone);
			if (hit) {
				if (hit.edge === "body") {
					pr.toggleSelect(hit.note.id, e.shiftKey);
					dragState.current = {
						type: "move",
						startX: px,
						startY: py,
						noteId: hit.note.id,
					};
				} else {
					pr.toggleSelect(hit.note.id, false);
					dragState.current = {
						type: hit.edge === "right" ? "resize-right" : "resize-left",
						startX: px,
						startY: py,
						noteId: hit.note.id,
						origStart: hit.note.start,
						origDuration: hit.note.duration,
					};
				}
			} else {
				// Start marquee selection
				pr.clearSelection();
				dragState.current = { type: "marquee", startX: px, startY: py };
				setMarquee({ x1: px, y1: py, x2: px, y2: py });
			}
		}
		canvas.setPointerCapture(e.pointerId);
	}, [pr, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scale]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;
		const ds = dragState.current;

		if (ds.type === "pan") {
			const dx = e.clientX - ds.startX;
			const dy = e.clientY - ds.startY;
			setScrollX((s) => Math.max(0, s - dx));
			setScrollY((s) => Math.max(0, s - dy));
			ds.startX = e.clientX;
			ds.startY = e.clientY;
			return;
		}

		if (ds.type === "marquee") {
			setMarquee({ x1: ds.startX, y1: ds.startY, x2: px, y2: py });
			const t1 = pixelToTick(ds.startX, scrollX, ticksPerPixel);
			const t2 = pixelToTick(px, scrollX, ticksPerPixel);
			const m1 = pixelToMidi(ds.startY, scrollY, pixelsPerSemitone);
			const m2 = pixelToMidi(py, scrollY, pixelsPerSemitone);
			pr.selectInRect(t1, t2, m1, m2);
			return;
		}

		if (ds.type === "move" && pr.selectedIds.size > 0) {
			const deltaPx = px - ds.startX;
			const deltaPy = py - ds.startY;
			const deltaTick = Math.round(deltaPx * ticksPerPixel);
			const deltaPitch = -Math.round(deltaPy / pixelsPerSemitone);
			if (deltaTick !== 0 || deltaPitch !== 0) {
				pr.moveNotes(pr.selectedIds, deltaPitch, deltaTick);
				ds.startX = px;
				ds.startY = py;
			}
			return;
		}

		if ((ds.type === "resize-right" || ds.type === "resize-left") && ds.noteId) {
			const deltaPx = px - ds.startX;
			const deltaTick = Math.round(deltaPx * ticksPerPixel);
			if (ds.type === "resize-right") {
				pr.resizeNote(ds.noteId, (ds.origDuration ?? 120) + deltaTick);
			}
			return;
		}

		// Note preview on hover
		if (px > PIANO_KEY_WIDTH) handleHoverPreview(py);

		// Update cursor
		if (pr.editMode === "select" && px > PIANO_KEY_WIDTH) {
			const hit = noteEdgeAt(px, py, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone);
			if (hit?.edge === "left" || hit?.edge === "right") {
				canvas.style.cursor = "ew-resize";
			} else if (hit?.edge === "body") {
				canvas.style.cursor = "grab";
			} else {
				canvas.style.cursor = "crosshair";
			}
		}
	}, [pr, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone]);

	const handlePointerUp = useCallback(() => {
		dragState.current = { type: "none", startX: 0, startY: 0 };
		setMarquee(null);
	}, []);

	// ── Scroll / Zoom ─────────────────────────────────────
	const handleWheel = useCallback((e: React.WheelEvent) => {
		if (e.ctrlKey) {
			e.preventDefault();
			if (e.shiftKey) {
				// Vertical zoom
				setPixelsPerSemitone((v) => Math.max(6, Math.min(30, v - Math.sign(e.deltaY))));
			} else {
				// Horizontal zoom
				setTicksPerPixel((v) => Math.max(0.5, Math.min(10, v + Math.sign(e.deltaY) * 0.25)));
			}
		} else {
			setScrollX((s) => Math.max(0, s + e.deltaX));
			setScrollY((s) => Math.max(0, s + e.deltaY));
		}
	}, []);

	// ── Keyboard shortcuts ────────────────────────────────
	const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
		const ctrl = e.ctrlKey || e.metaKey;
		switch (e.key) {
			case "b":
			case "B":
				if (!ctrl) pr.setEditMode(pr.editMode === "draw" ? "select" : "draw");
				break;
			case "a":
				if (ctrl) { e.preventDefault(); pr.selectAll(); }
				break;
			case "c":
				if (ctrl) pr.copySelected();
				break;
			case "x":
				if (ctrl) pr.cutSelected();
				break;
			case "v":
				if (ctrl) pr.paste(0);
				break;
			case "d":
				if (ctrl) { e.preventDefault(); pr.duplicateSelected(); }
				break;
			case "Delete":
			case "Backspace":
				pr.deleteSelected();
				break;
			case "z":
				if (ctrl && !e.shiftKey) pr.undo();
				if (ctrl && e.shiftKey) pr.redo();
				break;
			case "y":
				if (ctrl) pr.redo();
				break;
			case "ArrowUp":
				if (ctrl) pr.moveNotes(pr.selectedIds, 12, 0);
				else pr.moveNotes(pr.selectedIds, 1, 0);
				e.preventDefault();
				break;
			case "ArrowDown":
				if (ctrl) pr.moveNotes(pr.selectedIds, -12, 0);
				else pr.moveNotes(pr.selectedIds, -1, 0);
				e.preventDefault();
				break;
			case "ArrowLeft":
				pr.moveNotes(pr.selectedIds, 0, -(pr.snap === "none" ? 120 : snapTick(120, pr.snap)));
				e.preventDefault();
				break;
			case "ArrowRight":
				pr.moveNotes(pr.selectedIds, 0, pr.snap === "none" ? 120 : snapTick(120, pr.snap));
				e.preventDefault();
				break;
		}
	}, [pr, scale]);

	// ── Note preview on hover (draw mode) ─────────────────
	const lastPreviewRef = useRef<number>(-1);
	const handleHoverPreview = useCallback((py: number) => {
		if (pr.editMode !== "draw") return;
		const midi = pixelToMidi(py, scrollY, pixelsPerSemitone);
		if (midi === lastPreviewRef.current || midi < 0 || midi > 127) return;
		lastPreviewRef.current = midi;
		const ctx2 = getContext();
		const dest = getTrackDest(trackIndex);
		const osc = ctx2.createOscillator();
		const g = ctx2.createGain();
		osc.type = "triangle";
		osc.frequency.value = noteToFreq(midi);
		g.gain.setValueAtTime(0.08, ctx2.currentTime);
		g.gain.exponentialRampToValueAtTime(0.001, ctx2.currentTime + 0.15);
		osc.connect(g).connect(dest);
		osc.start(ctx2.currentTime);
		osc.stop(ctx2.currentTime + 0.2);
	}, [pr.editMode, scrollY, pixelsPerSemitone, trackIndex]);

	// ── Context menu ──────────────────────────────────────
	const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
	const handleContextMenu = useCallback((e: React.MouseEvent) => {
		e.preventDefault();
		if (pr.editMode === "select") {
			setContextMenu({ x: e.clientX, y: e.clientY });
		}
	}, [pr.editMode]);

	return (
		<div className="flex flex-col h-full" tabIndex={0} onKeyDown={handleKeyDown}>
			{/* Toolbar */}
			<div className="flex items-center gap-3 px-3 py-1 bg-card/30 border-b border-border/50">
				{/* Track indicator */}
				<div className="flex items-center gap-1.5">
					<span
						className="w-2 h-2 rounded-full"
						style={{ backgroundColor: trackColor(trackIndex) }}
					/>
					<span className="text-[10px] font-semibold text-text-primary">
						{TRACK_LABELS[trackIndex]}
					</span>
				</div>

				<div className="w-px h-4 bg-border" />

				{/* Edit mode */}
				<div className="flex items-center gap-1">
					<button
						onClick={() => pr.setEditMode("draw")}
						className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
							pr.editMode === "draw"
								? "bg-brand/20 text-brand"
								: "text-text-muted hover:text-text-primary"
						}`}
					>
						✏ Draw
					</button>
					<button
						onClick={() => pr.setEditMode("select")}
						className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
							pr.editMode === "select"
								? "bg-brand/20 text-brand"
								: "text-text-muted hover:text-text-primary"
						}`}
					>
						⬚ Select
					</button>
				</div>

				<div className="w-px h-4 bg-border" />

				{/* Snap */}
				<div className="flex items-center gap-1">
					<span className="text-[9px] text-text-muted">Snap</span>
					<select
						value={pr.snap}
						onChange={(e) => pr.setSnap(e.target.value as SnapValue)}
						className="bg-panel border border-border rounded px-1 py-0.5 text-[9px] text-text-primary outline-none"
					>
						{SNAP_VALUES.map((v) => (
							<option key={v} value={v}>{v}</option>
						))}
					</select>
				</div>

				<div className="w-px h-4 bg-border" />

				{/* Scale */}
				<ScaleSelector
					root={scale.root}
					scale={scale.scale}
					scaleNames={scale.scaleNames}
					onSetRoot={scale.setRoot}
					onSetScale={scale.setScale}
				/>

				<div className="w-px h-4 bg-border" />

				{/* Chord helper toggle */}
				<button
					onClick={() => setShowChordHelper(!showChordHelper)}
					className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
						showChordHelper
							? "bg-accent/20 text-accent-soft"
							: "text-text-muted hover:text-text-primary"
					}`}
				>
					Chords
				</button>

				{/* Velocity lane toggle */}
				<button
					onClick={() => pr.setShowVelocity(!pr.showVelocity)}
					className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
						pr.showVelocity
							? "bg-accent/20 text-accent-soft"
							: "text-text-muted hover:text-text-primary"
					}`}
				>
					Vel
				</button>
			</div>

			{/* Chord helper bar */}
			{showChordHelper && scale.chords.length > 0 && (
				<ChordHelper
					chords={scale.chords}
					trackIndex={trackIndex}
					bpm={bpm}
				/>
			)}

			{/* Canvas */}
			<div ref={containerRef} className="flex-1 min-h-0 relative">
				<canvas
					ref={canvasRef}
					className="absolute inset-0"
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={handlePointerUp}
					onWheel={handleWheel}
					onContextMenu={handleContextMenu}
					style={{ cursor: pr.editMode === "draw" ? "crosshair" : "default" }}
				/>
			</div>

			{/* Context menu overlay */}
			{contextMenu && (
				<div
					className="fixed inset-0 z-50"
					onClick={() => setContextMenu(null)}
				>
					<div
						className="absolute bg-panel-elevated border border-border rounded shadow-lg py-1 min-w-[120px]"
						style={{ left: contextMenu.x, top: contextMenu.y }}
					>
						{[
							{ label: "Cut", action: () => pr.cutSelected(), shortcut: "Ctrl+X" },
							{ label: "Copy", action: () => pr.copySelected(), shortcut: "Ctrl+C" },
							{ label: "Paste", action: () => pr.paste(0), shortcut: "Ctrl+V" },
							{ label: "Duplicate", action: () => pr.duplicateSelected(), shortcut: "Ctrl+D" },
							{ label: "Select All", action: () => pr.selectAll(), shortcut: "Ctrl+A" },
							{ label: "Delete", action: () => pr.deleteSelected(), shortcut: "Del" },
						].map((item) => (
							<button
								key={item.label}
								onClick={(e) => { e.stopPropagation(); item.action(); setContextMenu(null); }}
								className="w-full flex items-center justify-between px-3 py-1 text-[10px] text-text-secondary hover:text-text-primary hover:bg-card transition-colors"
							>
								<span>{item.label}</span>
								<span className="text-text-muted text-[8px] ml-4">{item.shortcut}</span>
							</button>
						))}
						{pr.selectedIds.size === 1 && (
							<>
								<div className="h-px bg-border mx-1 my-0.5" />
								<button
									onClick={(e) => {
										e.stopPropagation();
										const id = [...pr.selectedIds][0];
										pr.toggleGlide(id);
										setContextMenu(null);
									}}
									className="w-full px-3 py-1 text-[10px] text-text-secondary hover:text-text-primary hover:bg-card transition-colors text-left"
								>
									Toggle Glide
								</button>
							</>
						)}
					</div>
				</div>
			)}

			{/* Velocity lane */}
			{pr.showVelocity && (
				<VelocityLane
					notes={notes}
					trackIndex={trackIndex}
					scrollX={scrollX}
					ticksPerPixel={ticksPerPixel}
					patternTicks={ptTicks}
					onSetVelocity={pr.setNoteVelocity}
				/>
			)}
		</div>
	);
}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/PianoRoll.tsx src/components/beatlab/VelocityLane.tsx
git commit -m "feat(beatlab): add PianoRoll component — canvas editor with draw/select, velocity lane"
```

---

## Task 11: ChordHelper Component

**Files:**
- Create: `src/components/beatlab/ChordHelper.tsx`

- [ ] **Step 1: Build ChordHelper**

```typescript
// src/components/beatlab/ChordHelper.tsx
import { useCallback } from "react";
import type { DiatonicChord } from "../../lib/audio/scales";
import { noteToFreq, NOTE_NAMES } from "../../lib/audio/notes";
import { getContext, getTrackDest } from "../../lib/audio/engine";
import { trackColorAlpha } from "../../lib/beatlab/trackColors";

interface Props {
	chords: DiatonicChord[];
	trackIndex: number;
	bpm: number;
}

export function ChordHelper({ chords, trackIndex, bpm }: Props) {
	const previewChord = useCallback((pitches: number[]) => {
		const ctx = getContext();
		const dest = getTrackDest(trackIndex);
		const now = ctx.currentTime;

		for (const pc of pitches) {
			const midi = pc + 60; // octave 4
			const freq = noteToFreq(midi);
			const osc = ctx.createOscillator();
			const g = ctx.createGain();
			osc.type = "triangle";
			osc.frequency.value = freq;
			g.gain.setValueAtTime(0.15, now);
			g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
			osc.connect(g).connect(dest);
			osc.start(now);
			osc.stop(now + 0.55);
		}
	}, [trackIndex]);

	return (
		<div className="flex items-center gap-1 px-3 py-1 bg-panel/30 border-b border-border/50 overflow-x-auto">
			<span className="text-[8px] text-text-muted uppercase tracking-wider shrink-0 mr-1">Chords</span>
			{chords.map((chord) => (
				<button
					key={chord.numeral}
					onClick={() => previewChord(chord.pitches)}
					className="flex flex-col items-center px-2 py-0.5 rounded border border-border/50 hover:bg-card/50 transition-colors shrink-0"
					title={`${chord.name}: ${chord.pitches.map((p) => NOTE_NAMES[p % 12]).join("-")}`}
				>
					<span className="text-[9px] font-bold text-text-primary">{chord.numeral}</span>
					<span className="text-[7px] text-text-muted">{chord.name}</span>
				</button>
			))}
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/ChordHelper.tsx
git commit -m "feat(beatlab): add ChordHelper — diatonic chord preview buttons"
```

---

## Task 12: Wire PianoRoll into BeatLabScreen

**Files:**
- Modify: `src/hooks/useBeatLab.ts` (add pianoNotes mutation methods)
- Modify: `src/screens/BeatLabScreen.tsx` (replace placeholder with real PianoRoll)

- [ ] **Step 1: Add pianoNotes mutation to useBeatLab**

Add to `src/hooks/useBeatLab.ts` a `setPianoNotes` callback that updates the active pattern's `pianoNotes` for a specific track:

```typescript
const setPianoNotes = useCallback(
	(track: number, newNotes: PianoNote[]) => {
		setPatterns((prev) => {
			const next = [...prev];
			const pat = { ...next[activePatternIndex] };
			pat.pianoNotes = pat.pianoNotes.map((arr, i) =>
				i === track ? newNotes : arr,
			);
			next[activePatternIndex] = pat;
			return next;
		});
	},
	[activePatternIndex],
);
```

Add to return object:
```typescript
setPianoNotes,
```

- [ ] **Step 2: Replace piano roll placeholder in BeatLabScreen**

Import `PianoRoll` and replace the placeholder `<div>` in `CenterView`'s `pianoRoll` prop:

```tsx
import { PianoRoll } from "../components/beatlab/PianoRoll";

// In the CenterView pianoRoll prop:
pianoRoll={
	<PianoRoll
		trackIndex={lab.selectedTrack}
		notes={lab.pianoNotes[lab.selectedTrack] ?? []}
		onNotesChange={(n) => lab.setPianoNotes(lab.selectedTrack, n)}
		stepCount={lab.stepCount}
		currentStep={lab.currentStep}
		bpm={lab.bpm}
		playing={lab.playing}
	/>
}
```

- [ ] **Step 3: Sync selectedTrack with FX panel**

When a track is selected in `TrackStrip`, also update the effects panel's selected track. In `BeatLabScreen`, connect them:

```typescript
// Replace the fx.setSelectedTrack in TrackStrip's onSelectTrack:
onSelectTrack={(t) => {
	lab.setSelectedTrack(t);
	fx.setSelectedTrack(t);
}}
```

Update the FX Chain tab content to use `lab.selectedTrack` instead of `fx.selectedTrack !== null`:

```tsx
{
	id: "fx",
	label: "FX Chain",
	content: (
		<EffectChainPanel
			track={lab.selectedTrack}
			chain={fx.chains[lab.selectedTrack]}
			onAddEffect={(type) => fx.addEffect(lab.selectedTrack, type)}
			onRemoveEffect={(index) => fx.removeEffect(lab.selectedTrack, index)}
			onToggleEffect={(index) => fx.toggleEffect(lab.selectedTrack, index)}
			onSetParam={(index, param, val) => fx.setParam(lab.selectedTrack, index, param, val)}
			onClose={() => {}}
		/>
	),
},
```

- [ ] **Step 4: Test in browser**

Run: `npm run dev`
Verify:
- Click a melodic track (8-14) → piano roll appears in center
- Click a percussion track (0-7) → step sequencer appears
- Draw notes in the piano roll with click
- Select and move notes
- Velocity lane bars update when dragging
- Scale selector changes highlighting
- Chord helper plays preview chords
- Toggle between Steps/Piano Roll views manually

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useBeatLab.ts src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): wire PianoRoll into layout — full draw/select/velocity editing"
```

---

## Task 13: Sequencer Integration — Play PianoNotes

**Files:**
- Modify: `src/lib/audio/sequencer.ts`
- Modify: `src/lib/audio/engine.ts`
- Modify: `src/lib/audio/drumSynth.ts`
- Modify: `src/hooks/useBeatLab.ts`

- [ ] **Step 1: Add triggerNoteWithDuration to drumSynth**

Add to `src/lib/audio/drumSynth.ts` a function that plays a pitched note for a specific duration:

```typescript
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
	const ctx = getContext();
	const dest = getTrackDest(track);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, dest, time, velocity, note);
}
```

- [ ] **Step 2: Add pianoNotes support to Sequencer**

Modify `src/lib/audio/sequencer.ts` to accept and play `PianoNote[][]`. Add a new property and update the tick method:

After the existing `_notePattern` property, add:
```typescript
private _pianoNotes: PianoNote[][] = Array.from({ length: TRACKS }, () => []);
private _scheduledNoteIds: Set<string> = new Set();
```

Add setter:
```typescript
setPianoNotes(pianoNotes: PianoNote[][]) {
	this._pianoNotes = pianoNotes;
}
```

Add import at top:
```typescript
import type { PianoNote } from "../../hooks/useBeatLab";
import { tickToSeconds, PPQ, ticksPerStep } from "./ticks";
```

In the `tick()` method, after the existing step-based note scheduling, add piano note scheduling:

```typescript
// Schedule piano roll notes that fall within the current lookahead window
const bpmNow = this._bpm;
for (let t = 0; t < TRACKS; t++) {
	if (this._trackMuted[t]) continue;
	for (const note of this._pianoNotes[t]) {
		if (this._scheduledNoteIds.has(note.id)) continue;
		const noteTimeSec = tickToSeconds(note.start, bpmNow);
		const patternStartTime = this._nextTime - (this._step * (60 / bpmNow) / 4);
		const absTime = patternStartTime + noteTimeSec;
		if (absTime >= ctx.currentTime && absTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
			const durSec = tickToSeconds(note.duration, bpmNow);
			triggerSoundWithDuration(t, absTime, note.velocity / 127, this._kitIndex, note.pitch, durSec);
			this._scheduledNoteIds.add(note.id);
		}
	}
}
```

In the `stop()` method, clear scheduled IDs:
```typescript
this._scheduledNoteIds.clear();
```

In `play()`, clear scheduled IDs:
```typescript
this._scheduledNoteIds.clear();
```

- [ ] **Step 3: Sync pianoNotes to sequencer in useBeatLab**

In `src/hooks/useBeatLab.ts`, update the sequencer sync effect to pass pianoNotes:

```typescript
useEffect(() => {
	const seq = seqRef.current;
	if (!seq) return;
	seq.bpm = bpm;
	seq.swing = swing;
	seq.kitIndex = kitIndex;
	seq.setPattern(cloneGrid(grid));
	seq.setNotePattern(cloneGrid(noteGrid));
	seq.setPianoNotes(activePattern.pianoNotes ?? Array.from({ length: TRACKS }, () => []));
}, [bpm, swing, kitIndex, grid, noteGrid, activePattern.pianoNotes]);
```

- [ ] **Step 4: Test playback**

Run: `npm run dev`
Verify:
- Draw notes in piano roll for a melodic track (e.g., Bass on track 8)
- Press play — notes should sound at correct pitches and times
- Notes on the step sequencer still play correctly for percussion tracks
- Both systems coexist without interference

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/sequencer.ts src/lib/audio/engine.ts src/lib/audio/drumSynth.ts src/hooks/useBeatLab.ts
git commit -m "feat(beatlab): sequencer plays PianoNote[] — tick-based scheduling for melodic tracks"
```

---

## Task 14: Migration — noteGrid to pianoNotes

**Files:**
- Modify: `src/hooks/useBeatLab.ts`

- [ ] **Step 1: Add migration function**

Add to `src/hooks/useBeatLab.ts`:

```typescript
import { ticksPerStep } from "../lib/audio/ticks";

function migrateNoteGrid(
	noteGrid: number[][],
	grid: number[][],
	stepCount: 16 | 32 | 64,
): PianoNote[][] {
	const tps = ticksPerStep(stepCount);
	return Array.from({ length: TRACKS }, (_, t) => {
		if (!MELODIC_TRACKS.has(t)) return [];
		const notes: PianoNote[] = [];
		const row = grid[t];
		const noteRow = noteGrid[t];
		if (!row || !noteRow) return [];
		for (let s = 0; s < row.length; s++) {
			if (row[s] > 0 && noteRow[s] > 0) {
				notes.push({
					id: crypto.randomUUID(),
					pitch: noteRow[s],
					start: s * tps,
					duration: tps,
					velocity: Math.min(127, row[s]),
				});
			}
		}
		return notes;
	});
}
```

- [ ] **Step 2: Call migration when loading patterns**

In `createPattern`, `pianoNotes` is already initialized to empty arrays. For existing patterns loaded from storage or presets that have `noteGrid` data but no `pianoNotes`, apply migration.

Add a `useMemo` that lazily migrates on first access:

```typescript
const pianoNotes = useMemo(() => {
	const raw = activePattern.pianoNotes;
	if (raw && raw.some((track) => track.length > 0)) return raw;
	// Check if there's noteGrid data to migrate
	const ng = activePattern.noteGrid ?? emptyNoteGrid(activePattern.steps);
	const g = activePattern.grid;
	const hasMelodicData = Array.from(MELODIC_TRACKS).some(
		(t) => g[t]?.some((v) => v > 0),
	);
	if (!hasMelodicData) return raw ?? Array.from({ length: TRACKS }, () => []);
	return migrateNoteGrid(ng, g, activePattern.steps);
}, [activePattern]);
```

Replace `activePattern.pianoNotes` references in the return object with this `pianoNotes` variable.

- [ ] **Step 3: Test migration**

Run: `npm run dev`
Verify:
- Load a preset pattern (e.g., "Trap" which has bass notes on track 8)
- Switch to the Bass track → piano roll should show migrated notes at correct positions
- Play the pattern — migrated notes should sound identical to before

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useBeatLab.ts
git commit -m "feat(beatlab): migrate noteGrid → pianoNotes for existing melodic track data"
```

---

## Task 15: Visual Polish — StepSequencer + PadGrid Track Colors

**Files:**
- Modify: `src/components/beatlab/StepSequencer.tsx`
- Modify: `src/components/beatlab/PadGrid.tsx`

- [ ] **Step 1: Update StepSequencer to use hex track colors**

In `src/components/beatlab/StepSequencer.tsx`:
- Import `trackColor, trackColorAlpha` from `../../lib/beatlab/trackColors`
- Remove the `TRACK_COLORS` and `STEP_ACTIVE_COLORS` Tailwind arrays
- Replace the colored dot `className` with inline `style={{ backgroundColor: trackColor(t) }}`
- Replace step active background with inline style: `style={{ backgroundColor: trackColorAlpha(t, 0.8), height: '${velPct}%' }}`

- [ ] **Step 2: Update PadGrid to use hex track colors**

In `src/components/beatlab/PadGrid.tsx`:
- Import `trackColor, trackColorAlpha` from `../../lib/beatlab/trackColors`
- Remove the `PAD_BG` Tailwind array
- Use inline styles for pad background and border:
```tsx
style={{
	backgroundColor: trackColorAlpha(i, 0.15),
	borderColor: trackColorAlpha(i, 0.35),
}}
```
- Add hover effect via `onPointerEnter`/`onPointerLeave` or keep Tailwind for transitions

- [ ] **Step 3: Test visuals**

Verify all components use consistent hex colors across track list, step sequencer, pad grid, and piano roll.

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/StepSequencer.tsx src/components/beatlab/PadGrid.tsx
git commit -m "feat(beatlab): unified hex track colors across sequencer, pads, and mixer"
```

---

## Task 16: Final Integration Test

- [ ] **Step 1: Full manual test**

Run: `npm run dev`

Test checklist:
- [ ] Zone layout: transport top, tracks left, center view, pads right, bottom dock
- [ ] Dragging dividers resizes all panels correctly
- [ ] Panel sizes persist across refresh (localStorage)
- [ ] Click percussion track (0-7) → step sequencer visible
- [ ] Click melodic track (8-14) → piano roll visible
- [ ] Manual Steps/Piano Roll toggle overrides auto-switch
- [ ] Auto button resets to auto-switch mode
- [ ] Draw mode: click to place notes, click existing to delete
- [ ] Select mode: click to select, drag to move, edge drag to resize
- [ ] Marquee selection: drag empty space to select region
- [ ] Shift+click adds to selection
- [ ] Arrow keys nudge selected notes
- [ ] Ctrl+Arrow up/down transposes by octave
- [ ] Ctrl+C/X/V copy/cut/paste
- [ ] Ctrl+D duplicates selection
- [ ] Delete key removes selection
- [ ] B key toggles draw/select mode
- [ ] Snap dropdown changes grid snap resolution
- [ ] Scale selector highlights in-key rows
- [ ] Shift+click in draw mode snaps pitch to scale
- [ ] Chord helper shows diatonic chords, click previews
- [ ] Velocity lane shows bars, drag to adjust
- [ ] Vel toggle hides/shows velocity lane
- [ ] Ctrl+scroll zooms horizontally
- [ ] Ctrl+Shift+scroll zooms vertically
- [ ] Middle-click drag pans the view
- [ ] Playhead moves during playback
- [ ] Notes play at correct pitch, time, and velocity
- [ ] Pattern presets with melodic data migrate correctly
- [ ] Bottom dock tabs switch between FX Chain / Instrument / Arrange
- [ ] Existing features still work: play, BPM, swing, patterns, export, pads, undo/redo
- [ ] Per-track colors consistent across all views

- [ ] **Step 2: Run all tests**

Run: `npx vitest run`
Expected: All PASS

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "feat(beatlab): Phase 7 complete — piano roll + zone layout overhaul"
```
