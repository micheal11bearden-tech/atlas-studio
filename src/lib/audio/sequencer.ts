import { getContext } from "./engine";
import { triggerSound, triggerSoundWithDuration } from "./drumSynth";
import type { PianoNote } from "./trackConfig";
import { tickToSeconds, PPQ } from "./ticks";

const TRACKS = 16;
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;

export type StepListener = (step: number) => void;

export class Sequencer {
	private _bpm = 128;
	private _swing = 50;
	private _steps = 16;
	private _kitIndex = 0;
	private _pattern: number[][] = [];
	private _notePattern: number[][] = [];
	private _pianoNotes: PianoNote[][] = Array.from({ length: TRACKS }, () => []);
	private _scheduledNoteIds: Set<string> = new Set();
	private _trackMuted: boolean[] = new Array(TRACKS).fill(false);
	private _playing = false;
	private _step = -1;
	private _nextTime = 0;
	private _timer: ReturnType<typeof setInterval> | null = null;
	private _listeners: StepListener[] = [];
	private _lastStepTime = 0;

	constructor() {
		this._pattern = Sequencer.emptyPattern(this._steps);
		this._notePattern = Sequencer.emptyPattern(this._steps);
	}

	static emptyPattern(steps: number): number[][] {
		return Array.from({ length: TRACKS }, () => new Array<number>(steps).fill(0));
	}

	// ── Properties ─────────────────────────────────────────

	get bpm() { return this._bpm; }
	set bpm(v: number) { this._bpm = Math.max(40, Math.min(300, v)); }

	get swing() { return this._swing; }
	set swing(v: number) { this._swing = Math.max(0, Math.min(100, v)); }

	get steps() { return this._steps; }
	set steps(v: number) {
		if (v !== 16 && v !== 32 && v !== 64) return;
		if (v === this._steps) return;
		const old = this._pattern;
		this._steps = v;
		this._pattern = Array.from({ length: TRACKS }, (_, t) => {
			const row = new Array<number>(v).fill(0);
			const src = old[t] ?? [];
			for (let s = 0; s < Math.min(v, src.length); s++) row[s] = src[s];
			return row;
		});
	}

	get kitIndex() { return this._kitIndex; }
	set kitIndex(v: number) { this._kitIndex = v; }

	get playing() { return this._playing; }
	get step() { return this._step; }
	get pattern() { return this._pattern; }

	// ── Listeners ──────────────────────────────────────────

	onStep(fn: StepListener): () => void {
		this._listeners.push(fn);
		return () => {
			this._listeners = this._listeners.filter((l) => l !== fn);
		};
	}

	// ── Pattern manipulation ───────────────────────────────

	setVelocity(track: number, step: number, velocity: number) {
		if (this._pattern[track]) {
			this._pattern[track][step] = Math.max(0, Math.min(127, velocity));
		}
	}

	toggle(track: number, step: number, defaultVelocity: number = 100) {
		if (!this._pattern[track]) return;
		this._pattern[track][step] = this._pattern[track][step] > 0 ? 0 : defaultVelocity;
	}

	setPattern(pattern: number[][]) {
		this._pattern = pattern;
		this._steps = pattern[0]?.length ?? 16;
	}

	setNotePattern(pattern: number[][]) {
		this._notePattern = pattern;
	}

	setPianoNotes(pianoNotes: PianoNote[][]) {
		this._pianoNotes = pianoNotes;
	}

	clear() {
		for (const row of this._pattern) row.fill(0);
	}

	clearTrack(track: number) {
		this._pattern[track]?.fill(0);
	}

	setTrackMuted(track: number, muted: boolean) {
		this._trackMuted[track] = muted;
	}

	// ── Transport ──────────────────────────────────────────

	play() {
		if (this._playing) return;
		const ctx = getContext();
		this._playing = true;
		this._step = 0;
		this._nextTime = ctx.currentTime + 0.05;
		this._scheduledNoteIds.clear();
		this._timer = setInterval(() => this.tick(), LOOKAHEAD_MS);
	}

	stop() {
		this._playing = false;
		this._step = -1;
		this._scheduledNoteIds.clear();
		if (this._timer !== null) {
			clearInterval(this._timer);
			this._timer = null;
		}
		this.emit(-1);
	}

	dispose() {
		this.stop();
		this._listeners = [];
	}

	getCurrentTickContinuous(): number {
		if (!this._playing || this._step < 0) return -1;
		const ctx = getContext();
		const ticksPerStep = (PPQ * 4) / this._steps;
		const stepDurationSec = (60 / this._bpm) / 4;
		const elapsed = Math.max(0, ctx.currentTime - this._lastStepTime);
		const fractionalSteps = elapsed / stepDurationSec;
		return (this._step + fractionalSteps) * ticksPerStep;
	}

	// ── Internal ───────────────────────────────────────────

	private tick() {
		const ctx = getContext();
		while (this._nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
			const step = this._step;
			for (let t = 0; t < TRACKS; t++) {
				if (this._trackMuted[t]) continue;
				const vel = this._pattern[t]?.[step] ?? 0;
				if (vel > 0) {
					const note = this._notePattern[t]?.[step] ?? 0;
					triggerSound(t, this._nextTime, vel / 127, this._kitIndex, note || undefined);
				}
			}
			// Schedule piano roll notes in the current lookahead window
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

			const delay = Math.max(0, (this._nextTime - ctx.currentTime) * 1000);
			setTimeout(() => this.emit(step), delay);
			this._lastStepTime = this._nextTime;
			this.advance();
		}
	}

	private advance() {
		const baseStep = (60 / this._bpm) / 4;
		const nextStep = (this._step + 1) % this._steps;

		// Swing: offset odd-numbered 16th notes
		let swingOffset = 0;
		if (nextStep % 2 === 1) {
			swingOffset = (this._swing - 50) / 50 * baseStep * 0.5;
		}

		this._nextTime += baseStep + swingOffset;
		this._step = nextStep;
	}

	private emit(step: number) {
		for (const fn of this._listeners) fn(step);
	}
}

let instance: Sequencer | null = null;

export function getSequencer(): Sequencer | null {
	return instance;
}

export function setSequencerInstance(seq: Sequencer): void {
	instance = seq;
}
