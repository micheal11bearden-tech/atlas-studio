import { useRef, useCallback, useEffect, useState } from "react";
import type {
	SpliceProject, TrackEffects,
	TimeSelection, WaveformPeaks, AudioClip,
	SpliceProjectMeta,
} from "../lib/splice/types";
import {
	createDefaultProject, createTrack, createClip,
	clipEndSec,
} from "../lib/splice/types";
import { useHistory } from "./useHistory";
import { SplicePlaybackEngine } from "../lib/splice/playbackEngine";
import { setBuffer, getBuffer } from "../lib/splice/bufferCache";
import { extractPeaks } from "../lib/splice/peaksExtractor";
import {
	splitClipAtPosition, addFadeIn, addFadeOut, reverseClip,
	deleteSelection, cutSelection, copySelection, pasteClipboard,
	timeStretchClip, pitchShiftClip,
} from "../lib/splice/editOperations";
import { renderMix, encodeWav } from "../lib/splice/exportMix";
import {
	readAudioFile, saveAudioFile,
	showOpenAudioDialog, showSaveAudioDialog,
	getSpliceProjects, saveSpliceProject, loadSpliceProject,
} from "../lib/splice/bridge";
import { getContext } from "../lib/audio/engine";
import { getMusicLibrary, getTrackPath, trackAssetUrl, type Track as SonicTrack } from "../lib/music/bridge";
import { bounceBeatLabToBuffer } from "../lib/splice/bounceBeatLab";

const PEAKS_BUCKET_SIZE = 256;

export function useSpliceLab() {
	const {
		state: project, setState: setProject,
		setStateSilent: setProjectSilent,
		undo, redo, canUndo, canRedo,
		resetHistory,
	} = useHistory<SpliceProject>(createDefaultProject);

	const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
	const [playing, setPlaying] = useState(false);
	const [currentPosition, setCurrentPosition] = useState(0);
	const [zoom, setZoom] = useState(100);
	const [scrollOffset, setScrollOffset] = useState(0);
	const [effectsPanelTrackId, setEffectsPanelTrackId] = useState<string | null>(null);

	const engineRef = useRef<SplicePlaybackEngine | null>(null);
	const peaksCache = useRef(new Map<string, WaveformPeaks>());
	const sourcePathsRef = useRef(new Map<string, string>());

	useEffect(() => {
		const engine = new SplicePlaybackEngine();
		engineRef.current = engine;
		const unsub = engine.onPositionUpdate((sec) => setCurrentPosition(sec));
		return () => {
			unsub();
			engine.dispose();
			engineRef.current = null;
		};
	}, []);

	// ── Transport (untracked — no undo history) ────────────────

	const play = useCallback(() => {
		setProjectSilent((prev) => {
			engineRef.current?.play(prev.tracks, engineRef.current.currentPosition());
			setPlaying(true);
			return prev;
		});
	}, [setProjectSilent]);

	const pause = useCallback(() => {
		engineRef.current?.pause();
		setPlaying(false);
	}, []);

	const stop = useCallback(() => {
		engineRef.current?.stop();
		setPlaying(false);
		setCurrentPosition(0);
	}, []);

	const seekTo = useCallback((sec: number) => {
		setProjectSilent((prev) => {
			engineRef.current?.seekTo(sec, prev.tracks);
			setCurrentPosition(sec);
			return prev;
		});
	}, [setProjectSilent]);

	// ── Track Management (tracked — undoable) ──────────────────

	const addTrack = useCallback((name?: string) => {
		setProject((prev) => {
			const track = createTrack(
				name ?? `Track ${prev.tracks.length + 1}`,
				prev.tracks.length,
			);
			engineRef.current?.ensureTrackNodes(track);
			return { ...prev, tracks: [...prev.tracks, track] };
		});
	}, [setProject]);

	const removeTrack = useCallback((trackId: string) => {
		engineRef.current?.removeTrackNodes(trackId);
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.filter((t) => t.id !== trackId),
		}));
	}, [setProject]);

	const setTrackVolume = useCallback((trackId: string, volume: number) => {
		setProject((prev) => {
			const tracks = prev.tracks.map((t) => {
				if (t.id !== trackId) return t;
				engineRef.current?.updateTrackVolume(trackId, volume, t.effects.gain);
				return { ...t, volume };
			});
			return { ...prev, tracks };
		});
	}, [setProject]);

	const setTrackPan = useCallback((trackId: string, pan: number) => {
		setProject((prev) => {
			const tracks = prev.tracks.map((t) => {
				if (t.id !== trackId) return t;
				engineRef.current?.updateTrackPan(trackId, pan);
				return { ...t, pan };
			});
			return { ...prev, tracks };
		});
	}, [setProject]);

	const setTrackMute = useCallback((trackId: string, muted: boolean) => {
		setProject((prev) => {
			const tracks = prev.tracks.map((t) =>
				t.id === trackId ? { ...t, muted } : t,
			);
			engineRef.current?.applySolo(tracks);
			return { ...prev, tracks };
		});
	}, [setProject]);

	const setTrackSolo = useCallback((trackId: string, solo: boolean) => {
		setProject((prev) => {
			const tracks = prev.tracks.map((t) =>
				t.id === trackId ? { ...t, solo } : t,
			);
			engineRef.current?.applySolo(tracks);
			return { ...prev, tracks };
		});
	}, [setProject]);

	const renameTrack = useCallback((trackId: string, name: string) => {
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.id === trackId ? { ...t, name } : t,
			),
		}));
	}, [setProject]);

	const updateTrackEffects = useCallback((trackId: string, effects: TrackEffects) => {
		engineRef.current?.updateTrackEffects(trackId, effects);
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) =>
				t.id === trackId ? { ...t, effects } : t,
			),
		}));
	}, [setProject]);

	// ── Import ─────────────────────────────────────────────────

	const decodeAndCache = useCallback(async (sourceId: string, arrayBuffer: ArrayBuffer) => {
		const ctx = getContext();
		const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
		setBuffer(sourceId, audioBuffer);
		const peaks = extractPeaks(audioBuffer, PEAKS_BUCKET_SIZE);
		peaksCache.current.set(sourceId, peaks);
		return audioBuffer;
	}, []);

	const importFiles = useCallback(async () => {
		const paths = await showOpenAudioDialog();
		if (!paths || paths.length === 0) return;

		for (const filePath of paths) {
			const data = await readAudioFile(filePath);
			const sourceId = crypto.randomUUID();
			const audioBuffer = await decodeAndCache(sourceId, data);
			const fileName = filePath.split(/[/\\]/).pop() ?? "Audio";
			sourcePathsRef.current.set(sourceId, filePath);

			setProject((prev) => {
				const track = createTrack(fileName, prev.tracks.length);
				const clip = createClip(sourceId, track.id, 0, audioBuffer.duration);
				track.clips.push(clip);
				engineRef.current?.ensureTrackNodes(track);
				return { ...prev, tracks: [...prev.tracks, track] };
			});
		}
	}, [decodeAndCache, setProject]);

	const importFromSonicLab = useCallback(async (sonicTrack: SonicTrack) => {
		const trackPath = await getTrackPath(sonicTrack.id);
		if (!trackPath) return;

		const url = trackAssetUrl(trackPath);
		const response = await fetch(url);
		const arrayBuffer = await response.arrayBuffer();
		const sourceId = crypto.randomUUID();
		const audioBuffer = await decodeAndCache(sourceId, arrayBuffer);
		sourcePathsRef.current.set(sourceId, trackPath);

		setProject((prev) => {
			const track = createTrack(sonicTrack.name, prev.tracks.length);
			const clip = createClip(sourceId, track.id, 0, audioBuffer.duration);
			track.clips.push(clip);
			engineRef.current?.ensureTrackNodes(track);
			return { ...prev, tracks: [...prev.tracks, track] };
		});
	}, [decodeAndCache, setProject]);

	const importFromBeatLab = useCallback(async (bpm: number, pattern: boolean[][], steps: number) => {
		const audioBuffer = await bounceBeatLabToBuffer(bpm, pattern, steps);
		const sourceId = crypto.randomUUID();
		setBuffer(sourceId, audioBuffer);
		const peaks = extractPeaks(audioBuffer, PEAKS_BUCKET_SIZE);
		peaksCache.current.set(sourceId, peaks);
		sourcePathsRef.current.set(sourceId, "beatlab");

		setProject((prev) => {
			const track = createTrack(`Beat Lab (${bpm} BPM)`, prev.tracks.length);
			const clip = createClip(sourceId, track.id, 0, audioBuffer.duration);
			track.clips.push(clip);
			engineRef.current?.ensureTrackNodes(track);
			return { ...prev, tracks: [...prev.tracks, track] };
		});
	}, [setProject]);

	// ── Clip Operations (tracked — undoable) ───────────────────

	const splitAtPlayhead = useCallback(() => {
		const pos = engineRef.current?.currentPosition() ?? currentPosition;
		setProject((prev) => {
			const tracks = prev.tracks.map((track) => {
				for (const clip of track.clips) {
					const cEnd = clipEndSec(clip);
					if (pos > clip.offsetSec && pos < cEnd) {
						return splitClipAtPosition(track, clip.id, pos);
					}
				}
				return track;
			});
			return { ...prev, tracks };
		});
	}, [currentPosition, setProject]);

	const applyFadeIn = useCallback((durationSec: number) => {
		if (!selectedClipId) return;
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) => ({
				...t,
				clips: t.clips.map((c) =>
					c.id === selectedClipId ? addFadeIn(c, durationSec) : c,
				),
			})),
		}));
	}, [selectedClipId, setProject]);

	const applyFadeOut = useCallback((durationSec: number) => {
		if (!selectedClipId) return;
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) => ({
				...t,
				clips: t.clips.map((c) =>
					c.id === selectedClipId ? addFadeOut(c, durationSec) : c,
				),
			})),
		}));
	}, [selectedClipId, setProject]);

	const reverseSelection = useCallback(() => {
		if (!selectedClipId) return;
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) => ({
				...t,
				clips: t.clips.map((c) =>
					c.id === selectedClipId ? reverseClip(c) : c,
				),
			})),
		}));
	}, [selectedClipId, setProject]);

	const applyTimeStretch = useCallback((rate: number) => {
		if (!selectedClipId) return;
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) => ({
				...t,
				clips: t.clips.map((c) =>
					c.id === selectedClipId ? timeStretchClip(c, rate) : c,
				),
			})),
		}));
	}, [selectedClipId, setProject]);

	const applyPitchShift = useCallback((cents: number) => {
		if (!selectedClipId) return;
		setProject((prev) => ({
			...prev,
			tracks: prev.tracks.map((t) => ({
				...t,
				clips: t.clips.map((c) =>
					c.id === selectedClipId ? pitchShiftClip(c, cents) : c,
				),
			})),
		}));
	}, [selectedClipId, setProject]);

	const deleteSelected = useCallback(() => {
		setProject((prev) => {
			if (prev.selection) {
				return deleteSelection(prev, prev.selection);
			}
			if (!selectedClipId) return prev;
			return {
				...prev,
				tracks: prev.tracks.map((t) => ({
					...t,
					clips: t.clips.filter((c) => c.id !== selectedClipId),
				})),
			};
		});
		setSelectedClipId(null);
	}, [selectedClipId, setProject]);

	const cutSelected = useCallback(() => {
		setProject((prev) => {
			if (!prev.selection) return prev;
			const result = cutSelection(prev, prev.selection);
			return { ...result.project, clipboard: result.clipboard, selection: null };
		});
	}, [setProject]);

	const copySelected = useCallback(() => {
		setProjectSilent((prev) => {
			if (!prev.selection) return prev;
			const clipboard = copySelection(prev, prev.selection);
			return { ...prev, clipboard };
		});
	}, [setProjectSilent]);

	const pasteAtPlayhead = useCallback(() => {
		const pos = engineRef.current?.currentPosition() ?? currentPosition;
		setProject((prev) => {
			if (prev.clipboard.length === 0 || prev.tracks.length === 0) return prev;
			const targetTrackId = prev.tracks[0].id;
			return pasteClipboard(prev, prev.clipboard, targetTrackId, pos);
		});
	}, [currentPosition, setProject]);

	// ── Clip Move (drag-and-drop) ──────────────────────────────

	const moveClip = useCallback((clipId: string, newTrackId: string, newOffsetSec: number) => {
		setProject((prev) => {
			let movedClip: AudioClip | null = null;
			const tracksAfterRemove = prev.tracks.map((t) => {
				const idx = t.clips.findIndex((c) => c.id === clipId);
				if (idx === -1) return t;
				movedClip = { ...t.clips[idx], trackId: newTrackId, offsetSec: Math.max(0, newOffsetSec) };
				return { ...t, clips: t.clips.filter((c) => c.id !== clipId) };
			});
			if (!movedClip) return prev;
			const tracks = tracksAfterRemove.map((t) => {
				if (t.id !== newTrackId) return t;
				return { ...t, clips: [...t.clips, movedClip!] };
			});
			return { ...prev, tracks };
		});
	}, [setProject]);

	// ── Selection (untracked — ephemeral) ──────────────────────

	const setSelection = useCallback((selection: TimeSelection | null) => {
		setProjectSilent((prev) => ({ ...prev, selection }));
	}, [setProjectSilent]);

	// ── Waveform ───────────────────────────────────────────────

	const getPeaks = useCallback((sourceId: string): WaveformPeaks | null => {
		const cached = peaksCache.current.get(sourceId);
		if (cached) return cached;

		const buffer = getBuffer(sourceId);
		if (!buffer) return null;

		const peaks = extractPeaks(buffer, PEAKS_BUCKET_SIZE);
		peaksCache.current.set(sourceId, peaks);
		return peaks;
	}, []);

	// ── Export ──────────────────────────────────────────────────

	const exportMixdown = useCallback(async () => {
		const mixBuffer = await renderMix(project);
		const wavData = encodeWav(mixBuffer);
		const savePath = await showSaveAudioDialog(`${project.name}.wav`);
		if (!savePath) return;
		await saveAudioFile(savePath, wavData);
	}, [project]);

	// ── Project Save/Load ──────────────────────────────────────

	const saveProject = useCallback(async () => {
		const sourcePaths: Record<string, string> = {};
		sourcePathsRef.current.forEach((p, id) => { sourcePaths[id] = p; });
		const saveData = {
			project: { ...project, clipboard: [] },
			sourcePaths,
		};
		await saveSpliceProject(project.id, JSON.stringify(saveData));
	}, [project]);

	const loadProject = useCallback(async (projectId: string) => {
		const raw = await loadSpliceProject(projectId);
		if (!raw) return;
		const saveData = JSON.parse(raw) as { project: SpliceProject; sourcePaths: Record<string, string> };
		const loaded: SpliceProject = { ...saveData.project, clipboard: [] };

		for (const [sourceId, filePath] of Object.entries(saveData.sourcePaths)) {
			if (filePath === "beatlab") continue;
			try {
				const data = await readAudioFile(filePath);
				await decodeAndCache(sourceId, data);
			} catch {
				console.warn(`Could not re-import audio: ${filePath}`);
			}
		}

		sourcePathsRef.current = new Map(Object.entries(saveData.sourcePaths));
		resetHistory(loaded);

		for (const track of loaded.tracks) {
			engineRef.current?.ensureTrackNodes(track);
		}
	}, [decodeAndCache, resetHistory]);

	const listProjects = useCallback(async (): Promise<SpliceProjectMeta[]> => {
		return getSpliceProjects();
	}, []);

	const renameProject = useCallback((name: string) => {
		setProject((prev) => ({ ...prev, name }));
	}, [setProject]);

	// ── Sonic Lab Library ──────────────────────────────────────

	const fetchSonicLibrary = useCallback(async () => {
		return getMusicLibrary();
	}, []);

	return {
		project,
		selectedClipId,
		setSelectedClipId,
		playing,
		currentPosition,
		zoom,
		setZoom,
		scrollOffset,
		setScrollOffset,
		effectsPanelTrackId,
		setEffectsPanelTrackId,

		play,
		pause,
		stop,
		seekTo,

		addTrack,
		removeTrack,
		renameTrack,
		setTrackVolume,
		setTrackPan,
		setTrackMute,
		setTrackSolo,
		updateTrackEffects,

		importFiles,
		importFromSonicLab,
		importFromBeatLab,

		splitAtPlayhead,
		applyFadeIn,
		applyFadeOut,
		reverseSelection,
		applyTimeStretch,
		applyPitchShift,
		deleteSelected,
		cutSelected,
		copySelected,
		pasteAtPlayhead,

		moveClip,
		setSelection,
		getPeaks,
		exportMixdown,
		fetchSonicLibrary,

		undo,
		redo,
		canUndo,
		canRedo,
		saveProject,
		loadProject,
		listProjects,
		renameProject,
	};
}
