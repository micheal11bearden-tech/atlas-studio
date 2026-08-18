# Fill Generator & Global Undo/Redo — Design Spec

**Date**: 2026-05-17
**Status**: Draft
**Features**: Pattern variations / fill generator, global transaction-based undo/redo

---

## 1. Global Undo/Redo — Transaction System

### 1.1 Problem

The current undo system in `useBeatLabV2` snapshots only `tracks`, `scenes`, and `activeSceneIndex`. It misses automation lanes, buses, BPM, swing, master volume, arrangement blocks, auto-advance, and chain mode. Each snapshot clones the entire state tree, which is memory-inefficient and lacks semantic labels.

### 1.2 Approach

Hybrid command/immer pattern. Use `immer`'s `produceWithPatches` to automatically capture forward and inverse patches from any state mutation, wrapped in named `Transaction` objects for semantic undo labels.

### 1.3 Unified State Shape

```ts
interface BeatLabState {
	tracks: TrackState[];
	scenes: Scene[];              // trackData converted to Record<string, TrackPatternData>
	activeSceneIndex: number;
	bpm: number;
	swing: number;
	masterVolume: number;
	autoAdvance: boolean;
	chainMode: boolean;
	automationLanes: AutomationLane[];
	buses: SendBusConfig[];
}
```

**Scene trackData migration**: Scenes currently use `Map<string, TrackPatternData>`. Since immer doesn't handle Maps natively without `enableMapSet()`, convert `Scene.trackData` to `Record<string, TrackPatternData>` throughout the codebase. This is a mechanical refactor — every `scene.trackData.get(id)` becomes `scene.trackData[id]`, every `new Map(...)` becomes `{ ...obj }`.

### 1.4 Transaction Type

```ts
interface Transaction {
	label: string;            // "Toggled step 5", "Added track", "Humanized Hi-Hat"
	patches: Patch[];         // immer forward patches
	inversePatches: Patch[];  // immer inverse patches
	timestamp: number;
}
```

### 1.5 TransactionManager

A class (instantiated once per `useBeatLabV2` hook) that manages the undo/redo stacks.

```ts
class TransactionManager {
	private undoStack: Transaction[] = [];
	private redoStack: Transaction[] = [];
	private state: BeatLabState;
	private onChange: (state: BeatLabState) => void;
	private maxDepth = 50;

	apply(label: string, mutationFn: (draft: BeatLabState) => void): void;
	undo(): void;
	redo(): void;

	get canUndo(): boolean;
	get canRedo(): boolean;
	get undoLabel(): string | null;
	get redoLabel(): string | null;

	resetHistory(newState: BeatLabState): void;
}
```

- `apply()`: Runs `produceWithPatches(state, mutationFn)`, stores the transaction, updates state, calls `onChange`.
- `undo()`: Pops from undo stack, applies `inversePatches` via `applyPatches`, pushes to redo stack.
- `redo()`: Pops from redo stack, applies `patches` via `applyPatches`, pushes to undo stack.
- `onChange`: A `setState` function (from `useState<BeatLabState>`) passed at construction. When a transaction commits, the manager calls `onChange(newState)` to trigger a React re-render.

### 1.6 Integration with useBeatLabV2

The hook consolidates all scattered `useState` calls for undoable state into a single `BeatLabState` ref managed by `TransactionManager`. Non-undoable state (playing, currentStep, selectedTrackId, showStarterPicker, clipStates) remains as independent `useState` calls.

Each mutation function wraps its logic in `txManager.apply()`:

```ts
const addTrack = useCallback((opts: CreateTrackOptions) => {
	const ts = createTrackState(opts);
	txManager.apply("Added track", draft => {
		draft.tracks.push({ config: ts.config, control: ts.control });
		for (const scene of draft.scenes) {
			scene.trackData[ts.config.id] = createTrackPatternData(scene.steps);
		}
	});
	setSelectedTrackId(ts.config.id);
	setShowStarterPicker(false);
}, []);
```

### 1.7 Side-Effect Sync

Audio engine and sequencer imperative calls are decoupled from state mutations. A `useEffect` watches the unified state and syncs:

- **Audio engine**: channel creation/removal, volume/pan/mute updates, synth patch changes, bus routing.
- **Sequencer**: scene data, muted/melody track sets, automation lanes, BPM, swing.

This means undo/redo automatically triggers the correct audio sync — no special handling needed.

### 1.8 Keyboard Shortcuts

Existing shortcuts remain: `Ctrl+Z` = undo, `Ctrl+Shift+Z` / `Ctrl+Y` = redo. The transport bar buttons gain tooltips showing the transaction label: "Undo: Added track".

### 1.9 New Dependency

- `immer` (npm package) — used for `produce`, `produceWithPatches`, `applyPatches`, `enableMapSet` (if needed during migration).

---

## 2. Pattern Variations / Fill Generator

### 2.1 Problem

There is no way to auto-generate drum fills, humanize patterns, or create variations of existing patterns. Users must manually program every hit.

### 2.2 Approach

Hybrid algorithmic engine + genre-aware template library. Three sub-systems: drum fills, humanize, and pattern variations. All operations are undoable via the transaction system.

### 2.3 Module: `src/lib/beatlab/fillGenerator.ts`

#### 2.3.1 Drum Fills

```ts
interface FillConfig {
	type: "snareRoll" | "tomCascade" | "buildup" | "breakdown" | "stutterKick";
	length: 1 | 2 | 4;        // beats to replace (last N beats of the pattern)
	intensity: number;          // 0-100
	target: "selected" | "all-drums";
}

// Single-track fills (snareRoll, buildup, breakdown, stutterKick)
function generateFill(
	pattern: TrackPatternData,
	config: FillConfig,
	stepCount: number,
): TrackPatternData;

// Multi-track fills (tomCascade — needs all drum track patterns to coordinate pitch descent)
function generateMultiTrackFill(
	patterns: Record<string, TrackPatternData>,
	config: FillConfig,
	stepCount: number,
): Record<string, TrackPatternData>;
```

Fill algorithms:

| Type | Behavior |
|------|----------|
| `snareRoll` | Linear velocity ramp from current density to 16th-note hits in the fill region |
| `tomCascade` | Descending pitch sequence across note grid; requires multi-track coordination |
| `buildup` | All targeted tracks converge to max density at final beat; velocity crescendo |
| `breakdown` | Inverse of buildup — strip hits progressively, leaving silence before a drop |
| `stutterKick` | Rapid kick retriggering via doubled velocity hits on adjacent steps |

The `length` parameter determines how many beats at the end of the pattern are replaced (1 beat = last 4 steps in a 16-step pattern).

The `intensity` parameter (0-100) scales:
- Density: how many of the available steps in the fill region get hits (100% = every step)
- Velocity curve: the peak velocity reached at the climax (100% = 127)

#### 2.3.2 Humanize

```ts
interface HumanizeConfig {
	timingJitter: number;    // 0-100 → ±0-30ms offset
	velocityJitter: number;  // 0-100 → ±0-20% velocity variation
	driftBias: number;       // -100 to +100 → rush vs. drag tendency
	seed?: number;           // reproducible randomness
}

function humanize(
	pattern: TrackPatternData,
	config: HumanizeConfig,
	mode: "rhythm" | "melody",
): TrackPatternData;
```

**Rhythm mode** (grid-based tracks):
- Velocity: each active step's velocity is offset by a Gaussian-distributed random value, clamped to 1-127.
- Timing: a new `timingOffsets: number[]` field on `TrackPatternData` stores per-step micro-timing shifts in milliseconds. The sequencer reads these when scheduling note triggers, adding the offset to the scheduled time.

**Melody mode** (piano roll tracks):
- `PianoNote.start` shifted by small random tick amounts (±0 to ±PPQ/16 at max jitter).
- `PianoNote.velocity` varied by Gaussian jitter.

**Drift bias**: a constant offset added to all timing values. Negative = rushing (ahead of grid), positive = dragging (behind grid). Simulates human groove feel.

**Seeded RNG**: uses a simple xorshift PRNG seeded by the config seed (or `Date.now()`). This allows "re-humanize with same feel" by reusing the seed.

#### 2.3.3 Pattern Variations

```ts
type VariationType =
	| "halftime"
	| "doubletime"
	| "ghostNotes"
	| "stripDown"
	| "invert"
	| "shift"
	| "accent";

interface VariationConfig {
	type: VariationType;
	density?: number;     // 0-100, for stripDown/ghostNotes
	shiftAmount?: number; // steps, for shift
}

function generateVariation(
	pattern: TrackPatternData,
	config: VariationConfig,
	stepCount: number,
): TrackPatternData;
```

| Type | Behavior |
|------|----------|
| `halftime` | Zero out every other active step (keep steps 0, 4, 8, 12 in a 16-step) |
| `doubletime` | Interpolate new hits between existing ones at reduced velocity |
| `ghostNotes` | Add low-velocity (20-50) hits on empty off-beat steps; density controls how many |
| `stripDown` | Randomly remove hits; density% controls survival rate |
| `invert` | Swap hits and rests — active steps become silent, silent steps get the track's average velocity |
| `shift` | Rotate the entire grid by N steps (circular shift) |
| `accent` | Boost downbeat velocities (+20%), reduce upbeat velocities (-15%) |

Variations produce a **new `TrackPatternData`** — never mutate in place. The caller decides whether to write it to the current scene or duplicate to a new scene.

### 2.4 Module: `src/lib/beatlab/fillTemplates.ts`

Genre-specific curated fill patterns:

```ts
interface FillTemplate {
	id: string;
	genre: string;            // "trap", "house", "breakbeat", "lofi", "drill", "dnb"
	name: string;             // "Trap Snare Roll", "House Buildup"
	trackRoles: string[];     // ["kick", "snare", "hihat"]
	grids: Record<string, number[]>; // role → velocity grid for the fill region
	lengthBeats: number;      // 1, 2, or 4
}
```

**Template matching**: fuzzy-match user's track names against `trackRoles`. Track name "Hi-Hat" matches role "hihat" via lowercasing + stripping non-alpha. Track name "808 Bass" matches role "kick" or "bass" depending on template.

**Initial template library** (ship with ~15-20 templates):
- Trap: snare roll, hi-hat stutter, 808 slide
- House: 4-on-the-floor buildup, open hat fill
- Lo-fi: stripped brush fill, ghost note shuffle
- Breakbeat: syncopated break, amen-style roll
- Drill: sliding 808, rapid snare
- DnB: double-time break, reese bass stutter

Templates are applied by overlaying the template grid onto the last N beats of the user's pattern. The template grid values are scaled by the user's intensity setting.

### 2.5 UI: Context Menu

Right-click on a **track row** (in the step grid area) shows:

```
Generate Fill ▸
  ├── Snare Roll
  ├── Tom Cascade
  ├── Buildup
  ├── Breakdown
  ├── Stutter Kick
  └── From Template... (opens template picker)
Humanize
Create Variation ▸
  ├── Halftime
  ├── Double-time
  ├── Ghost Notes
  ├── Strip Down
  ├── Invert
  ├── Shift...
  └── Accent
```

- "Humanize" applies with sensible defaults (timing: 30%, velocity: 25%, drift: 0). Undoable.
- "From Template..." opens a small popover listing matching templates for the project's detected genre.
- All actions call `txManager.apply()` with descriptive labels.

### 2.6 UI: Fill Panel Component

New component: `src/components/beatlab/FillPanel.tsx`

A collapsible panel that appears below the step grid when opened (via a toolbar button or context menu "Open Fill Panel").

**Layout** (three tabs):

**Fills tab**:
- Fill type dropdown (snareRoll, tomCascade, buildup, breakdown, stutterKick)
- Length selector (1, 2, 4 beats)
- Intensity slider (0-100)
- Target toggle (selected track / all drums)
- Genre template picker (auto-detected from starter, or manual override)
- "Preview" toggle button (applies fill temporarily while toggled on; clicking again or clicking "Apply" commits; does NOT use the undo stack for preview — holds the original pattern in memory and swaps back on toggle-off)
- "Apply" button

**Humanize tab**:
- Timing jitter slider (0-100)
- Velocity jitter slider (0-100)
- Drift bias slider (-100 to +100)
- Seed input (optional, for reproducibility)
- "Apply" button
- "Re-roll" button (new random seed, re-apply)

**Variations tab**:
- Variation type dropdown
- Density slider (shown for ghostNotes, stripDown)
- Shift amount input (shown for shift)
- "Apply to Current Scene" button
- "Apply to New Scene" button (duplicates scene first, then applies)

### 2.7 TrackPatternData Extension

Add an optional `timingOffsets` field:

```ts
interface TrackPatternData {
	grid: number[];
	noteGrid: number[];
	pianoNotes: PianoNote[];
	timingOffsets?: number[];  // per-step timing offset in ms (from humanize)
}
```

### 2.8 Sequencer Integration

The sequencer's `tick()` method reads `timingOffsets` when scheduling:

```ts
// In tick(), when scheduling a rhythm track hit:
const offset = trackData.timingOffsets?.[step] ?? 0;
const offsetSec = offset / 1000;
this._triggerFn?.(trackId, this._nextTime + offsetSec, vel / 127, note);
```

This is the only sequencer change needed for humanize support.

---

## 3. File Structure

### New files

```
src/lib/beatlab/
  transactionManager.ts     # TransactionManager class
  fillGenerator.ts          # generateFill, humanize, generateVariation
  fillTemplates.ts          # FillTemplate[], matchTemplates()
  fillGenerator.test.ts     # unit tests for all generation functions
  transactionManager.test.ts # unit tests for undo/redo

src/components/beatlab/
  FillPanel.tsx             # dedicated fill/humanize/variation panel
  FillContextMenu.tsx       # right-click context menu for fill actions
```

### Modified files

```
src/hooks/useBeatLabV2.ts         # major refactor: unified state, TransactionManager
src/lib/audio/sequencerV2.ts      # read timingOffsets in tick()
src/lib/audio/trackConfig.ts      # add timingOffsets to TrackPatternData
src/lib/beatlab/scenes.ts         # Scene.trackData: Map → Record
src/screens/BeatLabScreen.tsx      # wire FillPanel, context menu, undo tooltips
src/components/beatlab/TrackStrip.tsx  # context menu trigger
package.json                       # add immer dependency
```

---

## 4. Implementation Order

1. **Add immer dependency** + `Scene.trackData` Map→Record migration
2. **TransactionManager** class + unit tests
3. **Refactor useBeatLabV2** to unified state + TransactionManager
4. **Undo/redo UI** — tooltips, verify existing shortcuts work
5. **fillGenerator.ts** — algorithmic engine (fills, humanize, variations) + unit tests
6. **fillTemplates.ts** — genre template library
7. **TrackPatternData.timingOffsets** + sequencer integration
8. **FillContextMenu** component
9. **FillPanel** component
10. **Integration testing** — end-to-end: generate fill → undo → redo

---

## 5. Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Scene Map→Record migration touches many files | Mechanical find-and-replace; run full test suite after |
| immer patch size could grow large for bulk edits | Max 50 transactions; patches are diffs not snapshots, so inherently smaller |
| Humanize timing offsets could cause audible glitches if too large | Clamp to ±30ms max; the sequencer's lookahead (100ms) accommodates this |
| Template matching by track name is fragile | Fallback: if no template matches, offer all templates; user picks manually |
| Tom cascade fill needs multi-track coordination | Pass all targeted track patterns to the fill function, not just one |
