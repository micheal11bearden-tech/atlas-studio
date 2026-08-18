import { useState, useRef, useCallback, useEffect } from "react";
import {
	type TrackState,
	type TrackPatternData,
	type TrackMode,
	type TrackSource,
	type PianoNote,
	type CreateTrackOptions,
	createTrackState,
	createTrackPatternData,
	resetColorIndex,
} from "../lib/audio/trackConfig";
import {
	type Scene,
	createScene,
	duplicateScene as duplicateSceneFn,
	getTrackData,
} from "../lib/beatlab/scenes";
import { AudioEngine } from "../lib/audio/audioEngine";
import { SequencerV2, setSequencerInstance, type ClipState } from "../lib/audio/sequencerV2";
import { getPresetByName, getPresetsByCategory } from "../lib/audio/samplePresets";
import { type BeatStarter, loadStarter as loadStarterFn } from "../lib/beatlab/starters";
import { SynthEngine, DEFAULT_PATCH } from "../lib/audio/synth";
import { SoundFontPlayer } from "../lib/audio/soundfont";
import { type SendBusConfig, createBusConfig } from "../lib/audio/sendBus";
import type { SamplerConfig } from "../lib/audio/sampler";
import { type EffectType, defaultParams as defaultEffectParams } from "../lib/audio/effects";
import {
	type AutomationLane,
	type AutomationTarget,
	type AutomationBreakpoint,
	createAutomationLane,
	addBreakpoint as addAutoBp,
	removeBreakpoint as removeAutoBp,
	moveBreakpoint as moveAutoBp,
} from "../lib/audio/automation";
import { TransactionManager, type BeatLabState } from "../lib/beatlab/transactionManager";

// ── Public interface ──────────────────────────────────────

export interface UseBeatLabV2 {
	// Track state
	tracks: TrackState[];
	selectedTrackId: string | null;
	selectTrack: (trackId: string) => void;

	// Track manipulation
	addTrack: (opts: CreateTrackOptions) => void;
	removeTrack: (trackId: string) => void;
	reorderTracks: (fromIndex: number, toIndex: number) => void;
	setTrackSource: (trackId: string, source: TrackSource) => void;
	setTrackMode: (trackId: string, mode: TrackMode) => void;
	setTrackSynthPatch: (trackId: string, patch: import("../lib/audio/synth").SynthPatch) => void;
	updateTrackSynthPatch: (trackId: string, patch: import("../lib/audio/synth").SynthPatch) => void;
	setSamplerConfig: (trackId: string, config: import("../lib/audio/sampler").SamplerConfig) => void;
	autoSliceSampler: (trackId: string, count: number) => void;
	transientSliceSampler: (trackId: string) => void;
	loadSampleForTrack: (trackId: string, source: File | string, name?: string, category?: string) => Promise<void>;
	setTrackName: (trackId: string, name: string) => void;
	setTrackVolume: (trackId: string, vol: number) => void;
	setTrackPan: (trackId: string, pan: number) => void;
	toggleTrackMute: (trackId: string) => void;
	toggleTrackSolo: (trackId: string) => void;

	// Pattern manipulation (operates on active scene)
	toggleStep: (trackId: string, step: number) => void;
	setVelocity: (trackId: string, step: number, vel: number) => void;
	setNote: (trackId: string, step: number, note: number) => void;
	clearTrack: (trackId: string) => void;
	setPianoNotes: (trackId: string, notes: PianoNote[]) => void;
	setPianoNotesSilent: (trackId: string, notes: PianoNote[]) => void;
	setTrackPattern: (trackId: string, pattern: TrackPatternData) => void;
	setTrackPatternSilent: (trackId: string, pattern: TrackPatternData) => void;
	pushSnapshot: () => void;
	getTrackPattern: (trackId: string) => TrackPatternData;

	// Scenes
	scenes: Scene[];
	activeSceneIndex: number;
	addScene: () => void;
	duplicateScene: (index: number) => void;
	deleteScene: (index: number) => void;
	selectScene: (index: number) => void;
	renameScene: (index: number, name: string) => void;

	// Transport
	playing: boolean;
	currentStep: number;
	bpm: number;
	setBpm: (bpm: number) => void;
	swing: number;
	setSwing: (swing: number) => void;
	play: () => void;
	stop: () => void;
	masterVolume: number;
	setMasterVolume: (vol: number) => void;

	// Starters
	loadStarter: (starter: BeatStarter) => void;
	showStarterPicker: boolean;
	dismissStarterPicker: () => void;

	// Undo/Redo
	undo: () => void;
	redo: () => void;
	canUndo: boolean;
	canRedo: boolean;
	undoLabel: string | null;
	redoLabel: string | null;

	// Scene bar controls
	autoAdvance: boolean;
	toggleAutoAdvance: () => void;
	chainMode: boolean;
	toggleChainMode: () => void;

	// Note preview (same routing as sequencer playback)
	previewNote: (trackId: string, note: number, velocity: number, duration: number) => void;

	// Playhead for PianoRoll renderer
	getCurrentTick: () => number;

	// Send/Return buses
	buses: SendBusConfig[];
	addBus: (name?: string) => void;
	removeBus: (busId: string) => void;
	renameBus: (busId: string, name: string) => void;
	setBusReturnLevel: (busId: string, level: number) => void;
	addBusEffect: (busId: string, type: EffectType) => void;
	removeBusEffect: (busId: string, index: number) => void;
	toggleBusEffect: (busId: string, index: number) => void;
	setBusEffectParam: (busId: string, index: number, param: string, value: number) => void;
	setSendLevel: (trackId: string, busId: string, level: number) => void;
	getSendLevel: (trackId: string, busId: string) => number;

	// Automation
	automationLanes: AutomationLane[];
	addAutomationLane: (trackId: string, target: AutomationTarget) => void;
	removeAutomationLane: (laneId: string) => void;
	toggleAutomationLane: (laneId: string) => void;
	addAutomationBreakpoint: (laneId: string, tick: number, value: number, curve?: AutomationBreakpoint["curve"]) => void;
	removeAutomationBreakpoint: (laneId: string, tick: number) => void;
	moveAutomationBreakpoint: (laneId: string, originalTick: number, newTick: number, newValue: number) => void;

	// Arrangement playback
	playArrangement: (blocks: Array<{ sceneId: string; bars: number }>) => void;

	// Clip launching
	launchClip: (trackId: string, sceneIndex: number) => void;
	launchSceneClips: (sceneIndex: number) => void;
	stopClip: (trackId: string) => void;
	stopAllClips: () => void;
	clipStates: Map<string, import("../lib/audio/sequencerV2").ClipState>;

	// Metering
	getAudioEngine: () => AudioEngine | null;

	// Project persistence
	loadProjectState: (state: {
		tracks: TrackState[];
		scenes: Scene[];
		activeSceneIndex: number;
		bpm: number;
		swing: number;
		masterVolume: number;
		autoAdvance: boolean;
		chainMode: boolean;
		automationLanes: AutomationLane[];
	}) => void;
}

// ── Hook ──────────────────────────────────────────────────

export function useBeatLabV2(): UseBeatLabV2 {
	// ── Unified undoable state via TransactionManager ─────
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

	// Destructure for convenience
	const { tracks, scenes, activeSceneIndex, bpm, swing, masterVolume,
		autoAdvance, chainMode, automationLanes, buses } = appState;

	// ── Non-undoable state ────────────────────────────────
	const [playing, setPlaying] = useState(false);
	const [currentStep, setCurrentStep] = useState(-1);
	const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
	const [showStarterPicker, setShowStarterPicker] = useState(true);
	const [clipStates, setClipStates] = useState<Map<string, ClipState>>(new Map());

	// ── Refs ──────────────────────────────────────────────
	const ctxRef = useRef<AudioContext | null>(null);
	const engineRef = useRef<AudioEngine | null>(null);
	const sequencerRef = useRef<SequencerV2 | null>(null);
	const sfPlayerRef = useRef<SoundFontPlayer | null>(null);

	// Keep mutable refs for state used inside callbacks
	const stateRef = useRef(appState);
	stateRef.current = appState;
	const tracksRef = useRef(tracks);
	tracksRef.current = tracks;
	const scenesRef = useRef(scenes);
	scenesRef.current = scenes;
	const activeSceneRef = useRef(activeSceneIndex);
	activeSceneRef.current = activeSceneIndex;
	const autoAdvanceRef = useRef(autoAdvance);
	autoAdvanceRef.current = autoAdvance;
	const chainModeRef = useRef(chainMode);
	chainModeRef.current = chainMode;

	// ── Derived undo/redo state ──────────────────────────
	const canUndo = tx.canUndo;
	const canRedo = tx.canRedo;

	// ── Audio context initialization ─────────────────────
	const ensureContext = useCallback((): AudioContext => {
		if (ctxRef.current) return ctxRef.current;
		const ctx = new AudioContext();
		ctxRef.current = ctx;

		const engine = new AudioEngine(ctx, stateRef.current.masterVolume);
		engineRef.current = engine;

		const seq = new SequencerV2();
		seq.setContext(ctx);
		seq.bpm = stateRef.current.bpm;
		seq.swing = stateRef.current.swing;
		sequencerRef.current = seq;
		setSequencerInstance(seq);

		// Wire trigger function
		seq.setTriggerFn((trackId, time, velocity, note, duration) => {
			const trackState = tracksRef.current.find((t) => t.config.id === trackId);
			if (!trackState) return;
			const channel = engine.getChannel(trackId);
			if (!channel) return;

			const { source } = trackState.config;
			const dest = channel.gain;

			switch (source) {
				case "sample": {
					if (channel.sampler?.isLoaded) {
						channel.sampler.play(ctx, dest, time, velocity, note);
					} else if (channel.samplePlayer?.isLoaded) {
						channel.samplePlayer.play(ctx, dest, time, velocity, note);
					} else {
						const category = trackState.config.name.toLowerCase().replace(/[^a-z]/g, "");
						let presets = getPresetsByCategory(category);
						if (presets.length === 0) {
							const lastWord = trackState.config.name.split(/\s+/).pop()?.toLowerCase() ?? "";
							presets = getPresetsByCategory(lastWord);
						}
						const preset = presets[0] ?? getPresetByName(trackState.config.name);
						if (preset) {
							preset.synthRecipe(ctx, dest, time, velocity, note);
						}
					}
					break;
				}
				case "synth": {
					if (channel.synth) {
						const synthNote = note ?? 60;
						const dur = duration ?? 0.2;
						(channel.synth as SynthEngine).triggerNote(synthNote, velocity, dur, time);
					}
					break;
				}
				case "soundfont": {
					if (sfPlayerRef.current) {
						const sfCh = channel.sfChannel ?? 0;
						const sfNote = note ?? 60;
						const dur = duration ?? 0.5;
						sfPlayerRef.current.triggerNote(sfCh, sfNote, velocity, dur, time, dest);
					}
					break;
				}
				case "ai": {
					if (channel.sampler?.isLoaded) {
						channel.sampler.play(ctx, dest, time, velocity, note);
					} else if (channel.samplePlayer) {
						channel.samplePlayer.play(ctx, dest, time, velocity, note);
					}
					break;
				}
			}
		});

		// Step listener — uses setAppState for auto-advance (not tx.apply, no undo entry)
		seq.onStep((step) => {
			setCurrentStep(step);
			if (step === 0 && autoAdvanceRef.current) {
				const scns = scenesRef.current;
				if (scns.length > 1) {
					setAppState((prev) => {
						const next = (prev.activeSceneIndex + 1) % prev.scenes.length;
						seq.setScene(prev.scenes[next]);
						return { ...prev, activeSceneIndex: next };
					});
				}
			}
		});

		// Clip state listener
		seq.onClipState((states) => setClipStates(new Map(states)));

		// Sync initial scene
		const initialScene = scenesRef.current[0];
		if (initialScene) {
			seq.setScene(initialScene);
		}

		return ctx;
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// ── Side-effect sync: audio engine + sequencer ───────
	useEffect(() => {
		const seq = sequencerRef.current;
		const engine = engineRef.current;
		if (!seq) return;

		// Sync active scene
		const scene = appState.scenes[appState.activeSceneIndex];
		if (scene) seq.setScene(scene);

		// Sync transport
		seq.bpm = appState.bpm;
		seq.swing = appState.swing;

		// Sync automation
		seq.setAutomationLanes(appState.automationLanes);

		// Sync mute/solo/melody
		const hasSolo = appState.tracks.some((t) => t.control.solo);
		const muted = new Set<string>();
		const melody = new Set<string>();
		for (const t of appState.tracks) {
			if (hasSolo ? !t.control.solo : t.control.muted) muted.add(t.config.id);
			if (t.config.mode === "melody") melody.add(t.config.id);
		}
		seq.setMutedTracks(muted);
		seq.setMelodyTracks(melody);

		// Sync master volume
		if (engine) engine.setMasterVolume(appState.masterVolume);

		// Sync channel mutes
		if (engine) {
			for (const t of appState.tracks) {
				engine.setChannelMuted(t.config.id, muted.has(t.config.id));
			}
		}
	}, [appState]);

	// ── Undo/Redo ────────────────────────────────────────
	const undo = useCallback(() => tx.undo(), [tx]);
	const redo = useCallback(() => tx.redo(), [tx]);

	// pushSnapshot is now a no-op — PianoRoll calls it before its own mutations,
	// but setPianoNotes now wraps in tx.apply so no separate snapshot is needed.
	const pushSnapshot = useCallback(() => {}, []);

	// ── Track selection ──────────────────────────────────
	const selectTrack = useCallback((trackId: string) => {
		setSelectedTrackId(trackId);
	}, []);

	// ── Track manipulation ───────────────────────────────
	const addTrack = useCallback((opts: CreateTrackOptions) => {
		const ts = createTrackState(opts);
		tx.apply("Added track", (draft) => {
			draft.tracks.push({ config: { ...ts.config }, control: { ...ts.control } });
			for (const scene of draft.scenes) {
				scene.trackData[ts.config.id] = createTrackPatternData(scene.steps);
			}
		});

		// Sync audio engine (imperative side effect)
		const engine = engineRef.current;
		if (engine) {
			const ch = engine.addChannel(ts.config);
			if (ts.config.source === "synth" && ctxRef.current) {
				const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
				ch.synth = new SynthEngine(ctxRef.current, ch.gain, patch);
			}
		}

		setSelectedTrackId(ts.config.id);
		setShowStarterPicker(false);
	}, [tx]);

	const removeTrack = useCallback((trackId: string) => {
		tx.apply("Removed track", (draft) => {
			draft.tracks = draft.tracks.filter((t) => t.config.id !== trackId);
			for (const scene of draft.scenes) {
				delete scene.trackData[trackId];
				delete scene.trackMutes[trackId];
			}
		});
		engineRef.current?.removeChannel(trackId);
		setSelectedTrackId((prev) => prev === trackId ? null : prev);
	}, [tx]);

	const reorderTracks = useCallback((fromIndex: number, toIndex: number) => {
		tx.apply("Reordered tracks", (draft) => {
			const [item] = draft.tracks.splice(fromIndex, 1);
			draft.tracks.splice(toIndex, 0, item);
		});
	}, [tx]);

	const setTrackSource = useCallback((trackId: string, source: TrackSource) => {
		tx.apply("Changed track source", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (t) t.config.source = source;
		});
		// Update engine channel
		const engine = engineRef.current;
		if (engine) {
			const trackState = stateRef.current.tracks.find((t) => t.config.id === trackId);
			if (trackState) {
				engine.updateChannelSource(trackId, { ...trackState.config, source });
				const ch = engine.getChannel(trackId);
				if (ch && source === "synth" && ctxRef.current && !ch.synth) {
					const patch = trackState.config.synthPatch ?? DEFAULT_PATCH;
					ch.synth = new SynthEngine(ctxRef.current, ch.gain, patch);
				}
			}
		}
	}, [tx]);

	const setTrackMode = useCallback((trackId: string, mode: TrackMode) => {
		tx.apply("Changed track mode", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (!t) return;
			t.config.mode = mode;
			// Auto-switch source to synth when entering melody mode if no audio source is ready
			if (mode === "melody" && t.config.source === "sample" && !t.config.sampleRef?.buffer) {
				t.config.source = "synth";
				t.config.synthPatch = t.config.synthPatch ?? DEFAULT_PATCH;
			}
			// Clear step grid when switching to melody so stale rhythm data doesn't trigger
			if (mode === "melody") {
				const scene = draft.scenes[draft.activeSceneIndex];
				if (scene) {
					const data = scene.trackData[trackId];
					if (data && data.grid.some((v: number) => v > 0)) {
						data.grid = new Array(data.grid.length).fill(0);
					}
				}
			}
		});
		// Ensure synth engine exists for synth-sourced tracks
		const trackState = stateRef.current.tracks.find((t) => t.config.id === trackId);
		if (trackState && (trackState.config.source === "synth" || (mode === "melody" && trackState.config.source === "sample" && !trackState.config.sampleRef?.buffer))) {
			const engine = engineRef.current;
			const ctx = ctxRef.current;
			if (engine && ctx) {
				const ch = engine.getChannel(trackId);
				if (ch && !ch.synth) {
					const patch = trackState.config.synthPatch ?? DEFAULT_PATCH;
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}
	}, [tx]);

	const applySynthPatch = useCallback((trackId: string, patch: import("../lib/audio/synth").SynthPatch) => {
		setAppState((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) => {
				if (t.config.id !== trackId) return t;
				return { ...t, config: { ...t.config, source: "synth" as TrackSource, synthPatch: patch } };
			}),
		}));
		const engine = engineRef.current;
		const ctx = ctxRef.current;
		if (engine && ctx) {
			let ch = engine.getChannel(trackId);
			if (!ch) {
				const trackState = stateRef.current.tracks.find((t) => t.config.id === trackId);
				if (trackState) {
					ch = engine.addChannel({ ...trackState.config, source: "synth", synthPatch: patch });
				}
			}
			if (ch) {
				if (ch.synth) {
					(ch.synth as SynthEngine).setPatch(patch);
				} else {
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}
	}, []);

	const setTrackSynthPatch = useCallback((trackId: string, patch: import("../lib/audio/synth").SynthPatch) => {
		tx.apply("Changed synth patch", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (t) {
				t.config.source = "synth";
				t.config.synthPatch = patch;
			}
		});
		// Sync engine
		const engine = engineRef.current;
		const ctx = ctxRef.current;
		if (engine && ctx) {
			let ch = engine.getChannel(trackId);
			if (!ch) {
				const trackState = stateRef.current.tracks.find((t) => t.config.id === trackId);
				if (trackState) {
					ch = engine.addChannel({ ...trackState.config, source: "synth", synthPatch: patch });
				}
			}
			if (ch) {
				if (ch.synth) {
					(ch.synth as SynthEngine).setPatch(patch);
				} else {
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}
	}, [tx]);

	const updateTrackSynthPatch = useCallback((trackId: string, patch: import("../lib/audio/synth").SynthPatch) => {
		applySynthPatch(trackId, patch);
	}, [applySynthPatch]);

	const setSamplerConfigCb = useCallback((trackId: string, config: SamplerConfig) => {
		setAppState((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.config.id === trackId
					? { ...t, config: { ...t.config, samplerConfig: config } }
					: t
			),
		}));
		const engine = engineRef.current;
		if (engine) {
			const ch = engine.getChannel(trackId);
			if (ch?.sampler) {
				ch.sampler.config = { ...config };
			}
		}
	}, []);

	const loadSampleForTrack = useCallback(async (
		trackId: string,
		source: File | string,
		name?: string,
		category?: string,
	) => {
		const ctx = ctxRef.current ?? ensureContext();
		let buffer: AudioBuffer;
		let sampleName: string;

		if (source instanceof File) {
			const arrayBuf = await source.arrayBuffer();
			buffer = await ctx.decodeAudioData(arrayBuf);
			sampleName = name ?? source.name.replace(/\.[^.]+$/, "");
		} else {
			const response = await fetch(source.startsWith("file://") ? source : `file://${source}`);
			const arrayBuf = await response.arrayBuffer();
			buffer = await ctx.decodeAudioData(arrayBuf);
			sampleName = name ?? source.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "Sample";
		}

		const sampleRef = {
			id: crypto.randomUUID(),
			name: sampleName,
			buffer,
			category,
		};

		tx.apply("Loaded sample", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (t) {
				// Note: buffer is non-serializable, but immer handles it via structural sharing
				t.config.sampleRef = sampleRef;
				t.config.source = "sample";
			}
		});

		const engine = engineRef.current;
		if (engine) {
			const track = stateRef.current.tracks.find((t) => t.config.id === trackId);
			if (track) {
				engine.updateChannelSource(trackId, { ...track.config, sampleRef, source: "sample" });
			}
		}
	}, [ensureContext, tx]);

	const autoSliceSamplerCb = useCallback((trackId: string, count: number) => {
		const engine = engineRef.current;
		if (!engine) return;
		const ch = engine.getChannel(trackId);
		if (!ch?.sampler) return;
		ch.sampler.autoSlice(count);
		const newConfig = { ...ch.sampler.config };
		setAppState((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.config.id === trackId
					? { ...t, config: { ...t.config, samplerConfig: newConfig } }
					: t
			),
		}));
	}, []);

	const transientSliceSamplerCb = useCallback((trackId: string) => {
		const engine = engineRef.current;
		if (!engine) return;
		const ch = engine.getChannel(trackId);
		if (!ch?.sampler) return;
		ch.sampler.transientSlice();
		const newConfig = { ...ch.sampler.config };
		setAppState((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.config.id === trackId
					? { ...t, config: { ...t.config, samplerConfig: newConfig } }
					: t
			),
		}));
	}, []);

	const setTrackName = useCallback((trackId: string, name: string) => {
		tx.apply("Renamed track", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (t) t.config.name = name;
		});
	}, [tx]);

	// High-frequency: no undo entry
	const setTrackVolume = useCallback((trackId: string, vol: number) => {
		setAppState((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.config.id === trackId ? { ...t, control: { ...t.control, volume: vol } } : t
			),
		}));
		engineRef.current?.setChannelVolume(trackId, vol);
	}, []);

	// High-frequency: no undo entry
	const setTrackPan = useCallback((trackId: string, pan: number) => {
		setAppState((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.config.id === trackId ? { ...t, control: { ...t.control, pan } } : t
			),
		}));
		engineRef.current?.setChannelPan(trackId, pan);
	}, []);

	const toggleTrackMute = useCallback((trackId: string) => {
		tx.apply("Toggled mute", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (t) t.control.muted = !t.control.muted;
		});
	}, [tx]);

	const toggleTrackSolo = useCallback((trackId: string) => {
		tx.apply("Toggled solo", (draft) => {
			const t = draft.tracks.find((t) => t.config.id === trackId);
			if (t) t.control.solo = !t.control.solo;
		});
	}, [tx]);

	// ── Pattern manipulation ─────────────────────────────
	const toggleStep = useCallback((trackId: string, step: number) => {
		tx.apply("Toggled step", (draft) => {
			const scene = draft.scenes[draft.activeSceneIndex];
			if (!scene) return;
			const data = scene.trackData[trackId];
			if (!data) return;
			data.grid[step] = data.grid[step] > 0 ? 0 : 100;
		});
	}, [tx]);

	const setVelocity = useCallback((trackId: string, step: number, vel: number) => {
		tx.apply("Changed velocity", (draft) => {
			const scene = draft.scenes[draft.activeSceneIndex];
			if (!scene) return;
			const data = scene.trackData[trackId];
			if (!data) return;
			data.grid[step] = Math.max(0, Math.min(127, vel));
		});
	}, [tx]);

	const setNote = useCallback((trackId: string, step: number, note: number) => {
		tx.apply("Changed note", (draft) => {
			const scene = draft.scenes[draft.activeSceneIndex];
			if (!scene) return;
			const data = scene.trackData[trackId];
			if (!data) return;
			data.noteGrid[step] = note;
		});
	}, [tx]);

	const clearTrack = useCallback((trackId: string) => {
		tx.apply("Cleared track", (draft) => {
			const scene = draft.scenes[draft.activeSceneIndex];
			if (!scene) return;
			scene.trackData[trackId] = createTrackPatternData(scene.steps);
		});
	}, [tx]);

	const setPianoNotes = useCallback((trackId: string, notes: PianoNote[]) => {
		tx.apply("Changed piano notes", (draft) => {
			const scene = draft.scenes[draft.activeSceneIndex];
			if (!scene) return;
			let data = scene.trackData[trackId];
			if (!data) {
				data = createTrackPatternData(scene.steps);
				scene.trackData[trackId] = data;
			}
			data.pianoNotes = notes;
		});
	}, [tx]);

	// High-frequency: no undo entry
	const setPianoNotesSilent = useCallback((trackId: string, notes: PianoNote[]) => {
		setAppState((prev) => {
			const idx = prev.activeSceneIndex;
			const scene = prev.scenes[idx];
			if (!scene) return prev;
			const data = getTrackData(scene, trackId);
			const scenes = [...prev.scenes];
			scenes[idx] = {
				...scene,
				trackData: { ...scene.trackData, [trackId]: { ...data, pianoNotes: notes } },
			};
			return { ...prev, scenes };
		});
	}, []);

	const setTrackPattern = useCallback((trackId: string, pattern: TrackPatternData) => {
		tx.apply("Changed pattern", (draft) => {
			const scene = draft.scenes[draft.activeSceneIndex];
			if (!scene) return;
			scene.trackData[trackId] = {
				grid: [...pattern.grid],
				noteGrid: [...pattern.noteGrid],
				pianoNotes: pattern.pianoNotes.map((n) => ({ ...n })),
			};
		});
	}, [tx]);

	// Silent pattern set for FillPanel preview — no undo entry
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
						timingOffsets: (pattern as any).timingOffsets ? [...(pattern as any).timingOffsets] : undefined,
					} as TrackPatternData,
				},
			};
			return { ...prev, scenes };
		});
	}, []);

	const getTrackPattern = useCallback((trackId: string): TrackPatternData => {
		const scene = scenesRef.current[activeSceneRef.current];
		if (!scene) return createTrackPatternData(16);
		return getTrackData(scene, trackId);
	}, []);

	// ── Scenes ───────────────────────────────────────────
	const addScene = useCallback(() => {
		tx.apply("Added scene", (draft) => {
			const newScene = createScene(`Scene ${draft.scenes.length + 1}`);
			// Add all current track IDs to the new scene
			for (const t of draft.tracks) {
				newScene.trackData[t.config.id] = createTrackPatternData(newScene.steps);
			}
			draft.scenes.push(newScene);
		});
	}, [tx]);

	const duplicateScene = useCallback((index: number) => {
		tx.apply("Duplicated scene", (draft) => {
			const source = draft.scenes[index];
			if (!source) return;
			const dup = duplicateSceneFn(source);
			draft.scenes.splice(index + 1, 0, dup);
		});
	}, [tx]);

	const deleteScene = useCallback((index: number) => {
		tx.apply("Deleted scene", (draft) => {
			if (draft.scenes.length <= 1) return;
			draft.scenes.splice(index, 1);
			if (draft.activeSceneIndex >= draft.scenes.length) {
				draft.activeSceneIndex = draft.scenes.length - 1;
			}
		});
	}, [tx]);

	const selectScene = useCallback((index: number) => {
		tx.apply("Selected scene", (draft) => {
			draft.activeSceneIndex = index;
		});
	}, [tx]);

	const renameScene = useCallback((index: number, name: string) => {
		tx.apply("Renamed scene", (draft) => {
			if (draft.scenes[index]) {
				draft.scenes[index].name = name;
			}
		});
	}, [tx]);

	// ── Automation apply wiring ──────────────────────────
	const wireAutomation = useCallback(() => {
		const seq = sequencerRef.current;
		if (!seq) return;
		seq.setAutomationFn((trackId, target, value, _time) => {
			const engine = engineRef.current;
			if (!engine) return;
			switch (target) {
				case "volume":
					engine.setChannelVolume(trackId, value);
					break;
				case "pan":
					engine.setChannelPan(trackId, value);
					break;
				case "bpm":
					if (sequencerRef.current) sequencerRef.current.bpm = value;
					break;
			}
		});
	}, []);

	// ── Transport ────────────────────────────────────────
	const play = useCallback(() => {
		const ctx = ensureContext();
		if (ctx.state === "suspended") ctx.resume();

		// Ensure all tracks have audio channels (handles tracks added before first play)
		const engine = engineRef.current!;
		for (const ts of tracksRef.current) {
			if (!engine.getChannel(ts.config.id)) {
				const ch = engine.addChannel(ts.config);
				if (ts.config.source === "synth") {
					const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}

		const seq = sequencerRef.current;
		if (!seq) return;

		// Sync scene data so sequencer has current patterns
		const scene = scenesRef.current[activeSceneRef.current];
		if (scene) seq.setScene(scene);

		wireAutomation();
		seq.play();
		setPlaying(true);
	}, [ensureContext, wireAutomation]);

	const stop = useCallback(() => {
		const seq = sequencerRef.current;
		if (!seq) return;
		seq.setArrangementMode(false);
		seq.stop();
		setPlaying(false);
		setCurrentStep(-1);
	}, []);

	const playArrangement = useCallback((blocks: Array<{ sceneId: string; bars: number }>) => {
		if (blocks.length === 0) return;
		const ctx = ensureContext();
		if (ctx.state === "suspended") ctx.resume();

		const engine = engineRef.current!;
		for (const ts of tracksRef.current) {
			if (!engine.getChannel(ts.config.id)) {
				const ch = engine.addChannel(ts.config);
				if (ts.config.source === "synth") {
					const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}

		const seq = sequencerRef.current;
		if (!seq) return;

		seq.setArrangement(blocks, scenesRef.current);
		seq.setArrangementMode(true);
		wireAutomation();
		seq.play();
		setPlaying(true);
	}, [ensureContext, wireAutomation]);

	// ── Clip launching ───────────────────────────────────
	const launchClip = useCallback((trackId: string, sceneIndex: number) => {
		const scene = scenesRef.current[sceneIndex];
		if (!scene) return;
		const ctx = ensureContext();
		if (ctx.state === "suspended") ctx.resume();

		const engine = engineRef.current!;
		for (const ts of tracksRef.current) {
			if (!engine.getChannel(ts.config.id)) {
				const ch = engine.addChannel(ts.config);
				if (ts.config.source === "synth") {
					const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}

		const seq = sequencerRef.current;
		if (!seq) return;
		seq.launchClip(trackId, scene);
		if (!seq.playing) {
			wireAutomation();
			seq.play();
			setPlaying(true);
		}
	}, [ensureContext, wireAutomation]);

	const launchSceneClips = useCallback((sceneIndex: number) => {
		const scene = scenesRef.current[sceneIndex];
		if (!scene) return;
		const ctx = ensureContext();
		if (ctx.state === "suspended") ctx.resume();

		const engine = engineRef.current!;
		for (const ts of tracksRef.current) {
			if (!engine.getChannel(ts.config.id)) {
				const ch = engine.addChannel(ts.config);
				if (ts.config.source === "synth") {
					const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
					ch.synth = new SynthEngine(ctx, ch.gain, patch);
				}
			}
		}

		const seq = sequencerRef.current;
		if (!seq) return;
		const trackIds = tracksRef.current.map((t) => t.config.id);
		seq.launchScene(scene, trackIds);
		if (!seq.playing) {
			wireAutomation();
			seq.play();
			setPlaying(true);
		}
	}, [ensureContext, wireAutomation]);

	const stopClipCb = useCallback((trackId: string) => {
		sequencerRef.current?.stopClip(trackId);
	}, []);

	const stopAllClips = useCallback(() => {
		sequencerRef.current?.stopAllClips();
		sequencerRef.current?.stop();
		setPlaying(false);
	}, []);

	const setBpm = useCallback((val: number) => {
		tx.apply("Changed BPM", (draft) => {
			draft.bpm = val;
		});
	}, [tx]);

	const setSwing = useCallback((val: number) => {
		tx.apply("Changed swing", (draft) => {
			draft.swing = val;
		});
	}, [tx]);

	const setMasterVolume = useCallback((vol: number) => {
		tx.apply("Changed master volume", (draft) => {
			draft.masterVolume = vol;
		});
	}, [tx]);

	// ── Starters ─────────────────────────────────────────
	const loadStarterCb = useCallback((starter: BeatStarter) => {
		const ctx = ensureContext();
		resetColorIndex();

		const loaded = loadStarterFn(starter);

		// Create TrackState array from loaded configs
		const newTracks: TrackState[] = loaded.tracks.map((config) => ({
			config,
			control: { volume: 0.8, pan: 0, muted: false, solo: false },
		}));

		// Dispose old channels
		const engine = engineRef.current!;
		for (const t of tracksRef.current) {
			engine.removeChannel(t.config.id);
		}

		// Create new channels
		for (const ts of newTracks) {
			const ch = engine.addChannel(ts.config);
			if (ts.config.source === "synth") {
				const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
				ch.synth = new SynthEngine(ctx, ch.gain, patch);
			}
		}

		const newState: BeatLabState = {
			tracks: newTracks,
			scenes: [loaded.scene],
			activeSceneIndex: 0,
			bpm: loaded.bpm,
			swing: loaded.swing,
			masterVolume: stateRef.current.masterVolume,
			autoAdvance: stateRef.current.autoAdvance,
			chainMode: stateRef.current.chainMode,
			automationLanes: stateRef.current.automationLanes,
			buses: stateRef.current.buses,
		};
		tx.resetHistory(newState);
		setAppState(newState);

		setSelectedTrackId(newTracks[0]?.config.id ?? null);
		setShowStarterPicker(false);

		// Sync sequencer
		const seq = sequencerRef.current!;
		seq.setScene(loaded.scene);
	}, [ensureContext, tx]);

	const dismissStarterPicker = useCallback(() => {
		setShowStarterPicker(false);
	}, []);

	// ── Project load ─────────────────────────────────────
	const loadProjectState = useCallback((state: {
		tracks: TrackState[];
		scenes: Scene[];
		activeSceneIndex: number;
		bpm: number;
		swing: number;
		masterVolume: number;
		autoAdvance: boolean;
		chainMode: boolean;
		automationLanes: AutomationLane[];
	}) => {
		const ctx = ensureContext();
		const engine = engineRef.current!;

		// Dispose old channels
		for (const t of tracksRef.current) {
			engine.removeChannel(t.config.id);
		}

		// Create new channels
		for (const ts of state.tracks) {
			const ch = engine.addChannel(ts.config);
			if (ts.config.source === "synth") {
				const patch = ts.config.synthPatch ?? DEFAULT_PATCH;
				ch.synth = new SynthEngine(ctx, ch.gain, patch);
			}
			engine.setChannelVolume(ts.config.id, ts.control.volume);
			engine.setChannelPan(ts.config.id, ts.control.pan);
			engine.setChannelMuted(ts.config.id, ts.control.muted);
		}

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
			buses: stateRef.current.buses,
		};
		tx.resetHistory(newState);
		setAppState(newState);

		setSelectedTrackId(state.tracks[0]?.config.id ?? null);
		setShowStarterPicker(false);

		// Sync sequencer
		const scene = state.scenes[state.activeSceneIndex];
		if (scene) {
			sequencerRef.current!.setScene(scene);
		}
	}, [ensureContext, tx]);

	// ── Scene bar controls ───────────────────────────────
	const toggleAutoAdvance = useCallback(() => {
		tx.apply("Toggled auto-advance", (draft) => {
			draft.autoAdvance = !draft.autoAdvance;
		});
	}, [tx]);

	const toggleChainMode = useCallback(() => {
		tx.apply("Toggled chain mode", (draft) => {
			draft.chainMode = !draft.chainMode;
		});
	}, [tx]);

	// ── Note preview (uses same routing as sequencer trigger) ─
	const previewNote = useCallback((trackId: string, note: number, velocity: number, duration: number) => {
		const ctx = ensureContext();
		if (ctx.state === "suspended") ctx.resume();
		const engine = engineRef.current;
		if (!engine) return;
		const trackState = tracksRef.current.find((t) => t.config.id === trackId);
		if (!trackState) return;
		let channel = engine.getChannel(trackId);
		if (!channel) {
			channel = engine.addChannel(trackState.config);
			if (trackState.config.source === "synth") {
				const patch = trackState.config.synthPatch ?? DEFAULT_PATCH;
				channel.synth = new SynthEngine(ctx, channel.gain, patch);
			}
		}

		const { source } = trackState.config;
		const dest = channel.gain;
		const time = ctx.currentTime;

		switch (source) {
			case "sample": {
				if (channel.sampler?.isLoaded) {
					channel.sampler.play(ctx, dest, time, velocity, note);
				} else if (channel.samplePlayer?.isLoaded) {
					channel.samplePlayer.play(ctx, dest, time, velocity, note);
				} else {
					const category = trackState.config.name.toLowerCase().replace(/[^a-z]/g, "");
					let presets = getPresetsByCategory(category);
					if (presets.length === 0) {
						const lastWord = trackState.config.name.split(/\s+/).pop()?.toLowerCase() ?? "";
						presets = getPresetsByCategory(lastWord);
					}
					const preset = presets[0] ?? getPresetByName(trackState.config.name);
					if (preset) preset.synthRecipe(ctx, dest, time, velocity, note);
				}
				break;
			}
			case "synth": {
				if (channel.synth) {
					(channel.synth as SynthEngine).triggerNote(note, velocity, duration, time);
				}
				break;
			}
			case "soundfont": {
				if (sfPlayerRef.current) {
					const sfCh = channel.sfChannel ?? 0;
					sfPlayerRef.current.triggerNote(sfCh, note, velocity, duration, time, dest);
				}
				break;
			}
			case "ai": {
				if (channel.sampler?.isLoaded) {
					channel.sampler.play(ctx, dest, time, velocity, note);
				} else if (channel.samplePlayer) {
					channel.samplePlayer.play(ctx, dest, time, velocity, note);
				}
				break;
			}
		}
	}, [ensureContext]);

	// ── Playhead ─────────────────────────────────────────
	const getCurrentTick = useCallback((): number => {
		return sequencerRef.current?.getCurrentTickContinuous() ?? -1;
	}, []);

	// ── Send/Return Buses ────────────────────────────────
	const addBusCb = useCallback((name?: string) => {
		const config = createBusConfig(name);
		const engine = engineRef.current;
		if (engine) engine.addBus(config);
		tx.apply("Added bus", (draft) => {
			draft.buses.push(config);
		});
	}, [tx]);

	const removeBusCb = useCallback((busId: string) => {
		const engine = engineRef.current;
		if (engine) engine.removeBus(busId);
		tx.apply("Removed bus", (draft) => {
			draft.buses = draft.buses.filter((b) => b.id !== busId);
		});
	}, [tx]);

	const renameBusCb = useCallback((busId: string, name: string) => {
		tx.apply("Renamed bus", (draft) => {
			const b = draft.buses.find((b) => b.id === busId);
			if (b) b.name = name;
		});
	}, [tx]);

	const setBusReturnLevelCb = useCallback((busId: string, level: number) => {
		const engine = engineRef.current;
		if (engine) engine.setBusReturnLevel(busId, level);
		tx.apply("Changed bus return level", (draft) => {
			const b = draft.buses.find((b) => b.id === busId);
			if (b) b.returnLevel = level;
		});
	}, [tx]);

	const addBusEffectCb = useCallback((busId: string, type: EffectType) => {
		const engine = engineRef.current;
		if (engine) engine.addBusEffect(busId, type);
		tx.apply("Added bus effect", (draft) => {
			const b = draft.buses.find((b) => b.id === busId);
			if (b) b.effects.push({ type, enabled: true, params: defaultEffectParams(type) });
		});
	}, [tx]);

	const removeBusEffectCb = useCallback((busId: string, index: number) => {
		const engine = engineRef.current;
		if (engine) engine.removeBusEffect(busId, index);
		tx.apply("Removed bus effect", (draft) => {
			const b = draft.buses.find((b) => b.id === busId);
			if (b) b.effects.splice(index, 1);
		});
	}, [tx]);

	const toggleBusEffectCb = useCallback((busId: string, index: number) => {
		const engine = engineRef.current;
		if (engine) engine.toggleBusEffect(busId, index);
		tx.apply("Toggled bus effect", (draft) => {
			const b = draft.buses.find((b) => b.id === busId);
			if (b && b.effects[index]) b.effects[index].enabled = !b.effects[index].enabled;
		});
	}, [tx]);

	const setBusEffectParamCb = useCallback((busId: string, index: number, param: string, value: number) => {
		const engine = engineRef.current;
		if (engine) engine.setBusEffectParam(busId, index, param, value);
		tx.apply("Changed bus effect param", (draft) => {
			const b = draft.buses.find((b) => b.id === busId);
			if (b && b.effects[index]) b.effects[index].params[param] = value;
		});
	}, [tx]);

	const setSendLevelCb = useCallback((trackId: string, busId: string, level: number) => {
		ensureContext();
		const engine = engineRef.current;
		if (engine) engine.setSendLevel(trackId, busId, level);
	}, [ensureContext]);

	const getSendLevelCb = useCallback((trackId: string, busId: string): number => {
		const engine = engineRef.current;
		if (!engine) return 0;
		return engine.getSendLevel(trackId, busId);
	}, []);

	// ── Automation Lanes ─────────────────────────────────
	const addAutomationLaneCb = useCallback((trackId: string, target: AutomationTarget) => {
		const lane = createAutomationLane({ trackId, target });
		tx.apply("Added automation lane", (draft) => {
			draft.automationLanes.push(lane);
		});
	}, [tx]);

	const removeAutomationLaneCb = useCallback((laneId: string) => {
		tx.apply("Removed automation lane", (draft) => {
			draft.automationLanes = draft.automationLanes.filter((l) => l.id !== laneId);
		});
	}, [tx]);

	const toggleAutomationLaneCb = useCallback((laneId: string) => {
		tx.apply("Toggled automation lane", (draft) => {
			const l = draft.automationLanes.find((l) => l.id === laneId);
			if (l) l.enabled = !l.enabled;
		});
	}, [tx]);

	const addAutomationBreakpointCb = useCallback((
		laneId: string, tick: number, value: number, curve: AutomationBreakpoint["curve"] = "linear",
	) => {
		tx.apply("Added automation breakpoint", (draft) => {
			const idx = draft.automationLanes.findIndex((l) => l.id === laneId);
			if (idx >= 0) {
				draft.automationLanes[idx] = addAutoBp(draft.automationLanes[idx], tick, value, curve);
			}
		});
	}, [tx]);

	const removeAutomationBreakpointCb = useCallback((laneId: string, tick: number) => {
		tx.apply("Removed automation breakpoint", (draft) => {
			const idx = draft.automationLanes.findIndex((l) => l.id === laneId);
			if (idx >= 0) {
				draft.automationLanes[idx] = removeAutoBp(draft.automationLanes[idx], tick);
			}
		});
	}, [tx]);

	const moveAutomationBreakpointCb = useCallback((
		laneId: string, originalTick: number, newTick: number, newValue: number,
	) => {
		tx.apply("Moved automation breakpoint", (draft) => {
			const idx = draft.automationLanes.findIndex((l) => l.id === laneId);
			if (idx >= 0) {
				draft.automationLanes[idx] = moveAutoBp(draft.automationLanes[idx], originalTick, newTick, newValue);
			}
		});
	}, [tx]);

	// ── Cleanup ──────────────────────────────────────────
	useEffect(() => {
		return () => {
			sequencerRef.current?.dispose();
			engineRef.current?.dispose();
			if (ctxRef.current && ctxRef.current.state !== "closed") {
				ctxRef.current.close();
			}
		};
	}, []);

	// ── Return ───────────────────────────────────────────
	return {
		tracks,
		selectedTrackId,
		selectTrack,

		addTrack,
		removeTrack,
		reorderTracks,
		setTrackSource,
		setTrackMode,
		setTrackSynthPatch,
		updateTrackSynthPatch,
		setSamplerConfig: setSamplerConfigCb,
		autoSliceSampler: autoSliceSamplerCb,
		transientSliceSampler: transientSliceSamplerCb,
		loadSampleForTrack,
		setTrackName,
		setTrackVolume,
		setTrackPan,
		toggleTrackMute,
		toggleTrackSolo,

		toggleStep,
		setVelocity,
		setNote,
		clearTrack,
		setPianoNotes,
		setPianoNotesSilent,
		setTrackPattern,
		setTrackPatternSilent,
		pushSnapshot,
		getTrackPattern,

		scenes,
		activeSceneIndex,
		addScene,
		duplicateScene,
		deleteScene,
		selectScene,
		renameScene,

		playing,
		currentStep,
		bpm,
		setBpm,
		swing,
		setSwing,
		play,
		stop,
		masterVolume,
		setMasterVolume,

		loadStarter: loadStarterCb,
		showStarterPicker,
		dismissStarterPicker,

		undo,
		redo,
		canUndo,
		canRedo,
		undoLabel: tx.undoLabel,
		redoLabel: tx.redoLabel,

		autoAdvance,
		toggleAutoAdvance,
		chainMode,
		toggleChainMode,

		previewNote,
		getCurrentTick,

		buses,
		addBus: addBusCb,
		removeBus: removeBusCb,
		renameBus: renameBusCb,
		setBusReturnLevel: setBusReturnLevelCb,
		addBusEffect: addBusEffectCb,
		removeBusEffect: removeBusEffectCb,
		toggleBusEffect: toggleBusEffectCb,
		setBusEffectParam: setBusEffectParamCb,
		setSendLevel: setSendLevelCb,
		getSendLevel: getSendLevelCb,

		automationLanes,
		addAutomationLane: addAutomationLaneCb,
		removeAutomationLane: removeAutomationLaneCb,
		toggleAutomationLane: toggleAutomationLaneCb,
		addAutomationBreakpoint: addAutomationBreakpointCb,
		removeAutomationBreakpoint: removeAutomationBreakpointCb,
		moveAutomationBreakpoint: moveAutomationBreakpointCb,

		playArrangement,
		launchClip,
		launchSceneClips,
		stopClip: stopClipCb,
		stopAllClips,
		clipStates,
		getAudioEngine: useCallback(() => engineRef.current, []),
		loadProjectState,
	};
}
