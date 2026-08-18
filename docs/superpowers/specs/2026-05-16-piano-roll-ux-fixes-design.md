# Piano Roll UX Fixes

**Date:** 2026-05-16
**Branch:** `fix/piano-roll-ux`
**Scope:** 7 bugs/UX issues found via code audit of the piano roll

## Problem Statement

The piano roll has several interaction bugs that make it frustrating to compose with:
- Double undo stacks that desync
- Hit testing broken in scale-only view mode
- No drag-to-extend when drawing notes
- Undo stack flooded during continuous drags
- Velocity changes not undoable
- Animation loop drains battery when idle
- Piano roll accessible on rhythm tracks (confusing empty state)

## Fixes

### Fix 1: Unified Undo System

**Root cause:** `usePianoRoll` maintains its own `undoStack`/`redoStack` (local PianoNote arrays), while `useBeatLabV2.setPianoNotes` also calls `pushSnapshot()` (global scene state). Two stacks diverge after any undo operation. Additionally, continuous drags call `setPianoNotes` on every pointer-move frame, flooding the global undo stack.

**Solution:**
- Remove `undoStack`, `redoStack`, `pushUndo`, `undo`, `redo` from `usePianoRoll`
- Add `setPianoNotesSilent(trackId, notes)` to `useBeatLabV2` — updates notes without pushing a snapshot
- Expose `pushSnapshot()` from `useBeatLabV2` so the piano roll can push once before a drag begins
- Piano roll calls `pushSnapshot` on pointer-down, then `setPianoNotesSilent` during drag frames
- Keyboard undo/redo in piano roll delegates to `lab.undo` / `lab.redo`
- VelocityLane: push snapshot on pointer-down, call `setPianoNotesSilent` during drag

**Files:**
- `src/hooks/usePianoRoll.ts` — remove undo internals, remove pushUndo from addNote/deleteNotes/moveNotes/resizeNote/toggleGlide/paste/duplicate/snapAllToScale
- `src/hooks/useBeatLabV2.ts` — add `setPianoNotesSilent`, export `pushSnapshot`
- `src/components/beatlab/PianoRoll.tsx` — wire `lab.pushSnapshot` on drag start, use silent setter during drags, pass `lab.undo`/`lab.redo` for keyboard shortcuts
- `src/components/beatlab/VelocityLane.tsx` — accept `onPushUndo` prop, call on pointer-down

### Fix 2: Scale-Only Hit Testing

**Root cause:** `noteEdgeAt` in `pianoRollRenderer.ts` calculates note Y position using `TOTAL_SEMITONES * pixelsPerSemitone - (pitch + 1) * pixelsPerSemitone`, which is the full-chromatic layout. In scale-only mode, notes are rendered via `scaleDegreeToPixel()` which maps only in-scale MIDI notes to consecutive rows. Click targets don't match rendered positions.

**Solution:**
- Add optional `scaleNotes?: number[]` and `scaleViewMode?: "full" | "scale-only"` params to `noteEdgeAt`
- When in scale-only mode, use `scaleDegreeToPixel` for the Y calculation instead of the linear formula

**Files:**
- `src/lib/beatlab/pianoRollRenderer.ts` — update `noteEdgeAt` signature and body
- `src/components/beatlab/PianoRoll.tsx` — pass scale state to all `noteEdgeAt` call sites

### Fix 3: Drag-to-Extend in Draw Mode

**Root cause:** When a note is created in draw mode, `dragState` is set to `{ type: "draw" }` but `handlePointerMove` has no handler for `ds.type === "draw"`. The note gets a fixed default duration with no way to adjust during creation.

**Solution:**
- Store the created note's ID in `dragState` when `type === "draw"` (add `noteId` field)
- In `handlePointerMove`, when `ds.type === "draw"`:
  - Calculate the tick at current mouse X
  - Compute new duration = `currentTick - noteStartTick`
  - Snap duration to grid
  - Call `setPianoNotesSilent` to resize the note in real-time
- On pointer-up, if duration < minimum threshold, keep the default duration (click = fixed note, drag = variable)

**Files:**
- `src/components/beatlab/PianoRoll.tsx` — add draw-drag handling in pointerMove, store noteId and origStart in dragState

### Fix 4: Conditional Animation Loop

**Root cause:** The `useEffect` render loop at line 85 always starts a `requestAnimationFrame` chain regardless of whether anything is animating. On idle (not playing, no interaction), this wastes CPU/battery rendering identical frames at 60fps.

**Solution:**
- Add an `animatingRef` that tracks whether we need continuous rendering (true when `playing` or during an active drag)
- When `animatingRef` is false, render once (triggered by useEffect deps) then stop — no rAF loop
- When `animatingRef` is true (playback or drag), run the rAF loop
- Set `animatingRef = true` on pointer-down (for drag interactions), reset on pointer-up

**Files:**
- `src/components/beatlab/PianoRoll.tsx` — add animatingRef, gate rAF loop, trigger single render on dep change

### Fix 5: Disable Piano Roll for Rhythm Tracks

**Root cause:** `CenterView` allows forcing piano roll view regardless of track mode. Rhythm tracks have no `pianoNotes` data, so the piano roll shows an empty grid with no indication of why.

**Solution:**
- Disable the "Piano Roll" button when `selectedTrackMode === "rhythm"` (greyed out, tooltip explains)
- If `centerView === "pianoroll"` and selected track switches to rhythm mode, auto-fallback to `"auto"` which will show step sequencer

**Files:**
- `src/components/beatlab/CenterView.tsx` — add disabled state on button, add useEffect for auto-fallback

## Out of Scope

- Undo system refactor to command pattern (future)
- Multi-track ghost notes overlay
- Quantize/humanize tools
- Automation lanes

## Testing

- Existing `pianoRollRenderer.test.ts` — update for new `noteEdgeAt` signature
- Manual test: draw notes, drag to extend, undo/redo across both keyboard shortcuts and header buttons
- Manual test: switch to scale-only mode, select/move/resize notes
- Manual test: verify rAF stops when idle (check CPU usage in DevTools)
- Manual test: velocity drag should be undoable in one step
