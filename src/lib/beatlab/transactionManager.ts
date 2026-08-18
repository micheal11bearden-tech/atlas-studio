import { produceWithPatches, applyPatches, enableMapSet, enablePatches, type Patch, type Draft } from "immer";
import type { TrackState } from "../audio/trackConfig";
import type { Scene } from "./scenes";
import type { AutomationLane } from "../audio/automation";
import type { SendBusConfig } from "../audio/sendBus";

// Enable immer plugins required by this module
enablePatches();
enableMapSet();

// ── State shape ───────────────────────────────────────────────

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

// ── Internal transaction record ───────────────────────────────

interface Transaction {
	label: string;
	patches: Patch[];
	inversePatches: Patch[];
	timestamp: number;
}

// ── TransactionManager ────────────────────────────────────────

export class TransactionManager {
	private _state: BeatLabState;
	private _undoStack: Transaction[] = [];
	private _redoStack: Transaction[] = [];
	private readonly _maxDepth: number;
	private readonly _onChange: (state: BeatLabState) => void;

	constructor(
		initialState: BeatLabState,
		onChange: (state: BeatLabState) => void,
		maxDepth = 50,
	) {
		this._state = initialState;
		this._onChange = onChange;
		this._maxDepth = maxDepth;
	}

	// ── Accessors ─────────────────────────────────────────────

	get state(): BeatLabState {
		return this._state;
	}

	get canUndo(): boolean {
		return this._undoStack.length > 0;
	}

	get canRedo(): boolean {
		return this._redoStack.length > 0;
	}

	get undoLabel(): string | null {
		return this._undoStack.length > 0
			? this._undoStack[this._undoStack.length - 1]!.label
			: null;
	}

	get redoLabel(): string | null {
		return this._redoStack.length > 0
			? this._redoStack[this._redoStack.length - 1]!.label
			: null;
	}

	// ── Mutation ──────────────────────────────────────────────

	apply(label: string, mutationFn: (draft: Draft<BeatLabState>) => void): void {
		const [nextState, patches, inversePatches] = produceWithPatches(
			this._state,
			mutationFn,
		);

		// Skip if nothing changed
		if (patches.length === 0) return;

		const tx: Transaction = {
			label,
			patches,
			inversePatches,
			timestamp: Date.now(),
		};

		this._undoStack.push(tx);

		// Enforce max depth — drop oldest entry
		if (this._undoStack.length > this._maxDepth) {
			this._undoStack.shift();
		}

		// Clear redo stack on new action
		this._redoStack = [];

		this._state = nextState;
		this._onChange(this._state);
	}

	// ── Undo / Redo ───────────────────────────────────────────

	undo(): void {
		const tx = this._undoStack.pop();
		if (!tx) return;

		this._state = applyPatches(this._state, tx.inversePatches);
		this._redoStack.push(tx);
		this._onChange(this._state);
	}

	redo(): void {
		const tx = this._redoStack.pop();
		if (!tx) return;

		this._state = applyPatches(this._state, tx.patches);
		this._undoStack.push(tx);
		this._onChange(this._state);
	}

	// ── History management ────────────────────────────────────

	resetHistory(newState: BeatLabState): void {
		this._state = newState;
		this._undoStack = [];
		this._redoStack = [];
		// Intentionally does NOT call onChange
	}
}
