# Piano Roll UX Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 7 piano roll bugs/UX issues — unified undo, scale-only hit testing, drag-to-extend, conditional animation, rhythm track guard.

**Architecture:** Surgical fixes to existing files. Remove the duplicate undo stack in `usePianoRoll`, add a silent note setter to `useBeatLabV2`, fix hit testing math, add draw-drag handling, gate the rAF loop, and guard CenterView.

**Tech Stack:** React, TypeScript, Canvas2D, Vitest

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/hooks/useBeatLabV2.ts` | Modify | Add `setPianoNotesSilent`, export `pushSnapshot` |
| `src/hooks/usePianoRoll.ts` | Modify | Remove internal undo stack, accept external undo/redo |
| `src/lib/beatlab/pianoRollRenderer.ts` | Modify | Fix `noteEdgeAt` for scale-only mode |
| `src/lib/beatlab/pianoRollRenderer.test.ts` | Modify | Add tests for `noteEdgeAt` in scale-only mode |
| `src/components/beatlab/PianoRoll.tsx` | Modify | Wire unified undo, draw-drag, conditional rAF, pass scale to hit-test |
| `src/components/beatlab/VelocityLane.tsx` | Modify | Add `onPushUndo` prop |
| `src/components/beatlab/CenterView.tsx` | Modify | Disable piano roll for rhythm tracks |
| `src/screens/BeatLabScreen.tsx` | Modify | Pass new props down (pushSnapshot, setPianoNotesSilent, undo, redo) |

---

### Task 1: Add `setPianoNotesSilent` and export `pushSnapshot` from useBeatLabV2

**Files:**
- Modify: `src/hooks/useBeatLabV2.ts:40-106` (interface), `src/hooks/useBeatLabV2.ts:568-581` (setPianoNotes), `src/hooks/useBeatLabV2.ts:761-820` (return)

- [ ] **Step 1: Add `setPianoNotesSilent` and `pushSnapshot` to the interface**

In `src/hooks/useBeatLabV2.ts`, add to the `UseBeatLabV2` interface after `setPianoNotes`:

```typescript
setPianoNotesSilent: (trackId: string, notes: PianoNote[]) => void;
pushSnapshot: () => void;
```

- [ ] **Step 2: Implement `setPianoNotesSilent`**

Add directly after the existing `setPianoNotes` function (around line 581):

```typescript
const setPianoNotesSilent = useCallback((trackId: string, notes: PianoNote[]) => {
	setScenes((prev) => {
		const next = [...prev];
		const scene = next[activeSceneRef.current];
		if (!scene) return prev;
		const data = getTrackData(scene, trackId);
		const newData = new Map(scene.trackData);
		newData.set(trackId, { ...data, pianoNotes: notes });
		next[activeSceneRef.current] = { ...scene, trackData: newData };
		syncScene(next, activeSceneRef.current);
		return next;
	});
}, [syncScene]);
```

- [ ] **Step 3: Export both from the return object**

In the return statement (~line 782), add after `setPianoNotes`:

```typescript
setPianoNotesSilent,
pushSnapshot,
```

- [ ] **Step 4: Run type check**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: No new errors (existing errors may exist from electron modules)

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useBeatLabV2.ts
git commit -m "feat(beatlab): add setPianoNotesSilent and export pushSnapshot from useBeatLabV2"
```

---

### Task 2: Remove internal undo from usePianoRoll

**Files:**
- Modify: `src/hooks/usePianoRoll.ts`

- [ ] **Step 1: Remove undo state and methods**

Remove these lines/sections from `usePianoRoll`:
- The `undoStack` ref (line 28)
- The `redoStack` ref (line 29)
- The `undoCount` and `redoCount` state (lines 30-31)
- The `pushUndo` callback (lines 38-43)
- The `undo` callback (lines 46-52)
- The `redo` callback (lines 55-62)

- [ ] **Step 2: Remove all `pushUndo()` calls from action callbacks**

In each of these callbacks, delete the `pushUndo();` line:
- `addNote` (line 66)
- `deleteNotes` (line 85)
- `moveNotes` (line 102)
- `resizeNote` (line 139)
- `toggleGlide` (line 189)
- `paste` (line 248)
- `duplicateSelected` (line 265)
- `snapAllToScale` (line 282)

Remove `pushUndo` from each callback's dependency array.

- [ ] **Step 3: Remove undo-related exports from the return object**

Remove from the return object:
- `canUndo: undoCount > 0`
- `canRedo: redoCount > 0`
- `pushUndo`
- `undo`
- `redo`

- [ ] **Step 4: Run type check**

Run: `npx tsc --noEmit 2>&1 | grep "usePianoRoll\|PianoRoll" | head -20`
Expected: Errors in PianoRoll.tsx referencing removed properties (expected — will fix in Task 5)

- [ ] **Step 5: Commit**

```bash
git add src/hooks/usePianoRoll.ts
git commit -m "refactor(beatlab): remove internal undo stack from usePianoRoll"
```

---

### Task 3: Fix noteEdgeAt for scale-only mode

**Files:**
- Modify: `src/lib/beatlab/pianoRollRenderer.ts:399-421`
- Modify: `src/lib/beatlab/pianoRollRenderer.test.ts`

- [ ] **Step 1: Write failing test for scale-only noteEdgeAt**

Add to `src/lib/beatlab/pianoRollRenderer.test.ts`:

```typescript
import {
	buildScaleMidiList,
	pixelToScaleDegree,
	scaleDegreeToPixel,
	noteEdgeAt,
	PIANO_KEY_WIDTH,
} from "./pianoRollRenderer";
import type { PianoNote } from "../audio/trackConfig";

describe("noteEdgeAt", () => {
	const ticksPerPixel = 2;
	const pixelsPerSemitone = 14;
	const scrollX = 0;
	const scrollY = 0;
	const pxPerTick = 1 / ticksPerPixel;

	const makeNote = (pitch: number, start: number, duration: number): PianoNote => ({
		id: "test-note-1",
		pitch,
		start,
		duration,
		velocity: 100,
	});

	it("hits note body in full mode", () => {
		const note = makeNote(60, 0, 480);
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick + 20;
		const totalHeight = 128 * pixelsPerSemitone;
		const y = totalHeight - (60 + 1) * pixelsPerSemitone + 5;
		const hit = noteEdgeAt(x, y, [note], scrollX, scrollY, ticksPerPixel, pixelsPerSemitone);
		expect(hit).not.toBeNull();
		expect(hit!.edge).toBe("body");
	});

	it("hits note body in scale-only mode", () => {
		const scaleNotes = [0, 2, 3, 5, 7, 8, 10]; // C Natural Minor
		const note = makeNote(60, 0, 480); // C4 is in scale
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick + 20;
		const y = scaleDegreeToPixel(60, scrollY, pixelsPerSemitone, scaleNotes) + 5;
		const hit = noteEdgeAt(x, y, [note], scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scaleNotes, "scale-only");
		expect(hit).not.toBeNull();
		expect(hit!.note.id).toBe("test-note-1");
		expect(hit!.edge).toBe("body");
	});

	it("misses in scale-only when using chromatic Y position", () => {
		const scaleNotes = [0, 2, 3, 5, 7, 8, 10];
		const note = makeNote(60, 0, 480);
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick + 20;
		// Use chromatic Y (wrong for scale-only mode)
		const totalHeight = 128 * pixelsPerSemitone;
		const y = totalHeight - (60 + 1) * pixelsPerSemitone + 5;
		const hit = noteEdgeAt(x, y, [note], scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scaleNotes, "scale-only");
		// This should NOT hit because the note is rendered at a different Y in scale-only mode
		// (unless by coincidence the positions align)
		const correctY = scaleDegreeToPixel(60, scrollY, pixelsPerSemitone, scaleNotes) + 5;
		if (Math.abs(y - correctY) > pixelsPerSemitone) {
			expect(hit).toBeNull();
		}
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/beatlab/pianoRollRenderer.test.ts`
Expected: FAIL — `noteEdgeAt` doesn't accept 8 arguments

- [ ] **Step 3: Update noteEdgeAt signature and implementation**

Replace the `noteEdgeAt` function in `src/lib/beatlab/pianoRollRenderer.ts`:

```typescript
export function noteEdgeAt(
	px: number, py: number, notes: PianoNote[],
	scrollX: number, scrollY: number,
	ticksPerPixel: number, pixelsPerSemitone: number,
	scaleNotes?: number[] | null,
	scaleViewMode?: "full" | "scale-only",
): { note: PianoNote; edge: "left" | "right" | "body" } | null {
	const pxPerTick = 1 / ticksPerPixel;
	const isScaleOnly = scaleViewMode === "scale-only" && scaleNotes != null && scaleNotes.length > 0;
	const totalHeight = isScaleOnly
		? buildScaleMidiList(scaleNotes!).length * pixelsPerSemitone
		: TOTAL_SEMITONES * pixelsPerSemitone;

	for (let i = notes.length - 1; i >= 0; i--) {
		const note = notes[i];
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
		const w = note.duration * pxPerTick;
		const y = isScaleOnly
			? scaleDegreeToPixel(note.pitch, scrollY, pixelsPerSemitone, scaleNotes!)
			: totalHeight - (note.pitch + 1) * pixelsPerSemitone - scrollY;

		if (px >= x && px <= x + w && py >= y && py <= y + pixelsPerSemitone) {
			const edgeThreshold = Math.min(6, w * 0.25);
			if (px - x < edgeThreshold) return { note, edge: "left" };
			if (x + w - px < edgeThreshold) return { note, edge: "right" };
			return { note, edge: "body" };
		}
	}
	return null;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/beatlab/pianoRollRenderer.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/pianoRollRenderer.ts src/lib/beatlab/pianoRollRenderer.test.ts
git commit -m "fix(beatlab): noteEdgeAt now works in scale-only view mode"
```

---

### Task 4: Disable piano roll for rhythm tracks

**Files:**
- Modify: `src/components/beatlab/CenterView.tsx`

- [ ] **Step 1: Add useEffect import and auto-fallback logic**

Update imports and add auto-fallback:

```typescript
import { useCallback, useMemo, useEffect, type ReactNode } from "react";

interface Props {
	selectedTrackMode: "rhythm" | "melody" | null;
	centerView: "auto" | "steps" | "pianoroll";
	onSetCenterView: (view: "auto" | "steps" | "pianoroll") => void;
	stepSequencer: ReactNode;
	pianoRoll: ReactNode;
}

export function CenterView({
	selectedTrackMode,
	centerView,
	onSetCenterView,
	stepSequencer,
	pianoRoll,
}: Props) {
	const isMelodic = selectedTrackMode === "melody";

	// Auto-fallback: if viewing piano roll but track switched to rhythm, go back to auto
	useEffect(() => {
		if (centerView === "pianoroll" && !isMelodic) {
			onSetCenterView("auto");
		}
	}, [centerView, isMelodic, onSetCenterView]);

	const showPianoRoll = useMemo(() => {
		if (!isMelodic) return false;
		if (centerView === "steps") return false;
		if (centerView === "pianoroll") return true;
		return true; // auto mode shows piano roll for melody tracks
	}, [centerView, isMelodic]);
```

- [ ] **Step 2: Disable the Piano Roll button for rhythm tracks**

Update the Piano Roll button in the JSX:

```typescript
<button
	onClick={handlePianoRollClick}
	disabled={!isMelodic}
	className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
		showPianoRoll
			? "bg-accent text-white"
			: !isMelodic
				? "bg-panel text-text-muted/40 cursor-not-allowed"
				: "bg-panel text-text-muted hover:text-text-primary"
	}`}
	title={!isMelodic ? "Switch track to melody mode to use Piano Roll" : undefined}
>
	Piano Roll
</button>
```

- [ ] **Step 3: Run type check**

Run: `npx tsc --noEmit 2>&1 | grep "CenterView" | head -5`
Expected: No errors in CenterView

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/CenterView.tsx
git commit -m "fix(beatlab): disable piano roll button for rhythm tracks, auto-fallback on mode switch"
```

---

### Task 5: Wire unified undo, draw-drag, and conditional rAF in PianoRoll

**Files:**
- Modify: `src/components/beatlab/PianoRoll.tsx`
- Modify: `src/components/beatlab/VelocityLane.tsx`
- Modify: `src/screens/BeatLabScreen.tsx`

This is the largest task — it connects all the plumbing.

- [ ] **Step 1: Update PianoRoll Props**

In `src/components/beatlab/PianoRoll.tsx`, update the Props interface:

```typescript
interface Props {
	trackId: string;
	trackIndex: number;
	notes: PianoNote[];
	onNotesChange: (notes: PianoNote[]) => void;
	onNotesChangeSilent: (notes: PianoNote[]) => void;
	onPushSnapshot: () => void;
	onUndo: () => void;
	onRedo: () => void;
	stepCount: 16 | 32 | 64;
	currentStep: number;
	playing: boolean;
}
```

Update the destructuring:

```typescript
export function PianoRoll({
	trackId: _trackId, trackIndex, notes, onNotesChange, onNotesChangeSilent,
	onPushSnapshot, onUndo, onRedo, stepCount, currentStep, playing,
}: Props) {
```

- [ ] **Step 2: Add animating ref and interaction ref**

After existing state declarations, add:

```typescript
const animatingRef = useRef(false);
const interactingRef = useRef(false);
```

- [ ] **Step 3: Rewrite the render loop to be conditional**

Replace the useEffect render loop (the one with `requestAnimationFrame`):

```typescript
// ── Canvas render — single frame ─────────────────────
const renderOnce = useCallback(() => {
	const canvas = canvasRef.current;
	if (!canvas || canvasSize.w === 0 || canvasSize.h === 0) return;
	const ctx = canvas.getContext("2d");
	if (!ctx) return;

	const seq = getSequencer();
	const continuousTick = (playing && seq) ? seq.getCurrentTickContinuous() : -1;

	const state: RenderState = {
		notes,
		selectedIds: pr.selectedIds,
		trackIndex,
		scrollX,
		scrollY,
		ticksPerPixel,
		pixelsPerSemitone,
		scaleNotes: scale.scaleNotes,
		playheadTick: continuousTick >= 0 ? continuousTick : playheadTick,
		patternTicks: ptTicks,
		marquee,
		scaleViewMode: (scaleLock && scale.scale) ? scaleViewMode : "full",
		pressedKey,
	};

	render(ctx, canvasSize.w, canvasSize.h, state);
}, [
	notes, pr.selectedIds, trackIndex, scrollX, scrollY,
	ticksPerPixel, pixelsPerSemitone, scale.scaleNotes,
	playing, ptTicks, marquee, scaleLock, scaleViewMode, canvasSize,
	playheadTick, scale.scale, pressedKey,
]);

// ── Animation loop (only when playing or interacting) ─
useEffect(() => {
	animatingRef.current = playing || interactingRef.current;

	if (!animatingRef.current) {
		renderOnce();
		return;
	}

	let animId: number;
	function loop() {
		renderOnce();
		if (animatingRef.current) {
			animId = requestAnimationFrame(loop);
		}
	}
	loop();
	return () => cancelAnimationFrame(animId);
}, [playing, renderOnce]);
```

- [ ] **Step 4: Update handlePointerDown — push snapshot, wire draw-drag, set interacting**

Replace the draw-mode section in `handlePointerDown`:

```typescript
if (pr.editMode === "draw") {
	const existing = pr.noteAt(snapTick(tick, pr.snap), midi);
	if (existing) {
		onPushSnapshot();
		pr.deleteNotes(new Set([existing.id]));
	} else {
		onPushSnapshot();
		const snapped = snapTick(tick, pr.snap);
		const defaultDuration = pr.snap === "none" ? 120 : snapTick(120, pr.snap);
		const pitch = midi;
		const noteId = pr.addNote(pitch, snapped, defaultDuration);
		dragState.current = { type: "draw", startX: px, startY: py, noteId, origStart: snapped };
		triggerSoundWithDuration(trackIndex, getContext().currentTime, 0.7, 0, pitch, 0.2);
	}
} else {
	// Select mode
	const hit = noteEdgeAt(px, py, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone,
		(scaleLock && scale.scale) ? scale.scaleNotes : null,
		(scaleLock && scale.scale) ? scaleViewMode : "full");
	if (hit) {
		if (hit.edge === "body") {
			pr.toggleSelect(hit.note.id, e.shiftKey);
			onPushSnapshot();
			dragState.current = {
				type: "move",
				startX: px,
				startY: py,
				noteId: hit.note.id,
			};
		} else {
			pr.toggleSelect(hit.note.id, false);
			onPushSnapshot();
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
```

Also, at the top of `handlePointerDown` (after the canvas/rect setup, before any branching), add:

```typescript
interactingRef.current = true;
animatingRef.current = true;
```

- [ ] **Step 5: Add draw-drag handler in handlePointerMove**

After the pan handler and before the marquee handler, add:

```typescript
if (ds.type === "draw" && ds.noteId && ds.origStart !== undefined) {
	const currentTick = pixelToTick(px, scrollX, ticksPerPixel);
	const rawDuration = currentTick - ds.origStart;
	const minDur = pr.snap === "none" ? 60 : snapTick(120, pr.snap);
	const snappedDuration = pr.snap === "none"
		? Math.max(minDur, rawDuration)
		: Math.max(minDur, snapTick(rawDuration, pr.snap));
	onNotesChangeSilent(
		notes.map((n) => n.id === ds.noteId ? { ...n, duration: snappedDuration } : n)
	);
	return;
}
```

- [ ] **Step 6: Update move and resize handlers to use silent setter**

In `handlePointerMove`, replace the move handler's `pr.moveNotesContinuous` call:

```typescript
if (ds.type === "move" && pr.selectedIds.size > 0) {
	const deltaPx = px - ds.startX;
	const deltaPy = py - ds.startY;
	const deltaTick = Math.round(deltaPx * ticksPerPixel);
	const deltaPitch = -Math.round(deltaPy / pixelsPerSemitone);
	if (deltaTick !== 0 || deltaPitch !== 0) {
		const snappedDelta = pr.snap === "none" ? deltaTick : snapTick(deltaTick, pr.snap);
		onNotesChangeSilent(
			notes.map((n) =>
				pr.selectedIds.has(n.id)
					? {
						...n,
						pitch: Math.max(0, Math.min(127, n.pitch + deltaPitch)),
						start: Math.max(0, n.start + snappedDelta),
					}
					: n,
			)
		);
		ds.startX = px;
		ds.startY = py;
	}
	return;
}
```

Replace the resize handlers:

```typescript
if ((ds.type === "resize-right" || ds.type === "resize-left") && ds.noteId) {
	const deltaPx = px - ds.startX;
	const deltaTick = Math.round(deltaPx * ticksPerPixel);
	const minDur = pr.snap === "none" ? 1 : 60;
	if (ds.type === "resize-right") {
		const newDuration = Math.max(minDur, (ds.origDuration ?? 120) + deltaTick);
		onNotesChangeSilent(
			notes.map((n) => n.id === ds.noteId ? { ...n, duration: newDuration } : n)
		);
	} else {
		const newStart = Math.max(0, (ds.origStart ?? 0) + deltaTick);
		const newDuration = Math.max(minDur, (ds.origDuration ?? 120) - deltaTick);
		onNotesChangeSilent(
			notes.map((n) => n.id === ds.noteId ? { ...n, start: newStart, duration: newDuration } : n)
		);
	}
	return;
}
```

- [ ] **Step 7: Update handlePointerUp to reset interacting**

```typescript
const handlePointerUp = useCallback(() => {
	if (dragState.current.type === "key-preview") {
		setPressedKey(-1);
		lastKeyRef.current = -1;
	}
	dragState.current = { type: "none", startX: 0, startY: 0 };
	setMarquee(null);
	interactingRef.current = false;
	animatingRef.current = playing;
}, [playing]);
```

- [ ] **Step 8: Update the hover cursor noteEdgeAt call to pass scale state**

In the pointer-move cursor update section:

```typescript
if (pr.editMode === "select" && px > PIANO_KEY_WIDTH) {
	const hit = noteEdgeAt(px, py, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone,
		(scaleLock && scale.scale) ? scale.scaleNotes : null,
		(scaleLock && scale.scale) ? scaleViewMode : "full");
	if (hit?.edge === "left" || hit?.edge === "right") {
		canvas.style.cursor = "ew-resize";
	} else if (hit?.edge === "body") {
		canvas.style.cursor = "grab";
	} else {
		canvas.style.cursor = "crosshair";
	}
}
```

- [ ] **Step 9: Update keyboard shortcuts — delegate undo/redo**

In `handleKeyDown`, replace the undo/redo cases:

```typescript
case "z":
	if (ctrl && !e.shiftKey) onUndo();
	if (ctrl && e.shiftKey) onRedo();
	break;
case "y":
	if (ctrl) onRedo();
	break;
```

Also update actions that modify notes to push snapshot first:

```typescript
case "Delete":
case "Backspace":
	onPushSnapshot();
	pr.deleteSelected();
	break;
```

And for arrow keys:

```typescript
case "ArrowUp":
	onPushSnapshot();
	if (ctrl) pr.moveNotes(pr.selectedIds, 12, 0);
	else pr.moveNotes(pr.selectedIds, 1, 0);
	e.preventDefault();
	break;
case "ArrowDown":
	onPushSnapshot();
	if (ctrl) pr.moveNotes(pr.selectedIds, -12, 0);
	else pr.moveNotes(pr.selectedIds, -1, 0);
	e.preventDefault();
	break;
case "ArrowLeft":
	onPushSnapshot();
	pr.moveNotes(pr.selectedIds, 0, -(pr.snap === "none" ? 120 : snapTick(120, pr.snap)));
	e.preventDefault();
	break;
case "ArrowRight":
	onPushSnapshot();
	pr.moveNotes(pr.selectedIds, 0, pr.snap === "none" ? 120 : snapTick(120, pr.snap));
	e.preventDefault();
	break;
```

And for copy/paste/duplicate:

```typescript
case "v":
	if (ctrl) { onPushSnapshot(); pr.paste(playheadTick >= 0 ? playheadTick : 0); }
	break;
case "d":
	if (ctrl) { e.preventDefault(); onPushSnapshot(); pr.duplicateSelected(); }
	break;
```

- [ ] **Step 10: Remove `pr.pushUndo()` reference from handlePointerDown**

The select-mode section previously called `pr.pushUndo()` — this was replaced by `onPushSnapshot()` in Step 4. Verify no remaining `pr.pushUndo` calls exist.

- [ ] **Step 11: Remove `moveNotesContinuous` and `resizeNoteContinuous` from usePianoRoll usage**

Since we now do the continuous updates inline in PianoRoll.tsx (directly mapping notes), remove these imports/calls. The `usePianoRoll` hook can keep or remove them — they're harmless but unused. Ensure no calls remain in PianoRoll.tsx.

- [ ] **Step 12: Update VelocityLane to accept and use onPushUndo**

In `src/components/beatlab/VelocityLane.tsx`, update the Props interface:

```typescript
interface Props {
	notes: PianoNote[];
	trackIndex: number;
	scrollX: number;
	ticksPerPixel: number;
	patternTicks: number;
	onSetVelocity: (id: string, velocity: number) => void;
	onPushUndo: () => void;
}
```

Update destructuring:

```typescript
export function VelocityLane({ notes, trackIndex, scrollX, ticksPerPixel, patternTicks: _patternTicks, onSetVelocity, onPushUndo }: Props) {
```

Update `handlePointerDown` to call `onPushUndo` before the first velocity change:

```typescript
const handlePointerDown = useCallback((e: React.PointerEvent, noteId: string) => {
	onPushUndo();
	dragging.current = noteId;
	(e.target as HTMLElement).setPointerCapture(e.pointerId);
	updateVelocity(e, noteId);
}, [onPushUndo, updateVelocity]);
```

- [ ] **Step 13: Update BeatLabScreen to pass new props**

In `src/screens/BeatLabScreen.tsx`, update the PianoRoll usage:

```typescript
pianoRoll={
	<PianoRoll
		trackId={lab.selectedTrackId ?? ""}
		trackIndex={selectedTrackIndex}
		notes={selectedTrack ? lab.getTrackPattern(selectedTrack.config.id).pianoNotes : []}
		onNotesChange={(notes) => lab.selectedTrackId && lab.setPianoNotes(lab.selectedTrackId, notes)}
		onNotesChangeSilent={(notes) => lab.selectedTrackId && lab.setPianoNotesSilent(lab.selectedTrackId, notes)}
		onPushSnapshot={lab.pushSnapshot}
		onUndo={lab.undo}
		onRedo={lab.redo}
		stepCount={stepCount}
		currentStep={lab.currentStep}
		playing={lab.playing}
	/>
}
```

Update the VelocityLane usage inside PianoRoll.tsx — it already receives `onPushUndo` from step 12. In PianoRoll.tsx where VelocityLane is rendered:

```typescript
{pr.showVelocity && (
	<VelocityLane
		notes={notes}
		trackIndex={trackIndex}
		scrollX={scrollX}
		ticksPerPixel={ticksPerPixel}
		patternTicks={ptTicks}
		onSetVelocity={pr.setNoteVelocity}
		onPushUndo={onPushSnapshot}
	/>
)}
```

- [ ] **Step 14: Run type check**

Run: `npx tsc --noEmit 2>&1 | head -30`
Expected: Clean (no errors related to our changes)

- [ ] **Step 15: Run all tests**

Run: `npx vitest run --exclude 'src-electron/**'`
Expected: All pass

- [ ] **Step 16: Commit**

```bash
git add src/components/beatlab/PianoRoll.tsx src/components/beatlab/VelocityLane.tsx src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): wire unified undo, drag-to-extend, conditional rAF in piano roll"
```

---

### Task 6: Final Integration Test

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run --exclude 'src-electron/**'`
Expected: All tests pass

- [ ] **Step 2: Type check entire project**

Run: `npx tsc --noEmit 2>&1 | grep -c "error" || echo 0`
Expected: 0 (or only pre-existing electron-related errors)

- [ ] **Step 3: Final commit if any fixups needed**

If any types needed adjustment:
```bash
git add -A
git commit -m "fix(beatlab): type fixups for piano roll ux changes"
```

- [ ] **Step 4: Squash-ready summary**

All fixes implemented:
1. Unified undo (single stack in useBeatLabV2)
2. Scale-only hit testing (noteEdgeAt accepts scale context)
3. Drag-to-extend in draw mode
4. Conditional rAF (idle = no loop)
5. Piano roll disabled for rhythm tracks
6. Velocity changes undoable (pushSnapshot on pointer-down)
7. No undo flooding during drags (silent setter)
