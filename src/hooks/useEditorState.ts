import { useCallback } from "react";
import { nanoid } from "nanoid";
import type { MediaItem } from "../components/MediaPool";
import type { ClipTrim, ClipTransition } from "../lib/encoding/types";
import { DEFAULT_IMAGE_DURATION } from "../lib/encoding/types";
import type { EffectInstance } from "../lib/video/effects/types";
import type { Track, VideoClipInstance, VideoTrack } from "../lib/video/timeline/types";
import { createVideoClip, isVideoTrack } from "../lib/video/timeline/types";
import type { EditorState } from "../lib/editor/types";
import { INITIAL_EDITOR_STATE } from "../lib/editor/types";
import { useHistory, type UseHistoryResult } from "./useHistory";
import { applyCustomTransition, removeCustomTransition } from "../lib/video/transitions/editorIntegration";
import type { TransitionScene } from "../lib/video/transitions/types";

export interface UseEditorStateResult {
	state: EditorState;

	undo: () => void;
	redo: () => void;
	canUndo: boolean;
	canRedo: boolean;
	resetHistory: (initial: EditorState) => void;

	// Media
	addMediaItems: (items: MediaItem[]) => void;
	removeMedia: (itemId: string) => void;

	// Tracks
	addTrack: (track: Track) => void;
	removeTrack: (trackId: string) => void;
	moveTrack: (fromIndex: number, toIndex: number) => void;
	selectTrack: (trackId: string | null) => void;

	// Clips
	addClipForMedia: (trackId: string, mediaItem: MediaItem, durationSec?: number) => VideoClipInstance;
	updateClip: (trackId: string, clipId: string, updates: Partial<VideoClipInstance>) => void;
	splitClipAt: (trackId: string, clipId: string, splitAtSec: number) => void;
	duplicateClip: (trackId: string, clipId: string) => void;
	removeClip: (trackId: string, clipId: string) => void;
	moveClip: (trackId: string, fromIndex: number, toIndex: number) => void;

	// Selection
	selectClip: (clipId: string | null) => void;

	// Transitions
	setTransition: (clipId: string, transition: ClipTransition) => void;
	setCustomTransition: (clipId: string, scene: TransitionScene) => void;
	clearCustomTransition: (clipId: string) => void;

	// Effects
	setEffects: (trackId: string, clipId: string, effects: EffectInstance[]) => void;
	setTrim: (trackId: string, clipId: string, trim: ClipTrim) => void;

	// Silent updates
	setClipDuration: (mediaItemId: string, duration: number) => void;
	setClipFps: (mediaItemId: string, fps: number) => void;
}

function updateTrackClips<T extends Track>(
	tracks: Track[],
	trackId: string,
	updater: (track: T) => T,
): Track[] {
	return tracks.map((t) => t.id === trackId ? updater(t as T) : t);
}

export function useEditorState(): UseEditorStateResult {
	const {
		state, setState, setStateSilent,
		undo, redo, canUndo, canRedo, resetHistory,
	}: UseHistoryResult<EditorState> = useHistory(INITIAL_EDITOR_STATE);

	// -- Media --
	const addMediaItems = useCallback((items: MediaItem[]) => {
		setStateSilent((prev) => ({
			...prev,
			mediaItems: [...prev.mediaItems, ...items],
		}));
	}, [setStateSilent]);

	const removeMedia = useCallback((itemId: string) => {
		setState((prev) => {
			const tracks = prev.tracks.map((track) => {
				if (!isVideoTrack(track)) return track;
				return {
					...track,
					clips: track.clips.filter((c) => c.mediaItemId !== itemId),
				};
			});
			const { [itemId]: _dur, ...clipDurations } = prev.clipDurations;
			const { [itemId]: _fps, ...clipFps } = prev.clipFps;
			return { ...prev, tracks, mediaItems: prev.mediaItems.filter((m) => m.id !== itemId), clipDurations, clipFps };
		});
	}, [setState]);

	// -- Tracks --
	const addTrack = useCallback((track: Track) => {
		setState((prev) => ({ ...prev, tracks: [...prev.tracks, track] }));
	}, [setState]);

	const removeTrackAction = useCallback((trackId: string) => {
		setState((prev) => ({
			...prev,
			tracks: prev.tracks.filter((t) => t.id !== trackId),
			selectedTrackId: prev.selectedTrackId === trackId ? null : prev.selectedTrackId,
		}));
	}, [setState]);

	const moveTrackAction = useCallback((fromIndex: number, toIndex: number) => {
		setState((prev) => {
			if (fromIndex === toIndex) return prev;
			const tracks = [...prev.tracks];
			const [moved] = tracks.splice(fromIndex, 1);
			tracks.splice(toIndex, 0, moved);
			return { ...prev, tracks };
		});
	}, [setState]);

	const selectTrack = useCallback((trackId: string | null) => {
		setStateSilent((prev) =>
			prev.selectedTrackId === trackId ? prev : { ...prev, selectedTrackId: trackId },
		);
	}, [setStateSilent]);

	// -- Clips --
	const addClipForMedia = useCallback((trackId: string, mediaItem: MediaItem, durationSec?: number) => {
		const dur = durationSec ?? (mediaItem.type === "image" ? DEFAULT_IMAGE_DURATION : 10);
		const clip = createVideoClip(mediaItem.id, dur);
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: [...t.clips, clip],
			})),
			selectedClipId: clip.id,
		}));
		return clip;
	}, [setState]);

	const updateClip = useCallback((trackId: string, clipId: string, updates: Partial<VideoClipInstance>) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: t.clips.map((c) => c.id === clipId ? { ...c, ...updates } : c),
			})),
		}));
	}, [setState]);

	const splitClipAt = useCallback((trackId: string, clipId: string, splitAtSec: number) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => {
				const idx = t.clips.findIndex((c) => c.id === clipId);
				if (idx < 0) return t;
				const clip = t.clips[idx];
				const clamped = Math.max(clip.trim.inPoint + 0.001, Math.min(splitAtSec, clip.trim.outPoint - 0.001));
				const left: VideoClipInstance = { ...clip, id: nanoid(8), trim: { inPoint: clip.trim.inPoint, outPoint: clamped } };
				const right: VideoClipInstance = { ...clip, id: nanoid(8), trim: { inPoint: clamped, outPoint: clip.trim.outPoint }, startMs: clip.startMs + (clamped - clip.trim.inPoint) * 1000 };
				const clips = [...t.clips];
				clips.splice(idx, 1, left, right);
				return { ...t, clips };
			}),
		}));
	}, [setState]);

	const duplicateClipAction = useCallback((trackId: string, clipId: string) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => {
				const idx = t.clips.findIndex((c) => c.id === clipId);
				if (idx < 0) return t;
				const copy: VideoClipInstance = {
					...t.clips[idx],
					id: nanoid(8),
					effects: t.clips[idx].effects.map((e) => ({ ...e, id: nanoid(8), params: { ...e.params } })),
				};
				const clips = [...t.clips];
				clips.splice(idx + 1, 0, copy);
				return { ...t, clips };
			}),
		}));
	}, [setState]);

	const removeClipAction = useCallback((trackId: string, clipId: string) => {
		setState((prev) => {
			const { [clipId]: _, ...clipTransitions } = prev.clipTransitions;
			return {
				...prev,
				tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
					...t,
					clips: t.clips.filter((c) => c.id !== clipId),
				})),
				clipTransitions,
				selectedClipId: prev.selectedClipId === clipId ? null : prev.selectedClipId,
			};
		});
	}, [setState]);

	const moveClipAction = useCallback((trackId: string, fromIndex: number, toIndex: number) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => {
				if (fromIndex === toIndex) return t;
				const clips = [...t.clips];
				const [moved] = clips.splice(fromIndex, 1);
				clips.splice(toIndex, 0, moved);
				return { ...t, clips };
			}),
		}));
	}, [setState]);

	const selectClip = useCallback((clipId: string | null) => {
		setStateSilent((prev) =>
			prev.selectedClipId === clipId ? prev : { ...prev, selectedClipId: clipId },
		);
	}, [setStateSilent]);

	// -- Transitions --
	const setTransition = useCallback((clipId: string, transition: ClipTransition) => {
		setState((prev) => {
			const clipTransitions = { ...prev.clipTransitions };
			if (transition.type === "none") delete clipTransitions[clipId];
			else clipTransitions[clipId] = transition;
			return { ...prev, clipTransitions };
		});
	}, [setState]);

	const setCustomTransition = useCallback((clipId: string, scene: TransitionScene) => {
		setState((prev) => applyCustomTransition(prev, clipId, scene));
	}, [setState]);

	const clearCustomTransition = useCallback((clipId: string) => {
		setState((prev) => removeCustomTransition(prev, clipId));
	}, [setState]);

	// -- Effects / trim --
	const setEffects = useCallback((trackId: string, clipId: string, effects: EffectInstance[]) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: t.clips.map((c) => c.id === clipId ? { ...c, effects } : c),
			})),
		}));
	}, [setState]);

	const setTrim = useCallback((trackId: string, clipId: string, trim: ClipTrim) => {
		setState((prev) => ({
			...prev,
			tracks: updateTrackClips<VideoTrack>(prev.tracks, trackId, (t) => ({
				...t,
				clips: t.clips.map((c) => c.id === clipId ? { ...c, trim } : c),
			})),
		}));
	}, [setState]);

	// -- Silent updates --
	const setClipDuration = useCallback((mediaItemId: string, duration: number) => {
		setStateSilent((prev) => ({ ...prev, clipDurations: { ...prev.clipDurations, [mediaItemId]: duration } }));
	}, [setStateSilent]);

	const setClipFps = useCallback((mediaItemId: string, fps: number) => {
		setStateSilent((prev) => ({ ...prev, clipFps: { ...prev.clipFps, [mediaItemId]: fps } }));
	}, [setStateSilent]);

	return {
		state,
		undo, redo, canUndo, canRedo, resetHistory,
		addMediaItems, removeMedia,
		addTrack, removeTrack: removeTrackAction, moveTrack: moveTrackAction, selectTrack,
		addClipForMedia, updateClip, splitClipAt,
		duplicateClip: duplicateClipAction,
		removeClip: removeClipAction,
		moveClip: moveClipAction,
		selectClip,
		setTransition,
		setCustomTransition, clearCustomTransition,
		setEffects, setTrim,
		setClipDuration, setClipFps,
	};
}
