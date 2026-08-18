import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Sequencer, setSequencerInstance } from "../lib/audio/sequencer";
import { triggerSound, KITS } from "../lib/audio/drumSynth";
import {
	setTrackVolume as setEngineTrackVol,
	setTrackPan as setEngineTrackPan,
	setTrackMuted as setEngineTrackMuted,
	setMasterVolume,
	setTrackType as setEngineTrackType,
	setTrackSynthPatch,
	type TrackType,
} from "../lib/audio/engine";
import { DEFAULT_PATCH, type SynthPatch } from "../lib/audio/synth";
import { SYNTH_PRESETS } from "../lib/audio/synthPresets";
import { DEFAULT_TRACK_NOTES } from "../lib/audio/notes";

// Tracks 8-15 are melodic/harmonic (synth-driven)
const MELODIC_TRACKS: Set<number> = new Set([8, 9, 10, 11, 12, 13, 14, 15]);
import { ticksPerStep } from "../lib/audio/ticks";

// ── Types ──────────────────────────────────────────────────

const TRACKS = 16;
const MAX_UNDO = 50;

export interface TrackControl {
	volume: number;
	pan: number;
	muted: boolean;
	solo: boolean;
}

export interface PianoNote {
	id: string;
	pitch: number;
	start: number;
	duration: number;
	velocity: number;
	glide?: boolean;
}

export interface BeatPattern {
	id: string;
	name: string;
	steps: 16 | 32 | 64;
	grid: number[][];
	noteGrid: number[][];
	pianoNotes: PianoNote[][];
}

interface Snapshot {
	grid: number[][];
	noteGrid: number[][];
	pianoNotes: PianoNote[][];
	trackControls: TrackControl[];
}

function defaultTrackControls(): TrackControl[] {
	return Array.from({ length: TRACKS }, () => ({
		volume: 0.8,
		pan: 0,
		muted: false,
		solo: false,
	}));
}

function emptyGrid(steps: number): number[][] {
	return Array.from({ length: TRACKS }, () => new Array<number>(steps).fill(0));
}

function cloneGrid(g: number[][]): number[][] {
	return g.map((row) => [...row]);
}

function cloneControls(c: TrackControl[]): TrackControl[] {
	return c.map((t) => ({ ...t }));
}

function clonePianoNotes(pn: PianoNote[][]): PianoNote[][] {
	return pn.map((track) => track.map((n) => ({ ...n })));
}

/**
 * Create an empty note grid (16 tracks × steps).
 * Each cell is pre-filled with the default MIDI note for that track.
 */
function emptyNoteGrid(steps: number): number[][] {
	return Array.from({ length: TRACKS }, (_, t) =>
		new Array<number>(steps).fill(DEFAULT_TRACK_NOTES[t] ?? 60),
	);
}

let patternCounter = 1;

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

// ── Preset patterns ────────────────────────────────────────

function fourOnTheFloor(): number[][] {
	const g = emptyGrid(16);
	for (let s = 0; s < 16; s += 4) g[0][s] = 100;          // kick every beat
	for (let s = 4; s < 16; s += 8) g[1][s] = 90;           // snare on 2 & 4
	for (let s = 0; s < 16; s += 2) g[2][s] = 70 + (s % 4 === 0 ? 20 : 0); // hats
	g[3][4] = 80; g[3][12] = 80;                              // clap on 2 & 4
	return g;
}

function trapBeat(): number[][] {
	const g = emptyGrid(16);
	g[0][0] = 110; g[0][6] = 90; g[0][10] = 100;             // kick pattern
	g[1][4] = 100; g[1][12] = 100;                            // snare 2 & 4
	for (let s = 0; s < 16; s++) g[2][s] = 60 + Math.floor(Math.random() * 30); // hi-hat rolls
	g[3][4] = 85; g[3][12] = 85;                              // clap
	g[8][0] = 90; g[8][6] = 70; g[8][10] = 80;               // bass follows kick
	return g;
}

function boomBap(): number[][] {
	const g = emptyGrid(16);
	g[0][0] = 100; g[0][5] = 80; g[0][10] = 95;              // kick
	g[1][4] = 100; g[1][12] = 95;                             // snare
	g[2][0] = 80; g[2][2] = 60; g[2][4] = 80; g[2][6] = 60;
	g[2][8] = 80; g[2][10] = 60; g[2][12] = 80; g[2][14] = 60; // hats
	return g;
}

function reggaeton(): number[][] {
	const g = emptyGrid(16);
	g[0][0] = 100; g[0][6] = 85; g[0][12] = 90;
	g[1][3] = 95; g[1][7] = 85; g[1][11] = 95; g[1][15] = 80;
	for (let s = 0; s < 16; s += 2) g[2][s] = 70;
	g[3][3] = 90; g[3][11] = 90;
	return g;
}

export const PRESETS: { name: string; factory: () => number[][] }[] = [
	{ name: "4 on the Floor", factory: fourOnTheFloor },
	{ name: "Trap", factory: trapBeat },
	{ name: "Boom Bap", factory: boomBap },
	{ name: "Reggaeton", factory: reggaeton },
];

// ── Hook ───────────────────────────────────────────────────

export function useBeatLab() {
	const seqRef = useRef<Sequencer | null>(null);

	const [playing, setPlaying] = useState(false);
	const [currentStep, setCurrentStep] = useState(-1);
	const [bpm, setBpmState] = useState(128);
	const [swing, setSwingState] = useState(50);
	const [kitIndex, setKitIndexState] = useState(0);
	const [masterVol, setMasterVolState] = useState(0.8);

	const [patterns, setPatterns] = useState<BeatPattern[]>(() => [createPattern("Pattern 1")]);
	const [activePatternIndex, setActivePatternIndex] = useState(0);
	const [trackControls, setTrackControls] = useState<TrackControl[]>(defaultTrackControls);

	const [clipboard, setClipboard] = useState<number[] | null>(null);

	const [selectedTrack, setSelectedTrack] = useState(0);
	const [centerView, setCenterView] = useState<"auto" | "steps" | "pianoroll">("auto");

	const [trackTypes, setTrackTypes] = useState<TrackType[]>(() =>
		Array.from({ length: TRACKS }, (_, i) => (i >= 8 ? "melodic" : "drum") as TrackType),
	);
	const [trackPatches, setTrackPatches] = useState<SynthPatch[]>(() =>
		Array.from({ length: TRACKS }, () => ({ ...DEFAULT_PATCH })),
	);

	const undoStack = useRef<Snapshot[]>([]);
	const redoStack = useRef<Snapshot[]>([]);
	const [undoCount, setUndoCount] = useState(0);
	const [redoCount, setRedoCount] = useState(0);

	const activePattern = patterns[activePatternIndex] ?? patterns[0];
	const grid = activePattern.grid;
	const noteGrid = activePattern.noteGrid ?? emptyNoteGrid(activePattern.steps);
	const stepCount = activePattern.steps;

	const pianoNotes = useMemo(() => {
		const raw = activePattern.pianoNotes;
		if (raw && raw.some((track) => track.length > 0)) return raw;
		const ng = activePattern.noteGrid ?? emptyNoteGrid(activePattern.steps);
		const g = activePattern.grid;
		const hasMelodicData = Array.from(MELODIC_TRACKS).some(
			(t) => g[t]?.some((v) => v > 0),
		);
		if (!hasMelodicData) return raw ?? Array.from({ length: TRACKS }, () => [] as PianoNote[]);
		return migrateNoteGrid(ng, g, activePattern.steps);
	}, [activePattern]);

	// ── Sequencer lifecycle ────────────────────────────────

	useEffect(() => {
		const seq = new Sequencer();
		seqRef.current = seq;
		setSequencerInstance(seq);
		const unsub = seq.onStep((step) => setCurrentStep(step));
		return () => {
			unsub();
			seq.dispose();
			seqRef.current = null;
		};
	}, []);

	// Sync sequencer state on changes
	useEffect(() => {
		const seq = seqRef.current;
		if (!seq) return;
		seq.bpm = bpm;
		seq.swing = swing;
		seq.kitIndex = kitIndex;
		seq.setPattern(cloneGrid(grid));
		seq.setNotePattern(cloneGrid(noteGrid));
		seq.setPianoNotes(pianoNotes);
	}, [bpm, swing, kitIndex, grid, noteGrid, pianoNotes]);

	// Sync track mute/solo to engine
	useEffect(() => {
		const anySolo = trackControls.some((t) => t.solo);
		for (let i = 0; i < TRACKS; i++) {
			const tc = trackControls[i];
			const effectiveMute = tc.muted || (anySolo && !tc.solo);
			setEngineTrackVol(i, tc.volume);
			setEngineTrackPan(i, tc.pan);
			setEngineTrackMuted(i, effectiveMute);
			seqRef.current?.setTrackMuted(i, effectiveMute);
		}
	}, [trackControls]);

	useEffect(() => {
		setMasterVolume(masterVol);
	}, [masterVol]);

	// ── Undo/redo ──────────────────────────────────────────

	const pushUndo = useCallback(() => {
		undoStack.current.push({
			grid: cloneGrid(grid),
			noteGrid: cloneGrid(noteGrid),
			pianoNotes: clonePianoNotes(pianoNotes),
			trackControls: cloneControls(trackControls),
		});
		if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
		redoStack.current = [];
		setUndoCount(undoStack.current.length);
		setRedoCount(0);
	}, [grid, noteGrid, pianoNotes, trackControls]);

	const undo = useCallback(() => {
		const snap = undoStack.current.pop();
		if (!snap) return;
		redoStack.current.push({
			grid: cloneGrid(grid),
			noteGrid: cloneGrid(noteGrid),
			pianoNotes: clonePianoNotes(pianoNotes),
			trackControls: cloneControls(trackControls),
		});
		setPatterns((prev) => {
			const next = [...prev];
			next[activePatternIndex] = {
				...next[activePatternIndex],
				grid: snap.grid,
				noteGrid: snap.noteGrid,
				pianoNotes: snap.pianoNotes,
			};
			return next;
		});
		setTrackControls(snap.trackControls);
		setUndoCount(undoStack.current.length);
		setRedoCount(redoStack.current.length);
	}, [grid, noteGrid, pianoNotes, trackControls, activePatternIndex]);

	const redo = useCallback(() => {
		const snap = redoStack.current.pop();
		if (!snap) return;
		undoStack.current.push({
			grid: cloneGrid(grid),
			noteGrid: cloneGrid(noteGrid),
			pianoNotes: clonePianoNotes(pianoNotes),
			trackControls: cloneControls(trackControls),
		});
		setPatterns((prev) => {
			const next = [...prev];
			next[activePatternIndex] = {
				...next[activePatternIndex],
				grid: snap.grid,
				noteGrid: snap.noteGrid,
				pianoNotes: snap.pianoNotes,
			};
			return next;
		});
		setTrackControls(snap.trackControls);
		setUndoCount(undoStack.current.length);
		setRedoCount(redoStack.current.length);
	}, [grid, noteGrid, pianoNotes, trackControls, activePatternIndex]);

	const canUndo = undoCount > 0;
	const canRedo = redoCount > 0;

	// ── Transport ──────────────────────────────────────────

	const play = useCallback(() => {
		seqRef.current?.play();
		setPlaying(true);
	}, []);

	const stop = useCallback(() => {
		seqRef.current?.stop();
		setPlaying(false);
		setCurrentStep(-1);
	}, []);

	// ── BPM / Swing / Kit / Master ─────────────────────────

	const setBpm = useCallback((v: number) => {
		const clamped = Math.max(40, Math.min(300, v));
		setBpmState(clamped);
	}, []);

	const setSwing = useCallback((v: number) => {
		setSwingState(Math.max(0, Math.min(100, v)));
	}, []);

	const setKitIndex = useCallback((v: number) => {
		if (v >= 0 && v < KITS.length) setKitIndexState(v);
	}, []);

	const setMasterVol = useCallback((v: number) => {
		setMasterVolState(Math.max(0, Math.min(1, v)));
	}, []);

	// ── Step manipulation ──────────────────────────────────

	const toggleStep = useCallback((track: number, step: number) => {
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = { ...next[activePatternIndex] };
			pat.grid = cloneGrid(pat.grid);
			pat.grid[track][step] = pat.grid[track][step] > 0 ? 0 : 100;
			next[activePatternIndex] = pat;
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	const setVelocity = useCallback((track: number, step: number, velocity: number) => {
		setPatterns((prev) => {
			const next = [...prev];
			const pat = { ...next[activePatternIndex] };
			pat.grid = cloneGrid(pat.grid);
			pat.grid[track][step] = Math.max(0, Math.min(127, velocity));
			next[activePatternIndex] = pat;
			return next;
		});
	}, [activePatternIndex]);

	const setNote = useCallback((track: number, step: number, note: number) => {
		if (!MELODIC_TRACKS.has(track)) return;
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = { ...next[activePatternIndex] };
			pat.noteGrid = cloneGrid(pat.noteGrid ?? emptyNoteGrid(pat.steps));
			pat.noteGrid[track][step] = Math.max(0, Math.min(127, note));
			next[activePatternIndex] = pat;
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	const clearPattern = useCallback(() => {
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = next[activePatternIndex];
			next[activePatternIndex] = {
				...pat,
				grid: emptyGrid(pat.steps),
				noteGrid: emptyNoteGrid(pat.steps),
				pianoNotes: Array.from({ length: TRACKS }, () => [] as PianoNote[]),
			};
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	const clearTrack = useCallback((track: number) => {
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = { ...next[activePatternIndex] };
			pat.grid = cloneGrid(pat.grid);
			pat.grid[track] = new Array(pat.steps).fill(0);
			pat.noteGrid = cloneGrid(pat.noteGrid ?? emptyNoteGrid(pat.steps));
			pat.noteGrid[track] = new Array(pat.steps).fill(DEFAULT_TRACK_NOTES[track] ?? 60);
			pat.pianoNotes = pat.pianoNotes.map((arr, i) =>
				i === track ? [] : arr,
			);
			next[activePatternIndex] = pat;
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	// ── Track controls ─────────────────────────────────────

	const setVolume = useCallback((track: number, vol: number) => {
		setTrackControls((prev) => {
			const next = [...prev];
			next[track] = { ...next[track], volume: Math.max(0, Math.min(1, vol)) };
			return next;
		});
	}, []);

	const setPan = useCallback((track: number, pan: number) => {
		setTrackControls((prev) => {
			const next = [...prev];
			next[track] = { ...next[track], pan: Math.max(-1, Math.min(1, pan)) };
			return next;
		});
	}, []);

	const toggleMute = useCallback((track: number) => {
		setTrackControls((prev) => {
			const next = [...prev];
			next[track] = { ...next[track], muted: !next[track].muted };
			return next;
		});
	}, []);

	const toggleSolo = useCallback((track: number) => {
		setTrackControls((prev) => {
			const next = [...prev];
			next[track] = { ...next[track], solo: !next[track].solo };
			return next;
		});
	}, []);

	// ── Pad hit ────────────────────────────────────────────

	const hitPad = useCallback((track: number) => {
		triggerSound(track, undefined, 1, kitIndex);
	}, [kitIndex]);

	// ── Copy/paste track ───────────────────────────────────

	const copyTrack = useCallback((track: number) => {
		setClipboard([...grid[track]]);
	}, [grid]);

	const pasteTrack = useCallback((track: number) => {
		if (!clipboard) return;
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = { ...next[activePatternIndex] };
			pat.grid = cloneGrid(pat.grid);
			const row = new Array(pat.steps).fill(0);
			for (let s = 0; s < Math.min(clipboard.length, pat.steps); s++) {
				row[s] = clipboard[s];
			}
			pat.grid[track] = row;
			next[activePatternIndex] = pat;
			return next;
		});
	}, [clipboard, activePatternIndex, pushUndo]);

	// ── Pattern bank ───────────────────────────────────────

	const addPattern = useCallback((name?: string) => {
		const newPat = createPattern(name ?? `Pattern ${patterns.length + 1}`);
		setPatterns((prev) => [...prev, newPat]);
		setActivePatternIndex(patterns.length);
	}, [patterns.length]);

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

	const deletePattern = useCallback((index: number) => {
		if (patterns.length <= 1) return;
		setPatterns((prev) => prev.filter((_, i) => i !== index));
		if (index < activePatternIndex) {
			setActivePatternIndex(activePatternIndex - 1);
		} else if (activePatternIndex >= patterns.length - 1) {
			setActivePatternIndex(Math.max(0, patterns.length - 2));
		}
	}, [patterns.length, activePatternIndex]);

	const selectPattern = useCallback((index: number) => {
		if (index >= 0 && index < patterns.length) {
			if (playing) {
				seqRef.current?.stop();
				setActivePatternIndex(index);
				setTimeout(() => seqRef.current?.play(), 50);
			} else {
				setActivePatternIndex(index);
			}
		}
	}, [patterns.length, playing]);

	const renamePattern = useCallback((index: number, name: string) => {
		setPatterns((prev) => {
			const next = [...prev];
			next[index] = { ...next[index], name };
			return next;
		});
	}, []);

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

	const setStepCount = useCallback((steps: 16 | 32 | 64) => {
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = next[activePatternIndex];
			const newGrid = Array.from({ length: TRACKS }, (_, t) => {
				const row = new Array(steps).fill(0);
				const src = pat.grid[t] ?? [];
				for (let s = 0; s < Math.min(steps, src.length); s++) row[s] = src[s];
				return row;
			});
			const existingNoteGrid = pat.noteGrid ?? emptyNoteGrid(pat.steps);
			const newNoteGrid = Array.from({ length: TRACKS }, (_, t) => {
				const defaultNote = DEFAULT_TRACK_NOTES[t] ?? 60;
				const row = new Array(steps).fill(defaultNote);
				const src = existingNoteGrid[t] ?? [];
				for (let s = 0; s < Math.min(steps, src.length); s++) row[s] = src[s];
				return row;
			});
			next[activePatternIndex] = { ...pat, steps, grid: newGrid, noteGrid: newNoteGrid };
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	// ── Presets ─────────────────────────────────────────────

	const loadPreset = useCallback((presetIndex: number) => {
		const preset = PRESETS[presetIndex];
		if (!preset) return;
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			next[activePatternIndex] = {
				...next[activePatternIndex],
				steps: 16,
				grid: preset.factory(),
				noteGrid: emptyNoteGrid(16),
				pianoNotes: Array.from({ length: TRACKS }, () => [] as PianoNote[]),
			};
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	const applyGrid = useCallback((newGrid: number[][]) => {
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = next[activePatternIndex];
			const clamped = newGrid.slice(0, TRACKS).map((row) =>
				row.slice(0, pat.steps).map((v) => Math.max(0, Math.min(127, Math.round(v)))),
			);
			while (clamped.length < TRACKS) clamped.push(new Array(pat.steps).fill(0));
			next[activePatternIndex] = { ...pat, grid: clamped };
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	const applyGridAndNotes = useCallback((newGrid: number[][], newNoteGrid: number[][]) => {
		pushUndo();
		setPatterns((prev) => {
			const next = [...prev];
			const pat = next[activePatternIndex];
			const clampedGrid = newGrid.slice(0, TRACKS).map((row) =>
				row.slice(0, pat.steps).map((v) => Math.max(0, Math.min(127, Math.round(v)))),
			);
			while (clampedGrid.length < TRACKS) clampedGrid.push(new Array(pat.steps).fill(0));
			const clampedNotes = newNoteGrid.slice(0, TRACKS).map((row, t) =>
				row.slice(0, pat.steps).map((v) => Math.max(0, Math.min(127, Math.round(v || DEFAULT_TRACK_NOTES[t] || 60)))),
			);
			while (clampedNotes.length < TRACKS) clampedNotes.push(new Array(pat.steps).fill(60));
			next[activePatternIndex] = { ...pat, grid: clampedGrid, noteGrid: clampedNotes };
			return next;
		});
	}, [activePatternIndex, pushUndo]);

	// ── Bounce data for Splice Lab ─────────────────────────

	const getBounceData = useCallback(() => {
		const boolPattern = grid.map((row) => row.map((v) => v > 0));
		return { bpm, pattern: boolPattern };
	}, [bpm, grid]);

	// ── Track type + synth patch ───────────────────────────

	const setTrackType = useCallback((track: number, type: TrackType) => {
		setTrackTypes((prev) => {
			const next = [...prev];
			next[track] = type;
			return next;
		});
		setEngineTrackType(track, type);
	}, []);

	const setTrackPatch = useCallback((track: number, patch: SynthPatch) => {
		setTrackPatches((prev) => {
			const next = [...prev];
			next[track] = patch;
			return next;
		});
		setTrackSynthPatch(track, patch);
	}, []);

	const selectPresetForTrack = useCallback((track: number, presetName: string) => {
		const preset = SYNTH_PRESETS.find((p) => p.name === presetName);
		if (preset) setTrackPatch(track, { ...preset });
	}, [setTrackPatch]);

	// ── Active pads (for visual feedback) ──────────────────

	const activePads = useMemo(() => {
		if (currentStep < 0) return new Set<number>();
		const s = new Set<number>();
		for (let t = 0; t < TRACKS; t++) {
			if (grid[t]?.[currentStep] > 0) s.add(t);
		}
		return s;
	}, [currentStep, grid]);

	return {
		// State
		playing,
		currentStep,
		bpm,
		swing,
		kitIndex,
		masterVol,
		patterns,
		activePatternIndex,
		activePattern,
		grid,
		noteGrid,
		stepCount,
		trackControls,
		activePads,
		clipboard,
		canUndo,
		canRedo,

		// Transport
		play,
		stop,

		// Controls
		setBpm,
		setSwing,
		setKitIndex,
		setMasterVol,

		// Steps
		toggleStep,
		setVelocity,
		setNote,
		clearPattern,
		clearTrack,

		// Track mixer
		setVolume,
		setPan,
		toggleMute,
		toggleSolo,

		// Pads
		hitPad,

		// Copy/paste
		copyTrack,
		pasteTrack,

		// Pattern bank
		addPattern,
		duplicatePattern,
		deletePattern,
		selectPattern,
		renamePattern,
		setStepCount,

		// Presets
		loadPreset,

		// Undo/redo
		undo,
		redo,

		// Export
		getBounceData,

		// Piano roll data
		pianoNotes,
		setPianoNotes,
		selectedTrack,
		setSelectedTrack,
		centerView,
		setCenterView,

		// Synth engine
		trackTypes,
		trackPatches,
		setTrackType,
		setTrackPatch,
		selectPresetForTrack,

		// AI integration
		applyGrid,
		applyGridAndNotes,
	};
}
