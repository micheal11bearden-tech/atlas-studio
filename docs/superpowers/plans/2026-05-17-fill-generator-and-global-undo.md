# Fill Generator & Global Undo/Redo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the snapshot-based undo system with an immer-powered transaction manager covering all app state, then build a pattern fill generator with algorithmic transforms, genre templates, and UI (context menu + panel).

**Architecture:** A `TransactionManager` class wraps `immer`'s `produceWithPatches` to capture forward/inverse patches per named transaction. The `useBeatLabV2` hook consolidates all undoable state into a single `BeatLabState` object managed by this class. The fill generator is a pure-function library (`fillGenerator.ts`) that operates on `TrackPatternData`, producing new patterns for fills, humanize, and variations. A `fillTemplates.ts` module provides genre-aware curated patterns. UI surfaces via a right-click `FillContextMenu` and a tabbed `FillPanel`.

**Tech Stack:** TypeScript, React, immer, Vitest, Web Audio API

**Spec:** `docs/superpowers/specs/2026-05-17-fill-generator-and-global-undo-design.md`

---

## File Structure

### New files

| File | Responsibility |
|------|---------------|
| `src/lib/beatlab/transactionManager.ts` | `TransactionManager` class — undo/redo stacks, `apply`/`undo`/`redo` via immer patches |
| `src/lib/beatlab/transactionManager.test.ts` | Unit tests for TransactionManager |
| `src/lib/beatlab/fillGenerator.ts` | `generateFill`, `generateMultiTrackFill`, `humanize`, `generateVariation` — pure functions |
| `src/lib/beatlab/fillGenerator.test.ts` | Unit tests for all fill/humanize/variation algorithms |
| `src/lib/beatlab/fillTemplates.ts` | `FillTemplate` type, curated genre templates, `matchTemplates()` matcher |
| `src/lib/beatlab/fillTemplates.test.ts` | Unit tests for template matching |
| `src/components/beatlab/FillContextMenu.tsx` | Right-click context menu for fill/humanize/variation actions |
| `src/components/beatlab/FillPanel.tsx` | Tabbed panel (Fills / Humanize / Variations) with sliders and buttons |

### Modified files

| File | Changes |
|------|---------|
| `package.json` | Add `immer` dependency |
| `src/lib/beatlab/scenes.ts` | `Scene.trackData`: `Map<string, TrackPatternData>` → `Record<string, TrackPatternData>`; `Scene.trackMutes`: `Map<string, boolean>` → `Record<string, boolean>` |
| `src/lib/beatlab/scenes.test.ts` | Update all Map assertions to Record assertions |
| `src/lib/audio/trackConfig.ts` | Add `timingOffsets?: number[]` to `TrackPatternData` |
| `src/lib/audio/sequencerV2.ts` | Read `timingOffsets` in `tick()`; update `getTrackEntries()` for Record iteration |
| `src/lib/audio/sequencerV2.test.ts` | Update scene construction to use Records |
| `src/lib/beatlab/projectSerializer.ts` | Remove Map↔Object conversion (now direct Record usage) |
| `src/lib/beatlab/starters.ts` | `makePattern` returns `Record` instead of `Map` |
| `src/hooks/useBeatLabV2.ts` | Major refactor: unified `BeatLabState`, `TransactionManager`, side-effect sync via `useEffect` |
| `src/components/beatlab/ClipLauncher.tsx` | `scene.trackData.get(id)` → `scene.trackData[id]` |
| `src/screens/BeatLabScreen.tsx` | Wire `FillPanel`, `FillContextMenu`, undo tooltips |
| `src/components/beatlab/TrackStrip.tsx` | Add `onContextMenu` prop for right-click |

---

## Task 1: Install immer

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install immer**

```bash
npm install immer
```

- [ ] **Step 2: Verify install**

```bash
npx vitest run --reporter=verbose 2>&1 | tail -5
```

Expected: all existing tests still pass, `immer` in node_modules.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add immer dependency for transaction-based undo"
```

---

## Task 2: Migrate Scene.trackData from Map to Record

This is a mechanical refactor touching 8 files. Every `Map<string, TrackPatternData>` becomes `Record<string, TrackPatternData>`, every `.get(id)` becomes `[id]`, every `.set(id, val)` becomes `[id] = val`, every `new Map(x)` becomes `{ ...x }`, every `.has(id)` becomes `id in obj` or `obj[id] !== undefined`, every `.delete(id)` uses the `delete` operator, every `for (const [k, v] of map)` becomes `Object.entries(obj)`.

**Files:**
- Modify: `src/lib/beatlab/scenes.ts`
- Modify: `src/lib/beatlab/scenes.test.ts`
- Modify: `src/lib/beatlab/projectSerializer.ts`
- Modify: `src/lib/beatlab/starters.ts`
- Modify: `src/lib/audio/sequencerV2.ts`
- Modify: `src/lib/audio/sequencerV2.test.ts`
- Modify: `src/hooks/useBeatLabV2.ts`
- Modify: `src/components/beatlab/ClipLauncher.tsx`

- [ ] **Step 1: Update `src/lib/beatlab/scenes.ts`**

Replace the Scene interface and all functions:

```ts
export interface Scene {
	id: string;
	name: string;
	steps: 16 | 32 | 64;
	trackData: Record<string, TrackPatternData>;
	trackMutes: Record<string, boolean>;
	color: string;
}
```

`createScene`:
```ts
export function createScene(name: string, steps: 16 | 32 | 64 = 16): Scene {
	const idx = sceneCounter++;
	return {
		id: `scn-${Date.now()}-${idx}`,
		name,
		steps,
		trackData: {},
		trackMutes: {},
		color: SCENE_COLORS[idx % SCENE_COLORS.length],
	};
}
```

`addTrackToScene`:
```ts
export function addTrackToScene(scene: Scene, trackId: string): Scene {
	return {
		...scene,
		trackData: { ...scene.trackData, [trackId]: createTrackPatternData(scene.steps) },
	};
}
```

`removeTrackFromScene`:
```ts
export function removeTrackFromScene(scene: Scene, trackId: string): Scene {
	const { [trackId]: _d, ...restData } = scene.trackData;
	const { [trackId]: _m, ...restMutes } = scene.trackMutes;
	return { ...scene, trackData: restData, trackMutes: restMutes };
}
```

`duplicateScene`:
```ts
export function duplicateScene(scene: Scene, newName?: string): Scene {
	const trackData: Record<string, TrackPatternData> = {};
	for (const [id, data] of Object.entries(scene.trackData)) {
		trackData[id] = {
			grid: [...data.grid],
			noteGrid: [...data.noteGrid],
			pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
		};
	}
	return {
		id: `scn-${Date.now()}-${sceneCounter++}`,
		name: newName ?? `${scene.name} (copy)`,
		steps: scene.steps,
		trackData,
		trackMutes: { ...scene.trackMutes },
		color: scene.color,
	};
}
```

`getTrackData`:
```ts
export function getTrackData(scene: Scene, trackId: string): TrackPatternData {
	return scene.trackData[trackId] ?? createTrackPatternData(scene.steps);
}
```

- [ ] **Step 2: Update `src/lib/beatlab/scenes.test.ts`**

Replace Map assertions with Record assertions:

```ts
import { describe, it, expect } from "vitest";
import {
	createScene,
	addTrackToScene,
	removeTrackFromScene,
	duplicateScene,
	getTrackData,
} from "./scenes";

describe("scenes", () => {
	it("createScene produces empty scene with given name and steps", () => {
		const scene = createScene("Verse", 16);
		expect(scene.id).toMatch(/^scn-/);
		expect(scene.name).toBe("Verse");
		expect(scene.steps).toBe(16);
		expect(Object.keys(scene.trackData)).toHaveLength(0);
		expect(Object.keys(scene.trackMutes)).toHaveLength(0);
	});

	it("addTrackToScene inserts empty pattern data", () => {
		const scene = createScene("A", 16);
		const updated = addTrackToScene(scene, "trk-1");
		expect(updated.trackData["trk-1"]).toBeDefined();
		const data = updated.trackData["trk-1"]!;
		expect(data.grid).toHaveLength(16);
		expect(data.noteGrid).toHaveLength(16);
		expect(data.pianoNotes).toHaveLength(0);
	});

	it("removeTrackFromScene removes track data and mute", () => {
		let scene = createScene("A", 16);
		scene = addTrackToScene(scene, "trk-1");
		scene = { ...scene, trackMutes: { ...scene.trackMutes, "trk-1": true } };
		const updated = removeTrackFromScene(scene, "trk-1");
		expect(updated.trackData["trk-1"]).toBeUndefined();
		expect(updated.trackMutes["trk-1"]).toBeUndefined();
	});

	it("duplicateScene deep-copies all data with new ID", () => {
		let scene = createScene("Original", 16);
		scene = addTrackToScene(scene, "trk-1");
		scene.trackData["trk-1"]!.grid[0] = 100;

		const copy = duplicateScene(scene, "Copy");
		expect(copy.id).not.toBe(scene.id);
		expect(copy.name).toBe("Copy");
		expect(copy.trackData["trk-1"]!.grid[0]).toBe(100);

		copy.trackData["trk-1"]!.grid[0] = 50;
		expect(scene.trackData["trk-1"]!.grid[0]).toBe(100);
	});

	it("getTrackData returns empty data for unknown track", () => {
		const scene = createScene("A", 32);
		const data = getTrackData(scene, "nonexistent");
		expect(data.grid).toHaveLength(32);
		expect(data.grid.every((v) => v === 0)).toBe(true);
	});
});
```

- [ ] **Step 3: Run scene tests**

```bash
npx vitest run src/lib/beatlab/scenes.test.ts --reporter=verbose
```

Expected: all 5 tests pass.

- [ ] **Step 4: Update `src/lib/beatlab/starters.ts`**

Change `makePattern` to return `Record`:

```ts
function makePattern(
	tracks: TrackConfig[],
	grids: number[][]
): Record<string, TrackPatternData> {
	const record: Record<string, TrackPatternData> = {};
	tracks.forEach((track, i) => {
		record[track.id] = {
			grid: grids[i] ?? new Array(16).fill(0),
			noteGrid: new Array(16).fill(60),
			pianoNotes: [],
		};
	});
	return record;
}
```

Update `loadStarter` — change `new Map(...)` to spread:

Where `scene.trackData` is set from starter pattern, use direct Record assignment:
```ts
const scene = createScene(starter.name);
// starter.pattern is now Record<string, TrackPatternData>
const sceneWithData: Scene = {
	...scene,
	trackData: { ...starter.pattern },
};
```

Update the `BeatStarter` interface:
```ts
export interface BeatStarter {
	id: string;
	name: string;
	genre: string;
	bpm: number;
	swing: number;
	description: string;
	tracks: TrackConfig[];
	pattern: Record<string, TrackPatternData>;
}
```

- [ ] **Step 5: Update `src/lib/beatlab/projectSerializer.ts`**

The `serializeScene` function no longer needs Map→Object conversion — `trackData` and `trackMutes` are already Records. Simplify:

```ts
function serializeScene(scene: Scene): SerializedScene {
	const trackData: Record<string, { grid: number[]; noteGrid: number[]; pianoNotes: PianoNote[] }> = {};
	for (const [id, data] of Object.entries(scene.trackData)) {
		trackData[id] = {
			grid: [...data.grid],
			noteGrid: [...data.noteGrid],
			pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
		};
	}

	return {
		id: scene.id,
		name: scene.name,
		steps: scene.steps,
		trackData,
		trackMutes: { ...scene.trackMutes },
		color: scene.color,
	};
}
```

The `deserializeScenes` function no longer creates Maps:

```ts
export function deserializeScenes(serialized: SerializedScene[]): Scene[] {
	return serialized.map((ss) => {
		const trackData: Record<string, TrackPatternData> = {};
		for (const [id, data] of Object.entries(ss.trackData)) {
			trackData[id] = {
				grid: [...data.grid],
				noteGrid: [...data.noteGrid],
				pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
			};
		}

		return {
			id: ss.id,
			name: ss.name,
			steps: ss.steps,
			trackData,
			trackMutes: { ...ss.trackMutes },
			color: ss.color,
		};
	});
}
```

- [ ] **Step 6: Update `src/lib/audio/sequencerV2.ts`**

Change `getTrackEntries` to iterate over Records:

```ts
private getTrackEntries(): [string, import("./trackConfig").TrackPatternData][] {
	if (this._clipMode) {
		const entries: [string, import("./trackConfig").TrackPatternData][] = [];
		for (const [trackId, scene] of this._clipMap) {
			const data = scene.trackData[trackId];
			if (data) entries.push([trackId, data]);
		}
		return entries;
	}
	return this._scene ? Object.entries(this._scene.trackData) : [];
}
```

Note: `_clipMap` stays as `Map<string, Scene>` — only `Scene.trackData` itself changes.

- [ ] **Step 7: Update remaining files with trackData Map access**

`src/hooks/useBeatLabV2.ts` — replace every `scene.trackData.get(id)` with `scene.trackData[id]`, every `new Map(scene.trackData)` with `{ ...scene.trackData }`, every `.set(id, val)` with `[id] = val` inside spread. Key patterns:

In `cloneScene`:
```ts
function cloneScene(scene: Scene): Scene {
	const newData: Record<string, TrackPatternData> = {};
	for (const [id, data] of Object.entries(scene.trackData)) {
		newData[id] = {
			grid: [...data.grid],
			noteGrid: [...data.noteGrid],
			pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
		};
	}
	return {
		...scene,
		trackData: newData,
		trackMutes: { ...scene.trackMutes },
	};
}
```

Pattern for every setter (e.g., `toggleStep`, `setVelocity`, `setNote`, `setPianoNotes`, `setTrackPattern`, `clearTrack`):
```ts
// Before: const newData = new Map(scene.trackData); newData.set(trackId, {...});
// After:
const newData = { ...scene.trackData, [trackId]: { ...data, grid: newGrid } };
next[activeSceneRef.current] = { ...scene, trackData: newData };
```

`src/components/beatlab/ClipLauncher.tsx`:
```ts
// Before: const data = scene.trackData.get(trackId);
// After:
const data = scene.trackData[trackId];
```

- [ ] **Step 8: Update sequencer test file**

In `src/lib/audio/sequencerV2.test.ts`, replace any scene construction that uses `new Map()` with plain Record objects.

- [ ] **Step 9: Run full test suite**

```bash
npx vitest run --reporter=verbose
```

Expected: all tests pass. Zero Map references remain in Scene-related code.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "refactor: migrate Scene.trackData from Map to Record for immer compatibility"
```

---

## Task 3: Build TransactionManager

**Files:**
- Create: `src/lib/beatlab/transactionManager.ts`
- Create: `src/lib/beatlab/transactionManager.test.ts`

- [ ] **Step 1: Write failing tests for TransactionManager**

```ts
// src/lib/beatlab/transactionManager.test.ts
import { describe, it, expect, vi } from "vitest";
import { TransactionManager, type BeatLabState } from "./transactionManager";

function makeState(overrides?: Partial<BeatLabState>): BeatLabState {
	return {
		tracks: [],
		scenes: [],
		activeSceneIndex: 0,
		bpm: 120,
		swing: 50,
		masterVolume: 0.8,
		autoAdvance: false,
		chainMode: false,
		automationLanes: [],
		buses: [],
		...overrides,
	};
}

describe("TransactionManager", () => {
	it("apply mutates state and notifies onChange", () => {
		const onChange = vi.fn();
		const tm = new TransactionManager(makeState(), onChange);

		tm.apply("Set BPM", (draft) => {
			draft.bpm = 140;
		});

		expect(tm.state.bpm).toBe(140);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ bpm: 140 }));
	});

	it("undo reverts the last transaction", () => {
		const onChange = vi.fn();
		const tm = new TransactionManager(makeState({ bpm: 120 }), onChange);

		tm.apply("Set BPM", (draft) => {
			draft.bpm = 140;
		});
		expect(tm.state.bpm).toBe(140);

		tm.undo();
		expect(tm.state.bpm).toBe(120);
		expect(onChange).toHaveBeenCalledTimes(2);
	});

	it("redo reapplies after undo", () => {
		const onChange = vi.fn();
		const tm = new TransactionManager(makeState({ bpm: 120 }), onChange);

		tm.apply("Set BPM", (draft) => {
			draft.bpm = 140;
		});
		tm.undo();
		tm.redo();

		expect(tm.state.bpm).toBe(140);
	});

	it("apply clears redo stack", () => {
		const onChange = vi.fn();
		const tm = new TransactionManager(makeState(), onChange);

		tm.apply("A", (draft) => { draft.bpm = 130; });
		tm.undo();
		expect(tm.canRedo).toBe(true);

		tm.apply("B", (draft) => { draft.bpm = 150; });
		expect(tm.canRedo).toBe(false);
	});

	it("canUndo and canRedo reflect stack state", () => {
		const tm = new TransactionManager(makeState(), vi.fn());
		expect(tm.canUndo).toBe(false);
		expect(tm.canRedo).toBe(false);

		tm.apply("X", (draft) => { draft.bpm = 100; });
		expect(tm.canUndo).toBe(true);
		expect(tm.canRedo).toBe(false);

		tm.undo();
		expect(tm.canUndo).toBe(false);
		expect(tm.canRedo).toBe(true);
	});

	it("undoLabel and redoLabel return transaction labels", () => {
		const tm = new TransactionManager(makeState(), vi.fn());
		expect(tm.undoLabel).toBeNull();

		tm.apply("Added track", (draft) => { draft.bpm = 100; });
		expect(tm.undoLabel).toBe("Added track");
		expect(tm.redoLabel).toBeNull();

		tm.undo();
		expect(tm.undoLabel).toBeNull();
		expect(tm.redoLabel).toBe("Added track");
	});

	it("respects maxDepth — oldest transactions are dropped", () => {
		const tm = new TransactionManager(makeState(), vi.fn(), 3);

		tm.apply("A", (draft) => { draft.bpm = 1; });
		tm.apply("B", (draft) => { draft.bpm = 2; });
		tm.apply("C", (draft) => { draft.bpm = 3; });
		tm.apply("D", (draft) => { draft.bpm = 4; });

		// Only 3 undos available (B, C, D), A was dropped
		tm.undo(); // D→C
		tm.undo(); // C→B
		tm.undo(); // B→A — wait, A was the state before B
		expect(tm.canUndo).toBe(false);
		expect(tm.state.bpm).toBe(1);
	});

	it("resetHistory clears stacks and sets new state", () => {
		const tm = new TransactionManager(makeState(), vi.fn());
		tm.apply("X", (draft) => { draft.bpm = 200; });
		expect(tm.canUndo).toBe(true);

		tm.resetHistory(makeState({ bpm: 90 }));
		expect(tm.state.bpm).toBe(90);
		expect(tm.canUndo).toBe(false);
		expect(tm.canRedo).toBe(false);
	});

	it("handles complex mutations with arrays and nested objects", () => {
		const tm = new TransactionManager(makeState(), vi.fn());

		tm.apply("Add scene", (draft) => {
			draft.scenes.push({
				id: "scn-1",
				name: "Scene 1",
				steps: 16,
				trackData: { "trk-1": { grid: new Array(16).fill(100), noteGrid: new Array(16).fill(60), pianoNotes: [] } },
				trackMutes: {},
				color: "#fff",
			});
		});

		expect(tm.state.scenes).toHaveLength(1);
		expect(tm.state.scenes[0].trackData["trk-1"]!.grid[0]).toBe(100);

		tm.undo();
		expect(tm.state.scenes).toHaveLength(0);

		tm.redo();
		expect(tm.state.scenes).toHaveLength(1);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/lib/beatlab/transactionManager.test.ts --reporter=verbose
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement TransactionManager**

```ts
// src/lib/beatlab/transactionManager.ts
import { produceWithPatches, applyPatches, type Patch } from "immer";
import type { TrackState } from "../audio/trackConfig";
import type { Scene } from "./scenes";
import type { AutomationLane } from "../audio/automation";
import type { SendBusConfig } from "../audio/sendBus";

export interface BeatLabState {
	tracks: TrackState[];
	scenes: Scene[];
	activeSceneIndex: number;
	bpm: number;
	swing: number;
	masterVolume: number;
	autoAdvance: boolean;
	chainMode: boolean;
	automationLanes: AutomationLane[];
	buses: SendBusConfig[];
}

interface Transaction {
	label: string;
	patches: Patch[];
	inversePatches: Patch[];
	timestamp: number;
}

export class TransactionManager {
	private undoStack: Transaction[] = [];
	private redoStack: Transaction[] = [];
	private _state: BeatLabState;
	private _onChange: (state: BeatLabState) => void;
	private _maxDepth: number;

	constructor(
		initialState: BeatLabState,
		onChange: (state: BeatLabState) => void,
		maxDepth = 50,
	) {
		this._state = initialState;
		this._onChange = onChange;
		this._maxDepth = maxDepth;
	}

	get state(): BeatLabState {
		return this._state;
	}

	get canUndo(): boolean {
		return this.undoStack.length > 0;
	}

	get canRedo(): boolean {
		return this.redoStack.length > 0;
	}

	get undoLabel(): string | null {
		const top = this.undoStack[this.undoStack.length - 1];
		return top?.label ?? null;
	}

	get redoLabel(): string | null {
		const top = this.redoStack[this.redoStack.length - 1];
		return top?.label ?? null;
	}

	apply(label: string, mutationFn: (draft: BeatLabState) => void): void {
		const [nextState, patches, inversePatches] = produceWithPatches(this._state, mutationFn);

		if (patches.length === 0) return;

		this.undoStack.push({
			label,
			patches,
			inversePatches,
			timestamp: Date.now(),
		});

		if (this.undoStack.length > this._maxDepth) {
			this.undoStack.shift();
		}

		this.redoStack = [];
		this._state = nextState;
		this._onChange(nextState);
	}

	undo(): void {
		const tx = this.undoStack.pop();
		if (!tx) return;

		const prevState = applyPatches(this._state, tx.inversePatches);

		this.redoStack.push(tx);
		this._state = prevState;
		this._onChange(prevState);
	}

	redo(): void {
		const tx = this.redoStack.pop();
		if (!tx) return;

		const nextState = applyPatches(this._state, tx.patches);

		this.undoStack.push(tx);
		this._state = nextState;
		this._onChange(nextState);
	}

	resetHistory(newState: BeatLabState): void {
		this.undoStack = [];
		this.redoStack = [];
		this._state = newState;
	}
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/lib/beatlab/transactionManager.test.ts --reporter=verbose
```

Expected: all 9 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/transactionManager.ts src/lib/beatlab/transactionManager.test.ts
git commit -m "feat: add TransactionManager with immer-based undo/redo"
```

---

## Task 4: Refactor useBeatLabV2 to use TransactionManager

This is the largest task. The hook consolidates `tracks`, `scenes`, `activeSceneIndex`, `bpm`, `swing`, `masterVolume`, `autoAdvance`, `chainMode`, `automationLanes`, and `buses` into a single `BeatLabState` managed by `TransactionManager`. Non-undoable state (`playing`, `currentStep`, `selectedTrackId`, `showStarterPicker`, `clipStates`) remains as independent `useState` calls.

**Files:**
- Modify: `src/hooks/useBeatLabV2.ts`

- [ ] **Step 1: Replace scattered state with unified BeatLabState**

At the top of `useBeatLabV2`, replace the individual `useState` calls for undoable state:

```ts
// REMOVE these:
// const [tracks, setTracks] = useState<TrackState[]>([]);
// const [scenes, setScenes] = useState<Scene[]>(() => [createScene("Scene 1")]);
// const [activeSceneIndex, setActiveSceneIndex] = useState(0);
// const [bpm, setBpmState] = useState(128);
// const [swing, setSwingState] = useState(50);
// const [masterVolume, setMasterVolumeState] = useState(0.8);
// const [autoAdvance, setAutoAdvance] = useState(false);
// const [chainMode, setChainMode] = useState(false);
// const [buses, setBuses] = useState<SendBusConfig[]>([]);
// const [automationLanes, setAutomationLanes] = useState<AutomationLane[]>([]);
// const undoStack = useRef<Snapshot[]>([]);
// const redoStack = useRef<Snapshot[]>([]);
// const [canUndo, setCanUndo] = useState(false);
// const [canRedo, setCanRedo] = useState(false);

// ADD:
import { TransactionManager, type BeatLabState } from "../lib/beatlab/transactionManager";

const initialState: BeatLabState = {
	tracks: [],
	scenes: [createScene("Scene 1")],
	activeSceneIndex: 0,
	bpm: 128,
	swing: 50,
	masterVolume: 0.8,
	autoAdvance: false,
	chainMode: false,
	automationLanes: [],
	buses: [],
};

const [appState, setAppState] = useState<BeatLabState>(initialState);
const txRef = useRef<TransactionManager | null>(null);
if (!txRef.current) {
	txRef.current = new TransactionManager(initialState, setAppState);
}
const tx = txRef.current;

// Destructure for convenience (read-only references)
const { tracks, scenes, activeSceneIndex, bpm, swing, masterVolume,
	autoAdvance, chainMode, automationLanes, buses } = appState;
```

- [ ] **Step 2: Remove old Snapshot type, cloneScene, cloneScenes, cloneTracks, pushSnapshot**

Delete the `Snapshot` interface, `MAX_UNDO`, `cloneScene`, `cloneScenes`, `cloneTracks` functions, and the old `pushSnapshot`, `undo`, `redo` callbacks.

- [ ] **Step 3: Replace pushSnapshot + setTracks/setScenes with tx.apply in each mutation**

Convert every mutation callback. Example conversions:

`addTrack`:
```ts
const addTrack = useCallback((opts: CreateTrackOptions) => {
	const ts = createTrackState(opts);
	tx.apply("Added track", (draft) => {
		draft.tracks.push({ config: { ...ts.config }, control: { ...ts.control } });
		for (const scene of draft.scenes) {
			scene.trackData[ts.config.id] = createTrackPatternData(scene.steps);
		}
	});
	setSelectedTrackId(ts.config.id);
	setShowStarterPicker(false);
}, [tx]);
```

`removeTrack`:
```ts
const removeTrack = useCallback((trackId: string) => {
	tx.apply("Removed track", (draft) => {
		draft.tracks = draft.tracks.filter((t) => t.config.id !== trackId);
		for (const scene of draft.scenes) {
			delete scene.trackData[trackId];
			delete scene.trackMutes[trackId];
		}
	});
	setSelectedTrackId((prev) => prev === trackId ? null : prev);
}, [tx]);
```

`toggleStep`:
```ts
const toggleStep = useCallback((trackId: string, step: number) => {
	tx.apply("Toggled step", (draft) => {
		const scene = draft.scenes[draft.activeSceneIndex];
		if (!scene) return;
		const data = scene.trackData[trackId];
		if (!data) return;
		data.grid[step] = data.grid[step] > 0 ? 0 : 100;
	});
}, [tx]);
```

`setBpm`:
```ts
const setBpm = useCallback((val: number) => {
	tx.apply("Changed BPM", (draft) => {
		draft.bpm = val;
	});
}, [tx]);
```

`setTrackVolume` (now undoable):
```ts
const setTrackVolume = useCallback((trackId: string, vol: number) => {
	tx.apply("Changed volume", (draft) => {
		const track = draft.tracks.find((t) => t.config.id === trackId);
		if (track) track.control.volume = vol;
	});
}, [tx]);
```

Apply the same pattern to all ~25 mutation functions: `reorderTracks`, `setTrackSource`, `setTrackMode`, `setTrackSynthPatch`, `setTrackName`, `setTrackPan`, `toggleTrackMute`, `toggleTrackSolo`, `setVelocity`, `setNote`, `clearTrack`, `setPianoNotes`, `setTrackPattern`, `addScene`, `duplicateScene`, `deleteScene`, `selectScene`, `renameScene`, `setSwing`, `setMasterVolume`, `toggleAutoAdvance`, `toggleChainMode`, automation lane callbacks, bus callbacks.

For high-frequency operations that shouldn't spam the undo stack (e.g., `setTrackVolume` during a fader drag, `setPianoNotesSilent`), mutate `tx.state` directly without `tx.apply`:
```ts
const setTrackVolume = useCallback((trackId: string, vol: number) => {
	// Direct state update — no undo entry (fader drag)
	setAppState((prev) => ({
		...prev,
		tracks: prev.tracks.map((t) =>
			t.config.id === trackId ? { ...t, control: { ...t.control, volume: vol } } : t
		),
	}));
	engineRef.current?.setChannelVolume(trackId, vol);
}, []);
```

Use `tx.apply` only for discrete user actions (button clicks, step toggles, etc.).

- [ ] **Step 4: Replace old undo/redo with TransactionManager methods**

```ts
const undo = useCallback(() => tx.undo(), [tx]);
const redo = useCallback(() => tx.redo(), [tx]);
const canUndo = tx.canUndo;
const canRedo = tx.canRedo;
const pushSnapshot = useCallback(() => {
	// Legacy compatibility for PianoRoll — snapshot current state
	// PianoRoll calls this before its own mutations, then calls onNotesChange
	// We handle this by having setPianoNotes call tx.apply internally
}, []);
```

- [ ] **Step 5: Add side-effect sync useEffect**

```ts
// Keep mutable refs in sync
const stateRef = useRef(appState);
stateRef.current = appState;

useEffect(() => {
	const seq = sequencerRef.current;
	if (!seq) return;

	const scene = appState.scenes[appState.activeSceneIndex];
	if (scene) seq.setScene(scene);

	seq.bpm = appState.bpm;
	seq.swing = appState.swing;
	seq.setAutomationLanes(appState.automationLanes);

	const hasSolo = appState.tracks.some((t) => t.control.solo);
	const muted = new Set<string>();
	const melody = new Set<string>();
	for (const t of appState.tracks) {
		if (hasSolo ? !t.control.solo : t.control.muted) muted.add(t.config.id);
		if (t.config.mode === "melody") melody.add(t.config.id);
	}
	seq.setMutedTracks(muted);
	seq.setMelodyTracks(melody);

	engineRef.current?.setMasterVolume(appState.masterVolume);
}, [appState]);
```

- [ ] **Step 6: Update the return object**

Add `undoLabel` and `redoLabel` to the public interface and return:
```ts
undoLabel: tx.undoLabel,
redoLabel: tx.redoLabel,
```

Also expose `pushSnapshot` as a no-op for backward compatibility with PianoRoll (which calls it before its own edits). The actual undo entry is created inside `setPianoNotes`'s `tx.apply`.

Add `setTrackPatternSilent` — a direct state update without creating an undo entry, used by FillPanel's preview toggle:
```ts
const setTrackPatternSilent = useCallback((trackId: string, pattern: TrackPatternData) => {
	setAppState((prev) => {
		const sceneIdx = prev.activeSceneIndex;
		const scene = prev.scenes[sceneIdx];
		if (!scene) return prev;
		const scenes = [...prev.scenes];
		scenes[sceneIdx] = {
			...scene,
			trackData: {
				...scene.trackData,
				[trackId]: {
					grid: [...pattern.grid],
					noteGrid: [...pattern.noteGrid],
					pianoNotes: pattern.pianoNotes.map((n) => ({ ...n })),
					timingOffsets: pattern.timingOffsets ? [...pattern.timingOffsets] : undefined,
				},
			},
		};
		return { ...prev, scenes };
	});
}, []);
```

Add `setTrackPatternSilent` to the `UseBeatLabV2` interface and return object.

- [ ] **Step 7: Update loadProjectState and loadStarter to use tx.resetHistory**

```ts
const loadProjectState = useCallback((state: { ... }) => {
	const newState: BeatLabState = {
		tracks: state.tracks,
		scenes: state.scenes,
		activeSceneIndex: state.activeSceneIndex,
		bpm: state.bpm,
		swing: state.swing,
		masterVolume: state.masterVolume,
		autoAdvance: state.autoAdvance,
		chainMode: state.chainMode,
		automationLanes: state.automationLanes,
		buses: [],
	};
	tx.resetHistory(newState);
	setAppState(newState);
	// ... audio engine sync
}, [tx]);
```

- [ ] **Step 8: Run full test suite**

```bash
npx vitest run --reporter=verbose
```

Expected: all tests pass.

- [ ] **Step 9: Commit**

```bash
git add src/hooks/useBeatLabV2.ts
git commit -m "feat: refactor useBeatLabV2 to use TransactionManager for global undo/redo"
```

---

## Task 5: Undo/Redo UI — tooltips and label display

**Files:**
- Modify: `src/screens/BeatLabScreen.tsx`
- Modify: `src/hooks/useBeatLabV2.ts` (public interface update)

- [ ] **Step 1: Add undoLabel/redoLabel to UseBeatLabV2 interface**

In the `UseBeatLabV2` interface at the top of `useBeatLabV2.ts`:

```ts
// Add to the interface:
undoLabel: string | null;
redoLabel: string | null;
```

- [ ] **Step 2: Update undo/redo buttons in BeatLabScreen with title tooltips**

In `src/screens/BeatLabScreen.tsx`, find the undo/redo buttons (around line 433-444) and add `title` attributes:

```tsx
<button
	onClick={lab.undo}
	disabled={!lab.canUndo}
	title={lab.undoLabel ? `Undo: ${lab.undoLabel}` : "Undo"}
	className="px-2 py-1 text-[10px] font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded border border-border transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
>
	↶ Undo
</button>
<button
	onClick={lab.redo}
	disabled={!lab.canRedo}
	title={lab.redoLabel ? `Redo: ${lab.redoLabel}` : "Redo"}
	className="px-2 py-1 text-[10px] font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded border border-border transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
>
	↷ Redo
</button>
```

- [ ] **Step 3: Run dev server and manually verify**

```bash
npm run dev
```

Verify: toggle a step, hover undo button — tooltip shows "Undo: Toggled step". Click undo, hover redo — tooltip shows "Redo: Toggled step".

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useBeatLabV2.ts src/screens/BeatLabScreen.tsx
git commit -m "feat: add undo/redo tooltip labels from TransactionManager"
```

---

## Task 6: Add timingOffsets to TrackPatternData and sequencer

**Files:**
- Modify: `src/lib/audio/trackConfig.ts`
- Modify: `src/lib/audio/sequencerV2.ts`

- [ ] **Step 1: Add `timingOffsets` to `TrackPatternData`**

In `src/lib/audio/trackConfig.ts`:

```ts
export interface TrackPatternData {
	grid: number[];
	noteGrid: number[];
	pianoNotes: PianoNote[];
	timingOffsets?: number[];
}
```

- [ ] **Step 2: Update sequencer `tick()` to read `timingOffsets`**

In `src/lib/audio/sequencerV2.ts`, inside the `tick()` method, find the rhythm track trigger block (around line 286-293) and add the offset:

```ts
for (const [trackId, trackData] of this.getTrackEntries()) {
	if (this._mutedTracks.has(trackId)) continue;
	if (this._melodyTracks.has(trackId)) continue;
	const vel = trackData.grid[step] ?? 0;
	if (vel > 0) {
		const note = trackData.noteGrid?.[step];
		const offset = trackData.timingOffsets?.[step] ?? 0;
		const offsetSec = offset / 1000;
		this._triggerFn?.(trackId, this._nextTime + offsetSec, vel / 127, note || undefined);
	}
}
```

- [ ] **Step 3: Run tests**

```bash
npx vitest run --reporter=verbose
```

Expected: all pass (timingOffsets is optional, no existing code provides it).

- [ ] **Step 4: Commit**

```bash
git add src/lib/audio/trackConfig.ts src/lib/audio/sequencerV2.ts
git commit -m "feat: add timingOffsets to TrackPatternData for humanize support"
```

---

## Task 7: Build fill generator — core algorithms

**Files:**
- Create: `src/lib/beatlab/fillGenerator.ts`
- Create: `src/lib/beatlab/fillGenerator.test.ts`

- [ ] **Step 1: Write failing tests for the seeded RNG and humanize**

```ts
// src/lib/beatlab/fillGenerator.test.ts
import { describe, it, expect } from "vitest";
import {
	xorshift,
	gaussianRandom,
	humanize,
	generateFill,
	generateVariation,
	type HumanizeConfig,
	type FillConfig,
	type VariationConfig,
} from "./fillGenerator";
import type { TrackPatternData } from "../audio/trackConfig";

function makePattern(grid: number[]): TrackPatternData {
	return {
		grid: [...grid],
		noteGrid: new Array(grid.length).fill(60),
		pianoNotes: [],
	};
}

describe("xorshift PRNG", () => {
	it("produces deterministic output for same seed", () => {
		const a = xorshift(42);
		const b = xorshift(42);
		expect(a()).toBe(b());
		expect(a()).toBe(b());
	});

	it("produces different output for different seeds", () => {
		const a = xorshift(1);
		const b = xorshift(2);
		expect(a()).not.toBe(b());
	});
});

describe("humanize", () => {
	it("returns pattern with same grid length", () => {
		const pattern = makePattern([100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0]);
		const config: HumanizeConfig = { timingJitter: 50, velocityJitter: 50, driftBias: 0, seed: 42 };
		const result = humanize(pattern, config, "rhythm");
		expect(result.grid).toHaveLength(16);
	});

	it("does not modify zero-velocity steps", () => {
		const pattern = makePattern([100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0]);
		const config: HumanizeConfig = { timingJitter: 100, velocityJitter: 100, driftBias: 0, seed: 42 };
		const result = humanize(pattern, config, "rhythm");
		expect(result.grid[1]).toBe(0);
		expect(result.grid[2]).toBe(0);
		expect(result.grid[3]).toBe(0);
	});

	it("produces timingOffsets when timingJitter > 0", () => {
		const pattern = makePattern([100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0]);
		const config: HumanizeConfig = { timingJitter: 50, velocityJitter: 0, driftBias: 0, seed: 42 };
		const result = humanize(pattern, config, "rhythm");
		expect(result.timingOffsets).toBeDefined();
		expect(result.timingOffsets).toHaveLength(16);
	});

	it("clamps velocity to 1-127", () => {
		const pattern = makePattern([1, 0, 0, 0, 127, 0, 0, 0, 1, 0, 0, 0, 127, 0, 0, 0]);
		const config: HumanizeConfig = { timingJitter: 0, velocityJitter: 100, driftBias: 0, seed: 42 };
		const result = humanize(pattern, config, "rhythm");
		for (const v of result.grid) {
			if (v > 0) {
				expect(v).toBeGreaterThanOrEqual(1);
				expect(v).toBeLessThanOrEqual(127);
			}
		}
	});

	it("applies drift bias to timing offsets", () => {
		const pattern = makePattern([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]);
		const rushConfig: HumanizeConfig = { timingJitter: 50, velocityJitter: 0, driftBias: -100, seed: 42 };
		const result = humanize(pattern, rushConfig, "rhythm");
		const avgOffset = result.timingOffsets!.reduce((a, b) => a + b, 0) / result.timingOffsets!.length;
		expect(avgOffset).toBeLessThan(0);
	});

	it("humanize melody mode shifts note starts", () => {
		const pattern: TrackPatternData = {
			grid: [],
			noteGrid: [],
			pianoNotes: [
				{ id: "n1", pitch: 60, start: 0, duration: 480, velocity: 100 },
				{ id: "n2", pitch: 64, start: 480, duration: 480, velocity: 80 },
			],
		};
		const config: HumanizeConfig = { timingJitter: 50, velocityJitter: 50, driftBias: 0, seed: 42 };
		const result = humanize(pattern, config, "melody");
		expect(result.pianoNotes).toHaveLength(2);
		// At least one note should have shifted start or velocity
		const shifted = result.pianoNotes.some(
			(n, i) => n.start !== pattern.pianoNotes[i].start || n.velocity !== pattern.pianoNotes[i].velocity,
		);
		expect(shifted).toBe(true);
	});
});

describe("generateFill", () => {
	it("snareRoll fills last N steps with increasing velocity", () => {
		const pattern = makePattern([100, 0, 100, 0, 100, 0, 100, 0, 100, 0, 100, 0, 100, 0, 100, 0]);
		const config: FillConfig = { type: "snareRoll", length: 1, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		// Last 4 steps (1 beat) should all have hits
		expect(result.grid[12]).toBeGreaterThan(0);
		expect(result.grid[13]).toBeGreaterThan(0);
		expect(result.grid[14]).toBeGreaterThan(0);
		expect(result.grid[15]).toBeGreaterThan(0);
		// Velocity should increase across the fill
		expect(result.grid[15]).toBeGreaterThanOrEqual(result.grid[12]);
	});

	it("breakdown clears steps progressively", () => {
		const pattern = makePattern([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]);
		const config: FillConfig = { type: "breakdown", length: 2, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		// Last step should be silent at full intensity breakdown
		expect(result.grid[15]).toBe(0);
	});

	it("preserves steps before fill region", () => {
		const pattern = makePattern([100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0]);
		const config: FillConfig = { type: "snareRoll", length: 1, intensity: 80, target: "selected" };
		const result = generateFill(pattern, config, 16);
		// First 12 steps unchanged
		expect(result.grid.slice(0, 12)).toEqual(pattern.grid.slice(0, 12));
	});

	it("stutterKick creates rapid hits", () => {
		const pattern = makePattern([100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0]);
		const config: FillConfig = { type: "stutterKick", length: 1, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		const fillRegion = result.grid.slice(12, 16);
		const hitCount = fillRegion.filter((v) => v > 0).length;
		expect(hitCount).toBeGreaterThanOrEqual(3);
	});

	it("buildup increases density toward end", () => {
		const pattern = makePattern([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
		const config: FillConfig = { type: "buildup", length: 4, intensity: 100, target: "selected" };
		const result = generateFill(pattern, config, 16);
		const firstHalf = result.grid.slice(0, 8).filter((v) => v > 0).length;
		const secondHalf = result.grid.slice(8, 16).filter((v) => v > 0).length;
		expect(secondHalf).toBeGreaterThanOrEqual(firstHalf);
	});
});

describe("generateVariation", () => {
	it("halftime drops every other active step", () => {
		const pattern = makePattern([100, 80, 100, 80, 100, 80, 100, 80, 100, 80, 100, 80, 100, 80, 100, 80]);
		const config: VariationConfig = { type: "halftime" };
		const result = generateVariation(pattern, config, 16);
		// Odd-indexed active steps should be zeroed
		for (let i = 1; i < 16; i += 2) {
			expect(result.grid[i]).toBe(0);
		}
		// Even-indexed steps preserved
		expect(result.grid[0]).toBe(100);
	});

	it("ghostNotes adds low-velocity hits on empty off-beats", () => {
		const pattern = makePattern([100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0]);
		const config: VariationConfig = { type: "ghostNotes", density: 100 };
		const result = generateVariation(pattern, config, 16);
		const newHits = result.grid.filter((v, i) => v > 0 && pattern.grid[i] === 0);
		expect(newHits.length).toBeGreaterThan(0);
		for (const v of newHits) {
			expect(v).toBeGreaterThanOrEqual(20);
			expect(v).toBeLessThanOrEqual(50);
		}
	});

	it("shift rotates grid by N steps", () => {
		const pattern = makePattern([100, 0, 0, 0, 80, 0, 0, 0, 60, 0, 0, 0, 40, 0, 0, 0]);
		const config: VariationConfig = { type: "shift", shiftAmount: 4 };
		const result = generateVariation(pattern, config, 16);
		expect(result.grid[0]).toBe(40);
		expect(result.grid[4]).toBe(100);
		expect(result.grid[8]).toBe(80);
		expect(result.grid[12]).toBe(60);
	});

	it("invert swaps hits and rests", () => {
		const pattern = makePattern([100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0, 100, 0, 80, 0]);
		const config: VariationConfig = { type: "invert" };
		const result = generateVariation(pattern, config, 16);
		expect(result.grid[0]).toBe(0);
		expect(result.grid[1]).toBeGreaterThan(0);
		expect(result.grid[2]).toBe(0);
		expect(result.grid[3]).toBeGreaterThan(0);
	});

	it("accent boosts downbeats and softens upbeats", () => {
		const pattern = makePattern([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]);
		const config: VariationConfig = { type: "accent" };
		const result = generateVariation(pattern, config, 16);
		// Downbeats (every 4th step: 0,4,8,12) should be boosted
		expect(result.grid[0]).toBeGreaterThan(100);
		// Upbeats should be softened
		expect(result.grid[1]).toBeLessThan(100);
	});

	it("stripDown removes hits based on density", () => {
		const allHits = new Array(16).fill(100);
		const pattern = makePattern(allHits);
		const config: VariationConfig = { type: "stripDown", density: 50 };
		const result = generateVariation(pattern, config, 16);
		const remaining = result.grid.filter((v) => v > 0).length;
		// ~50% of 16 = ~8, allow ±4 for randomness
		expect(remaining).toBeGreaterThanOrEqual(4);
		expect(remaining).toBeLessThanOrEqual(12);
	});

	it("doubletime interpolates between existing hits", () => {
		const pattern = makePattern([100, 0, 0, 0, 80, 0, 0, 0, 100, 0, 0, 0, 80, 0, 0, 0]);
		const config: VariationConfig = { type: "doubletime" };
		const result = generateVariation(pattern, config, 16);
		// Should have more hits than original
		const originalHits = pattern.grid.filter((v) => v > 0).length;
		const newHits = result.grid.filter((v) => v > 0).length;
		expect(newHits).toBeGreaterThan(originalHits);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/lib/beatlab/fillGenerator.test.ts --reporter=verbose
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement `fillGenerator.ts`**

```ts
// src/lib/beatlab/fillGenerator.ts
import type { TrackPatternData, PianoNote } from "../audio/trackConfig";

const PPQ = 480;

// ── Seeded PRNG ──────────────────────────────────────────────

export function xorshift(seed: number): () => number {
	let state = seed | 0 || 1;
	return () => {
		state ^= state << 13;
		state ^= state >> 17;
		state ^= state << 5;
		return (state >>> 0) / 0xFFFFFFFF;
	};
}

export function gaussianRandom(rng: () => number): number {
	let u = 0, v = 0;
	while (u === 0) u = rng();
	while (v === 0) v = rng();
	return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// ── Config types ─────────────────────────────────────────────

export interface FillConfig {
	type: "snareRoll" | "tomCascade" | "buildup" | "breakdown" | "stutterKick";
	length: 1 | 2 | 4;
	intensity: number;
	target: "selected" | "all-drums";
}

export interface HumanizeConfig {
	timingJitter: number;
	velocityJitter: number;
	driftBias: number;
	seed?: number;
}

export type VariationType =
	| "halftime"
	| "doubletime"
	| "ghostNotes"
	| "stripDown"
	| "invert"
	| "shift"
	| "accent";

export interface VariationConfig {
	type: VariationType;
	density?: number;
	shiftAmount?: number;
}

// ── Humanize ─────────────────────────────────────────────────

export function humanize(
	pattern: TrackPatternData,
	config: HumanizeConfig,
	mode: "rhythm" | "melody",
): TrackPatternData {
	const rng = xorshift(config.seed ?? Date.now());
	const maxTimingMs = (config.timingJitter / 100) * 30;
	const maxVelPct = (config.velocityJitter / 100) * 0.2;
	const driftMs = (config.driftBias / 100) * 15;

	if (mode === "melody") {
		const maxTickJitter = (config.timingJitter / 100) * (PPQ / 16);
		const pianoNotes: PianoNote[] = pattern.pianoNotes.map((n) => {
			const tickOffset = Math.round(gaussianRandom(rng) * maxTickJitter);
			const velOffset = gaussianRandom(rng) * maxVelPct * n.velocity;
			return {
				...n,
				start: Math.max(0, n.start + tickOffset),
				velocity: Math.round(Math.max(1, Math.min(127, n.velocity + velOffset))),
			};
		});
		return { ...pattern, pianoNotes };
	}

	const grid = [...pattern.grid];
	const timingOffsets = new Array(grid.length).fill(0);

	for (let i = 0; i < grid.length; i++) {
		if (grid[i] === 0) continue;
		const velOffset = gaussianRandom(rng) * maxVelPct * grid[i];
		grid[i] = Math.round(Math.max(1, Math.min(127, grid[i] + velOffset)));
		timingOffsets[i] = gaussianRandom(rng) * maxTimingMs + driftMs;
		timingOffsets[i] = Math.max(-30, Math.min(30, timingOffsets[i]));
	}

	return { ...pattern, grid, timingOffsets };
}

// ── Drum Fills ───────────────────────────────────────────────

export function generateFill(
	pattern: TrackPatternData,
	config: FillConfig,
	stepCount: number,
): TrackPatternData {
	const stepsPerBeat = stepCount / 4;
	const fillSteps = config.length * stepsPerBeat;
	const fillStart = stepCount - fillSteps;
	const grid = [...pattern.grid];
	const intensity = config.intensity / 100;

	switch (config.type) {
		case "snareRoll": {
			for (let i = fillStart; i < stepCount; i++) {
				const progress = (i - fillStart) / (fillSteps - 1);
				const vel = Math.round(40 + progress * 87 * intensity);
				grid[i] = Math.min(127, vel);
			}
			break;
		}
		case "buildup": {
			for (let i = fillStart; i < stepCount; i++) {
				const progress = (i - fillStart) / (fillSteps - 1);
				const densityThreshold = progress * intensity;
				if (Math.random() < densityThreshold || progress > 0.7) {
					const vel = Math.round(50 + progress * 77 * intensity);
					grid[i] = Math.min(127, vel);
				}
			}
			break;
		}
		case "breakdown": {
			for (let i = fillStart; i < stepCount; i++) {
				const progress = (i - fillStart) / (fillSteps - 1);
				const keepChance = (1 - progress) * (1 - intensity * 0.8);
				if (Math.random() > keepChance) {
					grid[i] = 0;
				}
			}
			break;
		}
		case "stutterKick": {
			for (let i = fillStart; i < stepCount; i++) {
				const progress = (i - fillStart) / (fillSteps - 1);
				const vel = Math.round(80 + progress * 47 * intensity);
				grid[i] = Math.min(127, vel);
			}
			break;
		}
		case "tomCascade": {
			for (let i = fillStart; i < stepCount; i++) {
				const progress = (i - fillStart) / (fillSteps - 1);
				const vel = Math.round(60 + (1 - progress) * 67 * intensity);
				grid[i] = Math.min(127, vel);
			}
			break;
		}
	}

	return { ...pattern, grid, noteGrid: [...pattern.noteGrid] };
}

export function generateMultiTrackFill(
	patterns: Record<string, TrackPatternData>,
	config: FillConfig,
	stepCount: number,
): Record<string, TrackPatternData> {
	const result: Record<string, TrackPatternData> = {};
	const trackIds = Object.keys(patterns);

	if (config.type === "tomCascade" && trackIds.length > 1) {
		const stepsPerBeat = stepCount / 4;
		const fillSteps = config.length * stepsPerBeat;
		const fillStart = stepCount - fillSteps;
		const stepsPerTrack = Math.max(1, Math.floor(fillSteps / trackIds.length));

		for (let t = 0; t < trackIds.length; t++) {
			const id = trackIds[t];
			const grid = [...patterns[id].grid];
			const noteGrid = [...patterns[id].noteGrid];

			for (let i = fillStart; i < stepCount; i++) {
				const localStep = i - fillStart;
				const assignedTrack = Math.min(
					trackIds.length - 1,
					Math.floor(localStep / stepsPerTrack),
				);
				if (assignedTrack === t) {
					const vel = Math.round(80 + (config.intensity / 100) * 47);
					grid[i] = Math.min(127, vel);
					noteGrid[i] = 60 - t * 5;
				} else {
					grid[i] = 0;
				}
			}
			result[id] = { ...patterns[id], grid, noteGrid };
		}
	} else {
		for (const [id, pat] of Object.entries(patterns)) {
			result[id] = generateFill(pat, config, stepCount);
		}
	}

	return result;
}

// ── Variations ───────────────────────────────────────────────

export function generateVariation(
	pattern: TrackPatternData,
	config: VariationConfig,
	stepCount: number,
): TrackPatternData {
	const grid = [...pattern.grid];

	switch (config.type) {
		case "halftime": {
			for (let i = 0; i < stepCount; i++) {
				if (i % 2 === 1) grid[i] = 0;
			}
			break;
		}
		case "doubletime": {
			for (let i = 0; i < stepCount; i++) {
				if (grid[i] === 0 && i > 0 && grid[i - 1] > 0) {
					grid[i] = Math.round(grid[i - 1] * 0.7);
				}
			}
			break;
		}
		case "ghostNotes": {
			const density = (config.density ?? 50) / 100;
			for (let i = 0; i < stepCount; i++) {
				if (grid[i] === 0 && i % 2 === 1) {
					if (Math.random() < density) {
						grid[i] = 20 + Math.round(Math.random() * 30);
					}
				}
			}
			break;
		}
		case "stripDown": {
			const survivalRate = (config.density ?? 50) / 100;
			for (let i = 0; i < stepCount; i++) {
				if (grid[i] > 0 && Math.random() > survivalRate) {
					grid[i] = 0;
				}
			}
			break;
		}
		case "invert": {
			const avgVel = grid.filter((v) => v > 0).reduce((a, b) => a + b, 0) /
				(grid.filter((v) => v > 0).length || 1);
			for (let i = 0; i < stepCount; i++) {
				grid[i] = grid[i] > 0 ? 0 : Math.round(avgVel);
			}
			break;
		}
		case "shift": {
			const amount = config.shiftAmount ?? 1;
			const shifted = new Array(stepCount).fill(0);
			for (let i = 0; i < stepCount; i++) {
				shifted[(i + amount) % stepCount] = pattern.grid[i];
			}
			return { ...pattern, grid: shifted, noteGrid: [...pattern.noteGrid] };
		}
		case "accent": {
			for (let i = 0; i < stepCount; i++) {
				if (grid[i] === 0) continue;
				if (i % 4 === 0) {
					grid[i] = Math.min(127, Math.round(grid[i] * 1.2));
				} else {
					grid[i] = Math.max(1, Math.round(grid[i] * 0.85));
				}
			}
			break;
		}
	}

	return { ...pattern, grid, noteGrid: [...pattern.noteGrid] };
}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/lib/beatlab/fillGenerator.test.ts --reporter=verbose
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/fillGenerator.ts src/lib/beatlab/fillGenerator.test.ts
git commit -m "feat: add fill generator with humanize, drum fills, and pattern variations"
```

---

## Task 8: Build fill templates library

**Files:**
- Create: `src/lib/beatlab/fillTemplates.ts`
- Create: `src/lib/beatlab/fillTemplates.test.ts`

- [ ] **Step 1: Write failing tests for template matching**

```ts
// src/lib/beatlab/fillTemplates.test.ts
import { describe, it, expect } from "vitest";
import { matchTemplates, TEMPLATES, type FillTemplate } from "./fillTemplates";

describe("fillTemplates", () => {
	it("TEMPLATES contains at least 15 templates", () => {
		expect(TEMPLATES.length).toBeGreaterThanOrEqual(15);
	});

	it("matchTemplates finds trap templates for trap track names", () => {
		const trackNames = ["Kick", "Snare", "Hi-Hat"];
		const results = matchTemplates(trackNames, "trap");
		expect(results.length).toBeGreaterThan(0);
		expect(results.every((t) => t.genre === "trap")).toBe(true);
	});

	it("matchTemplates returns all genres when genre is undefined", () => {
		const trackNames = ["Kick", "Snare"];
		const results = matchTemplates(trackNames);
		const genres = new Set(results.map((t) => t.genre));
		expect(genres.size).toBeGreaterThan(1);
	});

	it("matchTemplates fuzzy-matches track names to roles", () => {
		const trackNames = ["808 Bass", "Open Hat", "Clap"];
		const results = matchTemplates(trackNames);
		expect(results.length).toBeGreaterThan(0);
	});

	it("normalizeRole strips non-alpha and lowercases", () => {
		const trackNames = ["Hi-Hat", "SNARE DRUM", "kick_01"];
		const results = matchTemplates(trackNames, "trap");
		expect(results.length).toBeGreaterThan(0);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/lib/beatlab/fillTemplates.test.ts --reporter=verbose
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement `fillTemplates.ts`**

```ts
// src/lib/beatlab/fillTemplates.ts

export interface FillTemplate {
	id: string;
	genre: string;
	name: string;
	trackRoles: string[];
	grids: Record<string, number[]>;
	lengthBeats: number;
}

function normalizeRole(name: string): string {
	return name.toLowerCase().replace(/[^a-z]/g, "");
}

function roleMatches(trackName: string, role: string): boolean {
	const normalized = normalizeRole(trackName);
	const normalizedRole = normalizeRole(role);
	return normalized.includes(normalizedRole) || normalizedRole.includes(normalized);
}

export function matchTemplates(
	trackNames: string[],
	genre?: string,
): FillTemplate[] {
	return TEMPLATES.filter((t) => {
		if (genre && t.genre !== genre) return false;
		return t.trackRoles.some((role) =>
			trackNames.some((name) => roleMatches(name, role)),
		);
	});
}

export const TEMPLATES: FillTemplate[] = [
	// ── Trap ──────────────────────────────────────
	{
		id: "trap-snare-roll",
		genre: "trap",
		name: "Trap Snare Roll",
		trackRoles: ["snare", "clap"],
		grids: { snare: [0, 0, 0, 0, 80, 90, 95, 100, 105, 110, 115, 120, 122, 124, 126, 127] },
		lengthBeats: 4,
	},
	{
		id: "trap-hihat-stutter",
		genre: "trap",
		name: "Hi-Hat Stutter",
		trackRoles: ["hihat", "hat"],
		grids: { hihat: [90, 70, 90, 70, 95, 75, 95, 75, 100, 80, 100, 80, 110, 90, 110, 90] },
		lengthBeats: 4,
	},
	{
		id: "trap-808-slide",
		genre: "trap",
		name: "808 Slide",
		trackRoles: ["bass", "808"],
		grids: { bass: [100, 0, 0, 0, 90, 0, 95, 0, 100, 0, 105, 0, 110, 115, 120, 127] },
		lengthBeats: 4,
	},
	// ── House ─────────────────────────────────────
	{
		id: "house-buildup",
		genre: "house",
		name: "House Buildup",
		trackRoles: ["kick", "snare", "clap"],
		grids: {
			kick: [100, 0, 0, 0, 100, 0, 100, 0, 100, 100, 100, 0, 100, 100, 100, 100],
			snare: [0, 0, 0, 0, 0, 0, 80, 0, 0, 80, 0, 90, 95, 100, 110, 120],
		},
		lengthBeats: 4,
	},
	{
		id: "house-openhat-fill",
		genre: "house",
		name: "Open Hat Fill",
		trackRoles: ["openhat", "hat"],
		grids: { openhat: [0, 0, 80, 0, 0, 0, 85, 0, 90, 0, 95, 0, 100, 105, 110, 120] },
		lengthBeats: 4,
	},
	{
		id: "house-four-floor-drop",
		genre: "house",
		name: "Four-on-Floor Drop",
		trackRoles: ["kick"],
		grids: { kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
		lengthBeats: 2,
	},
	// ── Lo-fi ─────────────────────────────────────
	{
		id: "lofi-brush-fill",
		genre: "lofi",
		name: "Stripped Brush Fill",
		trackRoles: ["snare", "rim", "brush"],
		grids: { snare: [0, 0, 40, 0, 0, 35, 0, 0, 45, 0, 0, 40, 50, 0, 55, 60] },
		lengthBeats: 4,
	},
	{
		id: "lofi-ghost-shuffle",
		genre: "lofi",
		name: "Ghost Note Shuffle",
		trackRoles: ["hihat", "hat"],
		grids: { hihat: [70, 30, 65, 25, 70, 30, 65, 25, 75, 35, 70, 30, 80, 40, 75, 35] },
		lengthBeats: 4,
	},
	{
		id: "lofi-vinyl-stop",
		genre: "lofi",
		name: "Vinyl Stop",
		trackRoles: ["kick", "snare"],
		grids: {
			kick: [100, 0, 0, 0, 90, 0, 0, 0, 70, 0, 0, 0, 40, 0, 0, 0],
			snare: [0, 0, 0, 0, 80, 0, 0, 0, 50, 0, 0, 0, 25, 0, 0, 0],
		},
		lengthBeats: 4,
	},
	// ── Breakbeat ─────────────────────────────────
	{
		id: "break-syncopated",
		genre: "breakbeat",
		name: "Syncopated Break",
		trackRoles: ["snare", "kick"],
		grids: {
			kick: [100, 0, 0, 80, 0, 0, 100, 0, 0, 90, 0, 0, 100, 0, 85, 0],
			snare: [0, 0, 90, 0, 100, 0, 0, 80, 0, 0, 95, 0, 0, 100, 0, 90],
		},
		lengthBeats: 4,
	},
	{
		id: "break-amen-roll",
		genre: "breakbeat",
		name: "Amen-Style Roll",
		trackRoles: ["snare", "kick", "hihat"],
		grids: {
			snare: [0, 0, 100, 0, 0, 90, 100, 0, 0, 0, 100, 0, 100, 95, 100, 110],
			kick: [100, 0, 0, 0, 100, 0, 0, 80, 100, 0, 0, 0, 0, 0, 0, 0],
		},
		lengthBeats: 4,
	},
	// ── Drill ─────────────────────────────────────
	{
		id: "drill-sliding-808",
		genre: "drill",
		name: "Sliding 808",
		trackRoles: ["bass", "808"],
		grids: { bass: [100, 0, 0, 80, 0, 90, 0, 0, 100, 0, 0, 85, 0, 95, 110, 120] },
		lengthBeats: 4,
	},
	{
		id: "drill-rapid-snare",
		genre: "drill",
		name: "Rapid Snare",
		trackRoles: ["snare"],
		grids: { snare: [0, 0, 0, 0, 0, 0, 0, 0, 90, 95, 100, 100, 105, 110, 115, 127] },
		lengthBeats: 2,
	},
	{
		id: "drill-hihat-pattern",
		genre: "drill",
		name: "Drill Hi-Hat",
		trackRoles: ["hihat", "hat"],
		grids: { hihat: [80, 60, 80, 40, 80, 60, 80, 40, 90, 70, 90, 50, 100, 80, 100, 60] },
		lengthBeats: 4,
	},
	// ── DnB ───────────────────────────────────────
	{
		id: "dnb-doubletime-break",
		genre: "dnb",
		name: "Double-Time Break",
		trackRoles: ["snare", "kick"],
		grids: {
			kick: [100, 0, 0, 100, 0, 0, 100, 0, 100, 0, 0, 100, 0, 100, 0, 100],
			snare: [0, 0, 100, 0, 0, 100, 0, 0, 0, 0, 100, 0, 100, 0, 100, 0],
		},
		lengthBeats: 4,
	},
	{
		id: "dnb-reese-stutter",
		genre: "dnb",
		name: "Reese Bass Stutter",
		trackRoles: ["bass", "reese"],
		grids: { bass: [100, 80, 0, 100, 80, 0, 100, 80, 100, 90, 80, 100, 90, 100, 110, 120] },
		lengthBeats: 4,
	},
	{
		id: "dnb-roller",
		genre: "dnb",
		name: "DnB Roller",
		trackRoles: ["kick", "snare", "hihat"],
		grids: {
			kick: [100, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 100, 0, 100, 0],
			snare: [0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0],
			hihat: [80, 80, 80, 80, 80, 80, 80, 80, 90, 90, 90, 90, 100, 100, 100, 100],
		},
		lengthBeats: 4,
	},
];
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/lib/beatlab/fillTemplates.test.ts --reporter=verbose
```

Expected: all 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/fillTemplates.ts src/lib/beatlab/fillTemplates.test.ts
git commit -m "feat: add genre-aware fill template library with 18 templates"
```

---

## Task 9: Build FillContextMenu component

**Files:**
- Create: `src/components/beatlab/FillContextMenu.tsx`
- Modify: `src/components/beatlab/TrackStrip.tsx` (add onContextMenu prop)
- Modify: `src/screens/BeatLabScreen.tsx` (wire context menu)

- [ ] **Step 1: Create FillContextMenu component**

```tsx
// src/components/beatlab/FillContextMenu.tsx
import { useState, useEffect, useRef, useCallback } from "react";
import type { FillConfig, VariationConfig, HumanizeConfig } from "../../lib/beatlab/fillGenerator";

interface Props {
	x: number;
	y: number;
	trackId: string;
	trackName: string;
	onClose: () => void;
	onGenerateFill: (trackId: string, config: FillConfig) => void;
	onHumanize: (trackId: string, config: HumanizeConfig) => void;
	onVariation: (trackId: string, config: VariationConfig) => void;
}

type SubMenu = "fill" | "variation" | null;

export function FillContextMenu({
	x, y, trackId, trackName, onClose, onGenerateFill, onHumanize, onVariation,
}: Props) {
	const [subMenu, setSubMenu] = useState<SubMenu>(null);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const handler = (e: MouseEvent) => {
			if (ref.current && !ref.current.contains(e.target as Node)) onClose();
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [onClose]);

	const fillTypes: Array<{ label: string; type: FillConfig["type"] }> = [
		{ label: "Snare Roll", type: "snareRoll" },
		{ label: "Tom Cascade", type: "tomCascade" },
		{ label: "Buildup", type: "buildup" },
		{ label: "Breakdown", type: "breakdown" },
		{ label: "Stutter Kick", type: "stutterKick" },
	];

	const variationTypes: Array<{ label: string; type: VariationConfig["type"] }> = [
		{ label: "Halftime", type: "halftime" },
		{ label: "Double-time", type: "doubletime" },
		{ label: "Ghost Notes", type: "ghostNotes" },
		{ label: "Strip Down", type: "stripDown" },
		{ label: "Invert", type: "invert" },
		{ label: "Shift +1", type: "shift" },
		{ label: "Accent", type: "accent" },
	];

	const menuStyle = "absolute z-50 bg-card border border-border rounded shadow-lg py-1 text-xs min-w-[160px]";
	const itemStyle = "px-3 py-1.5 hover:bg-border cursor-pointer text-text-primary flex items-center justify-between";

	return (
		<div ref={ref} className={menuStyle} style={{ left: x, top: y }}>
			<div
				className={itemStyle}
				onMouseEnter={() => setSubMenu("fill")}
				onClick={() => setSubMenu(subMenu === "fill" ? null : "fill")}
			>
				<span>Generate Fill</span>
				<span className="text-text-muted ml-4">▸</span>
			</div>

			{subMenu === "fill" && (
				<div className={`${menuStyle} left-full top-0 -mt-1`}>
					{fillTypes.map((ft) => (
						<div
							key={ft.type}
							className={itemStyle}
							onClick={() => {
								onGenerateFill(trackId, { type: ft.type, length: 1, intensity: 80, target: "selected" });
								onClose();
							}}
						>
							{ft.label}
						</div>
					))}
				</div>
			)}

			<div
				className={itemStyle}
				onClick={() => {
					onHumanize(trackId, { timingJitter: 30, velocityJitter: 25, driftBias: 0 });
					onClose();
				}}
			>
				Humanize
			</div>

			<div
				className={itemStyle}
				onMouseEnter={() => setSubMenu("variation")}
				onClick={() => setSubMenu(subMenu === "variation" ? null : "variation")}
			>
				<span>Create Variation</span>
				<span className="text-text-muted ml-4">▸</span>
			</div>

			{subMenu === "variation" && (
				<div className={`${menuStyle} left-full top-0 mt-[52px]`}>
					{variationTypes.map((vt) => (
						<div
							key={vt.type}
							className={itemStyle}
							onClick={() => {
								const config: VariationConfig = { type: vt.type };
								if (vt.type === "ghostNotes" || vt.type === "stripDown") config.density = 50;
								if (vt.type === "shift") config.shiftAmount = 1;
								onVariation(trackId, config);
								onClose();
							}}
						>
							{vt.label}
						</div>
					))}
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 2: Add `onContextMenu` to TrackStrip**

In `src/components/beatlab/TrackStrip.tsx`, add to `Props`:

```ts
onContextMenu?: (trackId: string, x: number, y: number) => void;
```

In the `TrackRow` component's root `<div>`, add:

```tsx
onContextMenu={(e) => {
	e.preventDefault();
	onContextMenu?.(track.config.id, e.clientX, e.clientY);
}}
```

Thread `onContextMenu` from `TrackStrip` props down to each `TrackRow`.

- [ ] **Step 3: Wire FillContextMenu in BeatLabScreen**

In `src/screens/BeatLabScreen.tsx`, add state and handlers:

```tsx
import { FillContextMenu } from "../components/beatlab/FillContextMenu";
import { generateFill, humanize, generateVariation, type FillConfig, type HumanizeConfig, type VariationConfig } from "../lib/beatlab/fillGenerator";
import { getTrackData } from "../lib/beatlab/scenes";

const [ctxMenu, setCtxMenu] = useState<{ trackId: string; x: number; y: number } | null>(null);

const handleFill = useCallback((trackId: string, config: FillConfig) => {
	const pattern = lab.getTrackPattern(trackId);
	const result = generateFill(pattern, config, 16);
	lab.setTrackPattern(trackId, result);
}, [lab]);

const handleHumanize = useCallback((trackId: string, config: HumanizeConfig) => {
	const track = lab.tracks.find((t) => t.config.id === trackId);
	const mode = track?.config.mode === "melody" ? "melody" : "rhythm";
	const pattern = lab.getTrackPattern(trackId);
	const result = humanize(pattern, config, mode);
	lab.setTrackPattern(trackId, result);
}, [lab]);

const handleVariation = useCallback((trackId: string, config: VariationConfig) => {
	const pattern = lab.getTrackPattern(trackId);
	const result = generateVariation(pattern, config, 16);
	lab.setTrackPattern(trackId, result);
}, [lab]);
```

In the JSX, add the context menu and wire it to TrackStrip:

```tsx
{ctxMenu && (
	<FillContextMenu
		x={ctxMenu.x}
		y={ctxMenu.y}
		trackId={ctxMenu.trackId}
		trackName={lab.tracks.find((t) => t.config.id === ctxMenu.trackId)?.config.name ?? ""}
		onClose={() => setCtxMenu(null)}
		onGenerateFill={handleFill}
		onHumanize={handleHumanize}
		onVariation={handleVariation}
	/>
)}
```

On TrackStrip:
```tsx
<TrackStrip
	...existing props...
	onContextMenu={(trackId, x, y) => setCtxMenu({ trackId, x, y })}
/>
```

- [ ] **Step 4: Run dev server and test**

```bash
npm run dev
```

Verify: right-click a track row → context menu appears → "Generate Fill > Snare Roll" writes a fill to the last 4 steps → Ctrl+Z undoes it.

- [ ] **Step 5: Commit**

```bash
git add src/components/beatlab/FillContextMenu.tsx src/components/beatlab/TrackStrip.tsx src/screens/BeatLabScreen.tsx
git commit -m "feat: add fill/humanize/variation context menu on track right-click"
```

---

## Task 10: Build FillPanel component

**Files:**
- Create: `src/components/beatlab/FillPanel.tsx`
- Modify: `src/screens/BeatLabScreen.tsx` (add toggle button and panel rendering)

- [ ] **Step 1: Create the FillPanel component**

```tsx
// src/components/beatlab/FillPanel.tsx
import { useState, useCallback } from "react";
import type { FillConfig, HumanizeConfig, VariationConfig, VariationType } from "../../lib/beatlab/fillGenerator";
import type { TrackPatternData } from "../../lib/audio/trackConfig";
import { generateFill, humanize, generateVariation } from "../../lib/beatlab/fillGenerator";
import { matchTemplates, type FillTemplate } from "../../lib/beatlab/fillTemplates";

interface Props {
	trackId: string | null;
	trackName: string;
	trackMode: "rhythm" | "melody";
	trackNames: string[];
	getPattern: (trackId: string) => TrackPatternData;
	onApply: (trackId: string, pattern: TrackPatternData) => void;
	onApplySilent: (trackId: string, pattern: TrackPatternData) => void;
	onApplyToNewScene: (trackId: string, pattern: TrackPatternData) => void;
}

type Tab = "fills" | "humanize" | "variations";

const FILL_TYPES: Array<{ label: string; value: FillConfig["type"] }> = [
	{ label: "Snare Roll", value: "snareRoll" },
	{ label: "Tom Cascade", value: "tomCascade" },
	{ label: "Buildup", value: "buildup" },
	{ label: "Breakdown", value: "breakdown" },
	{ label: "Stutter Kick", value: "stutterKick" },
];

const VARIATION_TYPES: Array<{ label: string; value: VariationType }> = [
	{ label: "Halftime", value: "halftime" },
	{ label: "Double-time", value: "doubletime" },
	{ label: "Ghost Notes", value: "ghostNotes" },
	{ label: "Strip Down", value: "stripDown" },
	{ label: "Invert", value: "invert" },
	{ label: "Shift", value: "shift" },
	{ label: "Accent", value: "accent" },
];

const tabClass = (active: boolean) =>
	`px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider border-b-2 transition-colors ${
		active
			? "border-accent text-accent"
			: "border-transparent text-text-muted hover:text-text-primary"
	}`;

const sliderRow = "flex items-center gap-2 text-[10px] text-text-muted";
const btn = "px-3 py-1 text-[10px] font-medium bg-accent/20 hover:bg-accent/30 text-accent rounded border border-accent/30 transition-colors";

export function FillPanel({
	trackId, trackName, trackMode, trackNames, getPattern, onApply, onApplySilent, onApplyToNewScene,
}: Props) {
	const [tab, setTab] = useState<Tab>("fills");

	// Fill state
	const [fillType, setFillType] = useState<FillConfig["type"]>("snareRoll");
	const [fillLength, setFillLength] = useState<1 | 2 | 4>(1);
	const [fillIntensity, setFillIntensity] = useState(80);

	// Humanize state
	const [timingJitter, setTimingJitter] = useState(30);
	const [velocityJitter, setVelocityJitter] = useState(25);
	const [driftBias, setDriftBias] = useState(0);

	// Variation state
	const [variationType, setVariationType] = useState<VariationType>("halftime");
	const [density, setDensity] = useState(50);
	const [shiftAmount, setShiftAmount] = useState(1);

	// Preview state
	const [previewing, setPreviewing] = useState(false);
	const [originalPattern, setOriginalPattern] = useState<TrackPatternData | null>(null);

	const handleApplyFill = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config: FillConfig = { type: fillType, length: fillLength, intensity: fillIntensity, target: "selected" };
		const result = generateFill(pattern, config, pattern.grid.length);
		onApply(trackId, result);
	}, [trackId, fillType, fillLength, fillIntensity, getPattern, onApply]);

	const handlePreviewToggle = useCallback(() => {
		if (!trackId) return;
		if (previewing && originalPattern) {
			// Restore original without creating undo entry
			onApplySilent(trackId, originalPattern);
			setOriginalPattern(null);
			setPreviewing(false);
		} else {
			const pattern = getPattern(trackId);
			setOriginalPattern(pattern);
			const config: FillConfig = { type: fillType, length: fillLength, intensity: fillIntensity, target: "selected" };
			const result = generateFill(pattern, config, pattern.grid.length);
			// Preview without creating undo entry
			onApplySilent(trackId, result);
			setPreviewing(true);
		}
	}, [trackId, previewing, originalPattern, fillType, fillLength, fillIntensity, getPattern, onApplySilent]);

	const handleApplyHumanize = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config: HumanizeConfig = { timingJitter, velocityJitter, driftBias };
		const result = humanize(pattern, config, trackMode);
		onApply(trackId, result);
	}, [trackId, timingJitter, velocityJitter, driftBias, trackMode, getPattern, onApply]);

	const handleReroll = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config: HumanizeConfig = { timingJitter, velocityJitter, driftBias, seed: Date.now() };
		const result = humanize(pattern, config, trackMode);
		onApply(trackId, result);
	}, [trackId, timingJitter, velocityJitter, driftBias, trackMode, getPattern, onApply]);

	const handleApplyVariation = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config: VariationConfig = { type: variationType, density, shiftAmount };
		const result = generateVariation(pattern, config, pattern.grid.length);
		onApply(trackId, result);
	}, [trackId, variationType, density, shiftAmount, getPattern, onApply]);

	const handleApplyVariationNewScene = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config: VariationConfig = { type: variationType, density, shiftAmount };
		const result = generateVariation(pattern, config, pattern.grid.length);
		onApplyToNewScene(trackId, result);
	}, [trackId, variationType, density, shiftAmount, getPattern, onApplyToNewScene]);

	if (!trackId) {
		return (
			<div className="p-3 text-[10px] text-text-muted text-center">
				Select a track to use fill tools
			</div>
		);
	}

	const templates = matchTemplates(trackNames);

	return (
		<div className="border-t border-border bg-card">
			{/* Tab bar */}
			<div className="flex border-b border-border px-2">
				<button className={tabClass(tab === "fills")} onClick={() => setTab("fills")}>Fills</button>
				<button className={tabClass(tab === "humanize")} onClick={() => setTab("humanize")}>Humanize</button>
				<button className={tabClass(tab === "variations")} onClick={() => setTab("variations")}>Variations</button>
				<div className="ml-auto text-[9px] text-text-muted self-center">{trackName}</div>
			</div>

			<div className="p-3 flex flex-wrap gap-4">
				{tab === "fills" && (
					<>
						<label className={sliderRow}>
							Type
							<select
								value={fillType}
								onChange={(e) => setFillType(e.target.value as FillConfig["type"])}
								className="bg-background border border-border rounded px-1 py-0.5 text-text-primary"
							>
								{FILL_TYPES.map((ft) => (
									<option key={ft.value} value={ft.value}>{ft.label}</option>
								))}
							</select>
						</label>
						<label className={sliderRow}>
							Length
							<select
								value={fillLength}
								onChange={(e) => setFillLength(Number(e.target.value) as 1 | 2 | 4)}
								className="bg-background border border-border rounded px-1 py-0.5 text-text-primary"
							>
								<option value={1}>1 beat</option>
								<option value={2}>2 beats</option>
								<option value={4}>4 beats</option>
							</select>
						</label>
						<label className={sliderRow}>
							Intensity {fillIntensity}%
							<input type="range" min={0} max={100} value={fillIntensity} onChange={(e) => setFillIntensity(Number(e.target.value))} className="w-20" />
						</label>
						<button className={btn} onClick={handlePreviewToggle}>
							{previewing ? "Stop Preview" : "Preview"}
						</button>
						<button className={btn} onClick={handleApplyFill}>Apply</button>
						{templates.length > 0 && (
							<span className="text-[9px] text-text-muted self-center">
								{templates.length} template{templates.length !== 1 ? "s" : ""} available
							</span>
						)}
					</>
				)}

				{tab === "humanize" && (
					<>
						<label className={sliderRow}>
							Timing {timingJitter}%
							<input type="range" min={0} max={100} value={timingJitter} onChange={(e) => setTimingJitter(Number(e.target.value))} className="w-20" />
						</label>
						<label className={sliderRow}>
							Velocity {velocityJitter}%
							<input type="range" min={0} max={100} value={velocityJitter} onChange={(e) => setVelocityJitter(Number(e.target.value))} className="w-20" />
						</label>
						<label className={sliderRow}>
							Drift {driftBias > 0 ? "+" : ""}{driftBias}
							<input type="range" min={-100} max={100} value={driftBias} onChange={(e) => setDriftBias(Number(e.target.value))} className="w-20" />
						</label>
						<button className={btn} onClick={handleApplyHumanize}>Apply</button>
						<button className={btn} onClick={handleReroll}>Re-roll</button>
					</>
				)}

				{tab === "variations" && (
					<>
						<label className={sliderRow}>
							Type
							<select
								value={variationType}
								onChange={(e) => setVariationType(e.target.value as VariationType)}
								className="bg-background border border-border rounded px-1 py-0.5 text-text-primary"
							>
								{VARIATION_TYPES.map((vt) => (
									<option key={vt.value} value={vt.value}>{vt.label}</option>
								))}
							</select>
						</label>
						{(variationType === "ghostNotes" || variationType === "stripDown") && (
							<label className={sliderRow}>
								Density {density}%
								<input type="range" min={0} max={100} value={density} onChange={(e) => setDensity(Number(e.target.value))} className="w-20" />
							</label>
						)}
						{variationType === "shift" && (
							<label className={sliderRow}>
								Shift
								<input type="number" min={1} max={15} value={shiftAmount} onChange={(e) => setShiftAmount(Number(e.target.value))} className="w-12 bg-background border border-border rounded px-1 py-0.5 text-text-primary" />
							</label>
						)}
						<button className={btn} onClick={handleApplyVariation}>Apply to Scene</button>
						<button className={btn} onClick={handleApplyVariationNewScene}>Apply to New Scene</button>
					</>
				)}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Wire FillPanel into BeatLabScreen**

Add a toggle button in the toolbar and render the panel. In `BeatLabScreen.tsx`:

```tsx
import { FillPanel } from "../components/beatlab/FillPanel";

const [showFillPanel, setShowFillPanel] = useState(false);

// Add a toolbar button near the undo/redo buttons:
<button
	onClick={() => setShowFillPanel((v) => !v)}
	className={`px-2 py-1 text-[10px] font-medium ${showFillPanel ? "text-accent bg-accent/10" : "text-text-muted"} hover:text-text-primary bg-card hover:bg-border rounded border border-border transition-colors`}
>
	♪ Fill Tools
</button>
```

Render the panel (just above or below the step sequencer area):
```tsx
{showFillPanel && (
	<FillPanel
		trackId={lab.selectedTrackId}
		trackName={lab.tracks.find((t) => t.config.id === lab.selectedTrackId)?.config.name ?? ""}
		trackMode={lab.tracks.find((t) => t.config.id === lab.selectedTrackId)?.config.mode ?? "rhythm"}
		trackNames={lab.tracks.map((t) => t.config.name)}
		getPattern={lab.getTrackPattern}
		onApply={(trackId, pattern) => lab.setTrackPattern(trackId, pattern)}
		onApplySilent={(trackId, pattern) => lab.setTrackPatternSilent(trackId, pattern)}
		onApplyToNewScene={(trackId, pattern) => {
			lab.duplicateScene(lab.activeSceneIndex);
			// Apply to newly created scene (next index)
			lab.setTrackPattern(trackId, pattern);
		}}
	/>
)}
```

- [ ] **Step 3: Run dev server and test end-to-end**

```bash
npm run dev
```

Verify:
1. Click "Fill Tools" button → panel appears
2. Select a drum track → Fills tab → choose Snare Roll → click Apply → last 4 steps filled
3. Ctrl+Z → fill reverted
4. Humanize tab → click Apply → velocities shifted
5. Variations tab → Halftime → Apply to Scene → every other hit removed
6. Apply to New Scene → new scene created with variation applied
7. Right-click track → context menu works in parallel with panel

- [ ] **Step 4: Run full test suite**

```bash
npx vitest run --reporter=verbose
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/beatlab/FillPanel.tsx src/screens/BeatLabScreen.tsx
git commit -m "feat: add FillPanel with fills, humanize, and variation tabs"
```

---

## Task 11: Integration verification

- [ ] **Step 1: Run full test suite**

```bash
npx vitest run --reporter=verbose
```

Expected: all tests pass.

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no type errors.

- [ ] **Step 3: Manual end-to-end test**

```bash
npm run dev
```

Test the following workflow:
1. Load a starter (e.g., Dark Trap)
2. Toggle a few steps manually → verify undo tooltip shows "Toggled step"
3. Ctrl+Z → step reverted, tooltip changes
4. Ctrl+Shift+Z → step re-applied
5. Right-click a track → Generate Fill > Buildup → last steps filled
6. Undo → fill reverted
7. Open Fill Panel → Humanize tab → Apply → velocities jittered
8. Undo → humanize reverted
9. Variations tab → Ghost Notes → Apply to New Scene → new scene with ghosts
10. Change BPM via slider → undo → BPM reverted
11. Add track → undo → track removed → redo → track re-added

- [ ] **Step 4: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix: integration fixes for fill generator and global undo"
```
