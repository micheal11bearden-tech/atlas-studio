import type { Scene } from "../beatlab/scenes";
import { type AutomationLane, getValueAtTick } from "./automation";

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;
const PPQ = 480;

function tickToSeconds(ticks: number, bpm: number): number {
	return (ticks / PPQ) * (60 / bpm);
}

export type StepListener = (step: number) => void;
export type TriggerFn = (trackId: string, time: number, velocity: number, note?: number, duration?: number) => void;
export type AutomationApplyFn = (trackId: string, target: string, value: number, time: number) => void;
export type BlockChangeListener = (blockIndex: number) => void;

export interface ArrangementBlock {
	sceneId: string;
	bars: number;
}

export interface ClipState {
	playing: string | null;
	queued: string | null;
}

export type ClipStateListener = (states: Map<string, ClipState>) => void;

export class SequencerV2 {
	private _bpm = 128;
	private _swing = 50;
	private _scene: Scene | null = null;
	private _mutedTracks: Set<string> = new Set();
	private _melodyTracks: Set<string> = new Set();
	private _scheduledNoteIds: Set<string> = new Set();
	private _playing = false;
	private _step = -1;
	private _nextTime = 0;
	private _timer: ReturnType<typeof setInterval> | null = null;
	private _listeners: StepListener[] = [];
	private _lastStepTime = 0;
	private _triggerFn: TriggerFn | null = null;
	private _automationFn: AutomationApplyFn | null = null;
	private _automationLanes: AutomationLane[] = [];
	private _ctx: AudioContext | null = null;

	// Arrangement playback
	private _arrangementMode = false;
	private _arrangementBlocks: ArrangementBlock[] = [];
	private _arrangementScenes: Map<string, Scene> = new Map();
	private _blockIndex = 0;
	private _barCount = 0;
	private _blockChangeListeners: BlockChangeListener[] = [];

	// Clip launching
	private _clipMode = false;
	private _clipMap: Map<string, Scene> = new Map();
	private _queuedClips: Map<string, Scene | "stop"> = new Map();
	private _clipStateListeners: ClipStateListener[] = [];

	get bpm() { return this._bpm; }
	set bpm(v: number) { this._bpm = Math.max(40, Math.min(300, v)); }

	get swing() { return this._swing; }
	set swing(v: number) { this._swing = Math.max(0, Math.min(100, v)); }

	get steps(): number { return this._scene?.steps ?? 16; }
	get playing() { return this._playing; }
	get step() { return this._step; }

	setContext(ctx: AudioContext): void {
		this._ctx = ctx;
	}

	setTriggerFn(fn: TriggerFn): void {
		this._triggerFn = fn;
	}

	setScene(scene: Scene): void {
		this._scene = scene;
	}

	setMutedTracks(muted: Set<string>): void {
		this._mutedTracks = muted;
	}

	setMelodyTracks(melody: Set<string>): void {
		this._melodyTracks = melody;
	}

	isTrackMuted(trackId: string): boolean {
		return this._mutedTracks.has(trackId);
	}

	setAutomationFn(fn: AutomationApplyFn): void {
		this._automationFn = fn;
	}

	setAutomationLanes(lanes: AutomationLane[]): void {
		this._automationLanes = lanes;
	}

	// ── Arrangement mode ─────────────────────────────────

	setArrangementMode(enabled: boolean): void {
		this._arrangementMode = enabled;
	}

	setArrangement(blocks: ArrangementBlock[], scenes: Scene[]): void {
		this._arrangementBlocks = blocks;
		this._arrangementScenes = new Map(scenes.map((s) => [s.id, s]));
		this._blockIndex = 0;
		this._barCount = 0;
	}

	get arrangementMode() { return this._arrangementMode; }
	get blockIndex() { return this._blockIndex; }

	onBlockChange(fn: BlockChangeListener): () => void {
		this._blockChangeListeners.push(fn);
		return () => {
			this._blockChangeListeners = this._blockChangeListeners.filter((l) => l !== fn);
		};
	}

	private emitBlockChange(index: number): void {
		for (const fn of this._blockChangeListeners) fn(index);
	}

	// ── Clip launching ───────────────────────────────────

	get clipMode() { return this._clipMode; }

	launchClip(trackId: string, scene: Scene): void {
		this._clipMode = true;
		this._queuedClips.set(trackId, scene);
		if (!this._playing) {
			this._clipMap.set(trackId, scene);
			this._queuedClips.delete(trackId);
		}
		this.emitClipState();
	}

	launchScene(scene: Scene, trackIds: string[]): void {
		this._clipMode = true;
		for (const id of trackIds) {
			this._queuedClips.set(id, scene);
			if (!this._playing) {
				this._clipMap.set(id, scene);
				this._queuedClips.delete(id);
			}
		}
		this.emitClipState();
	}

	stopClip(trackId: string): void {
		if (!this._clipMode) return;
		this._queuedClips.set(trackId, "stop");
		if (!this._playing) {
			this._clipMap.delete(trackId);
			this._queuedClips.delete(trackId);
		}
		this.emitClipState();
	}

	stopAllClips(): void {
		this._clipMode = false;
		this._clipMap.clear();
		this._queuedClips.clear();
		this.emitClipState();
	}

	getClipStates(): Map<string, ClipState> {
		const states = new Map<string, ClipState>();
		const allTrackIds = new Set([...this._clipMap.keys(), ...this._queuedClips.keys()]);
		for (const id of allTrackIds) {
			const queued = this._queuedClips.get(id);
			states.set(id, {
				playing: this._clipMap.has(id) ? (this._clipMap.get(id)!.id) : null,
				queued: queued === "stop" ? "__stop__" : queued ? queued.id : null,
			});
		}
		return states;
	}

	onClipState(fn: ClipStateListener): () => void {
		this._clipStateListeners.push(fn);
		return () => {
			this._clipStateListeners = this._clipStateListeners.filter((l) => l !== fn);
		};
	}

	private emitClipState(): void {
		const states = this.getClipStates();
		for (const fn of this._clipStateListeners) fn(states);
	}

	private promoteQueuedClips(): void {
		if (this._queuedClips.size === 0) return;
		for (const [trackId, target] of this._queuedClips) {
			if (target === "stop") {
				this._clipMap.delete(trackId);
			} else {
				this._clipMap.set(trackId, target);
			}
		}
		this._queuedClips.clear();
		if (this._clipMap.size === 0) this._clipMode = false;
		this.emitClipState();
	}

	onStep(fn: StepListener): () => void {
		this._listeners.push(fn);
		return () => {
			this._listeners = this._listeners.filter((l) => l !== fn);
		};
	}

	play(): void {
		if (this._playing || !this._ctx) return;
		this._playing = true;
		this._step = 0;
		this._nextTime = this._ctx.currentTime + 0.05;
		this._scheduledNoteIds.clear();

		if (this._arrangementMode && this._arrangementBlocks.length > 0) {
			this._blockIndex = 0;
			this._barCount = 0;
			const block = this._arrangementBlocks[0];
			const scene = this._arrangementScenes.get(block.sceneId);
			if (scene) this._scene = scene;
			this.emitBlockChange(0);
		}

		this._timer = setInterval(() => this.tick(), LOOKAHEAD_MS);
	}

	stop(): void {
		this._playing = false;
		this._step = -1;
		this._scheduledNoteIds.clear();
		this._arrangementMode = false;
		this._queuedClips.clear();
		if (this._timer !== null) {
			clearInterval(this._timer);
			this._timer = null;
		}
		this.emit(-1);
		if (this._clipMode) this.emitClipState();
	}

	dispose(): void {
		this.stop();
		this._listeners = [];
	}

	getCurrentTickContinuous(): number {
		if (!this._playing || this._step < 0 || !this._ctx) return -1;
		const steps = this.steps;
		const ticksPerStepVal = (PPQ * 4) / steps;
		const stepDurationSec = (60 / this._bpm) / 4;
		const elapsed = Math.max(0, this._ctx.currentTime - this._lastStepTime);
		const fractionalSteps = elapsed / stepDurationSec;
		return (this._step + fractionalSteps) * ticksPerStepVal;
	}

	private getTrackEntries(): Iterable<[string, import("./trackConfig").TrackPatternData]> {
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

	private tick(): void {
		if (!this._ctx || (!this._scene && !this._clipMode)) return;
		const ctx = this._ctx;

		while (this._nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
			const step = this._step;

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

			const bpmNow = this._bpm;
			for (const [trackId, trackData] of this.getTrackEntries()) {
				if (this._mutedTracks.has(trackId)) continue;
				for (const note of trackData.pianoNotes) {
					if (this._scheduledNoteIds.has(note.id)) continue;
					const noteTimeSec = tickToSeconds(note.start, bpmNow);
					const patternStartTime = this._nextTime - (this._step * (60 / bpmNow) / 4);
					const absTime = patternStartTime + noteTimeSec;
					if (absTime >= ctx.currentTime && absTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
						const durSec = tickToSeconds(note.duration, bpmNow);
						this._triggerFn?.(trackId, absTime, note.velocity / 127, note.pitch, durSec);
						this._scheduledNoteIds.add(note.id);
					}
				}
			}

			// Apply automation at this step's tick
			if (this._automationFn && this._automationLanes.length > 0) {
				const ticksPerStep = (PPQ * 4) / this.steps;
				const currentTick = step * ticksPerStep;
				for (const lane of this._automationLanes) {
					if (!lane.enabled) continue;
					const val = getValueAtTick(lane, currentTick);
					if (val !== null) {
						this._automationFn(lane.trackId, lane.target, val, this._nextTime);
					}
				}
			}

			const delay = Math.max(0, (this._nextTime - ctx.currentTime) * 1000);
			setTimeout(() => this.emit(step), delay);
			this._lastStepTime = this._nextTime;
			this.advance();
		}
	}

	private advance(): void {
		const baseStep = (60 / this._bpm) / 4;
		const steps = this.steps;
		const nextStep = (this._step + 1) % steps;

		let swingOffset = 0;
		if (nextStep % 2 === 1) {
			swingOffset = (this._swing - 50) / 50 * baseStep * 0.5;
		}

		this._nextTime += baseStep + swingOffset;
		this._step = nextStep;

		if (this._step === 0) {
			this._scheduledNoteIds.clear();

			if (this._clipMode) {
				this.promoteQueuedClips();
			}

			if (this._arrangementMode && this._arrangementBlocks.length > 0) {
				this._barCount++;
				const currentBlock = this._arrangementBlocks[this._blockIndex];
				if (currentBlock && this._barCount >= currentBlock.bars) {
					this._barCount = 0;
					this._blockIndex++;
					if (this._blockIndex >= this._arrangementBlocks.length) {
						this.stop();
						return;
					}
					const nextBlock = this._arrangementBlocks[this._blockIndex];
					const scene = this._arrangementScenes.get(nextBlock.sceneId);
					if (scene) this._scene = scene;
					this.emitBlockChange(this._blockIndex);
				}
			}
		}
	}

	private emit(step: number): void {
		for (const fn of this._listeners) fn(step);
	}
}

// ── Singleton ──────────────────────────────────────────────

let instance: SequencerV2 | null = null;

export function getSequencer(): SequencerV2 | null {
	return instance;
}

export function setSequencerInstance(seq: SequencerV2): void {
	instance = seq;
}
