# Bottom Dock Maximize-In-Place

## Problem

The bottom dock panel (Samples, FX Chain, Synth, Instrument, Arrange) defaults to 200px tall with a 400px max. When browsing samples, users can only see 3-4 rows at a time. The sample table columns (CAT, DUR, BPM, KEY, SIZE) waste horizontal space on sparse data while vertical space is starved.

## Solution

Add a **maximize-in-place** feature to the bottom dock. Any tab can expand to take over the center view area (step sequencer / piano roll), giving the dock ~75-80% of the vertical layout space. The track strip and pad grid remain visible on the sides. Additionally, compress the sample browser rows so even the non-maximized view shows more content.

## Behavior

### Maximize triggers

- **Maximize icon** (⤢) in the dock tab bar, next to the existing Collapse button
- **Double-click** on the active tab label

### Maximize state

- When maximized, the vertical `ResizableSplit` (center vs bottom dock) overrides its size so the dock fills ~80% of the available height
- The center view shrinks to just its toolbar; step sequencer / piano roll content is hidden
- Maximize state is session-only (not persisted to localStorage)
- Clicking the maximize icon again or pressing **Escape** restores the previous size
- Switching tabs while maximized keeps the maximized state
- The Collapse button is hidden while maximized (they are mutually exclusive)

### Restore behavior

- Restoring returns the dock to whatever size it was before maximizing (the `ResizableSplit` remembered size)
- If the user drags the split divider while maximized, that exits maximized mode and uses the drag position

## Sample browser row compression (always applied)

Independent of the maximize feature, the sample browser rows get compressed:

- Row padding reduced from `py-1` to `py-0.5`
- Hide BPM, Key, and Size columns by default — only show Name, Category, and Duration
- The hidden metadata appears in a tooltip or detail row on hover
- This change roughly doubles visible row count in the default 200px dock

## Files to modify

| File | Change |
|------|--------|
| `src/components/beatlab/BottomDock.tsx` | Add `maximized` state, maximize button, double-click handler on tabs, Escape keydown listener |
| `src/screens/BeatLabScreen.tsx` | Lift maximized state or pass callback so `ResizableSplit` can respond to maximize |
| `src/components/beatlab/SampleBrowser.tsx` | Compress row layout, hide secondary columns, add hover tooltip for hidden metadata |
| `src/components/beatlab/ResizableSplit.tsx` | Add `overrideSize` prop that temporarily overrides the drag-based size |

## Interaction details

### State flow

```
BottomDock.maximized (boolean)
  → passed up to BeatLabScreen via onMaximize callback
  → BeatLabScreen passes overrideSize to the vertical ResizableSplit
  → ResizableSplit renders at overrideSize instead of its internal drag size
  → When overrideSize is removed, ResizableSplit reverts to its last drag size
```

### Keyboard

- **Escape**: exits maximized mode (only when maximized)

### Edge cases

- If dock is collapsed and user clicks maximize → uncollapse and maximize in one action
- If user double-clicks a non-active tab → switch to that tab AND maximize
- Resize handle drag while maximized → exit maximized, use new drag position

## Non-goals

- Detachable / floating panels
- Per-tab maximize memory (all tabs share one maximized state)
- Animation / transition (snap is fine; animation can be added later)
- Persisting maximize state across sessions
