import { useState, useCallback, useRef, useEffect } from "react";
import type { PianoNote } from "../lib/audio/trackConfig";
import { PPQ, snapTick, type SnapValue } from "../lib/audio/ticks";

export interface MidiRecordState {
	armed: boolean;
	recording: boolean;
	overdub: boolean;
}

interface ActiveNote {
	pitch: number;
	velocity: number;
	startTick: number;
	startTime: number;
}

interface RecordCallbacks {
	getTrackMode: () => "rhythm" | "melody";
	getCurrentTick: () => number;
	getCurrentStep: () => number;
	getStepCount: () => number;
	isPlaying: () => boolean;
	onStepHit: (step: number, velocity: number) => void;
	onPianoNotesAdd: (notes: PianoNote[]) => void;
}

export function useMidiRecord(snap: SnapValue = "1/16") {
	const [armed, setArmed] = useState(false);
	const [recording, setRecording] = useState(false);
	const [overdub, setOverdub] = useState(true);

	const activeNotes = useRef<Map<number, ActiveNote>>(new Map());
	const pendingNotes = useRef<PianoNote[]>([]);
	const cbRef = useRef<RecordCallbacks | null>(null);
	const snapRef = useRef(snap);
	const noteCounter = useRef(0);

	useEffect(() => {
		snapRef.current = snap;
	}, [snap]);

	const setCallbacks = useCallback((cbs: RecordCallbacks) => {
		cbRef.current = cbs;
	}, []);

	const toggleArm = useCallback(() => {
		setArmed((v) => !v);
	}, []);

	const toggleOverdub = useCallback(() => {
		setOverdub((v) => !v);
	}, []);

	const startRecording = useCallback(() => {
		if (!armed) return;
		activeNotes.current.clear();
		pendingNotes.current = [];
		setRecording(true);
	}, [armed]);

	const stopRecording = useCallback((): PianoNote[] => {
		setRecording(false);
		const finalized = flushActiveNotes();
		const all = [...pendingNotes.current, ...finalized];
		pendingNotes.current = [];
		activeNotes.current.clear();
		return all;
	}, []);

	function flushActiveNotes(): PianoNote[] {
		const cb = cbRef.current;
		if (!cb) return [];
		const currentTick = cb.getCurrentTick();
		const result: PianoNote[] = [];
		for (const [_pitch, note] of activeNotes.current) {
			const dur = Math.max(PPQ / 8, currentTick - note.startTick);
			result.push(makePianoNote(note.pitch, note.startTick, dur, note.velocity));
		}
		activeNotes.current.clear();
		return result;
	}

	function makePianoNote(pitch: number, startTick: number, duration: number, velocity: number): PianoNote {
		const snapped = snapTick(startTick, snapRef.current);
		const minDur = snapRef.current === "none" ? 1 : PPQ / 8;
		return {
			id: `rec-${Date.now()}-${noteCounter.current++}`,
			pitch,
			start: Math.max(0, snapped),
			duration: Math.max(minDur, duration),
			velocity,
		};
	}

	const handleNoteOn = useCallback((note: number, velocity: number) => {
		const cb = cbRef.current;
		if (!cb || !cb.isPlaying()) return;

		const mode = cb.getTrackMode();
		if (mode === "rhythm") {
			const step = cb.getCurrentStep();
			if (step >= 0) {
				cb.onStepHit(step, velocity);
			}
		} else {
			const tick = cb.getCurrentTick();
			if (tick < 0) return;
			activeNotes.current.set(note, {
				pitch: note,
				velocity,
				startTick: tick,
				startTime: performance.now(),
			});
		}
	}, []);

	const handleNoteOff = useCallback((note: number) => {
		const cb = cbRef.current;
		if (!cb) return;

		const active = activeNotes.current.get(note);
		if (!active) return;
		activeNotes.current.delete(note);

		const tick = cb.getCurrentTick();
		const dur = Math.max(PPQ / 8, tick - active.startTick);
		const pianoNote = makePianoNote(active.pitch, active.startTick, dur, active.velocity);
		pendingNotes.current.push(pianoNote);
		cb.onPianoNotesAdd([pianoNote]);
	}, []);

	return {
		armed,
		recording,
		overdub,
		toggleArm,
		toggleOverdub,
		startRecording,
		stopRecording,
		handleNoteOn,
		handleNoteOff,
		setCallbacks,
	};
}
