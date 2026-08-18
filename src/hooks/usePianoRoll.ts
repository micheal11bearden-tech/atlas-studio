import { useState, useCallback } from "react";
import type { PianoNote } from "../lib/audio/trackConfig";
import { PPQ, snapTick, type SnapValue } from "../lib/audio/ticks";
import type { ScaleName } from "../lib/audio/scales";
import { nearestInScale } from "../lib/audio/scales";

export type EditMode = "draw" | "select";

export interface ScaleLockOptions {
	scaleLock: boolean;
	scaleRoot: number;
	scaleName: ScaleName | null;
}

export function usePianoRoll(
	notes: PianoNote[],
	onNotesChange: (notes: PianoNote[]) => void,
	scaleOpts?: ScaleLockOptions,
) {
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [editMode, setEditMode] = useState<EditMode>("draw");
	const [snap, setSnap] = useState<SnapValue>("1/16");
	const [clipboard, setClipboard] = useState<PianoNote[]>([]);
	const [showVelocity, setShowVelocity] = useState(true);

	const snapPitch = useCallback((pitch: number): number => {
		if (!scaleOpts?.scaleLock || !scaleOpts.scaleName) return pitch;
		return nearestInScale(pitch, scaleOpts.scaleRoot, scaleOpts.scaleName);
	}, [scaleOpts?.scaleLock, scaleOpts?.scaleRoot, scaleOpts?.scaleName]);

	const addNote = useCallback(
		(pitch: number, start: number, duration: number, velocity: number = 100) => {
			const snappedStart = snapTick(start, snap);
			const snappedDuration = Math.max(snapTick(duration, snap), snap === "none" ? 1 : snapTick(1, snap));
			const note: PianoNote = {
				id: crypto.randomUUID(),
				pitch: snapPitch(pitch),
				start: snappedStart,
				duration: snappedDuration,
				velocity,
			};
			onNotesChange([...notes, note]);
			return note.id;
		},
		[notes, onNotesChange, snap, snapPitch],
	);

	const deleteNotes = useCallback(
		(ids: Set<string>) => {
			if (ids.size === 0) return;
			onNotesChange(notes.filter((n) => !ids.has(n.id)));
			setSelectedIds((prev) => {
				const next = new Set(prev);
				ids.forEach((id) => next.delete(id));
				return next;
			});
		},
		[notes, onNotesChange],
	);

	const deleteSelected = useCallback(() => {
		deleteNotes(selectedIds);
	}, [deleteNotes, selectedIds]);

	const moveNotes = useCallback(
		(ids: Set<string>, deltaPitch: number, deltaStart: number) => {
			const snappedDelta = snap === "none" ? deltaStart : snapTick(deltaStart, snap);
			onNotesChange(
				notes.map((n) =>
					ids.has(n.id)
						? {
							...n,
							pitch: snapPitch(Math.max(0, Math.min(127, n.pitch + deltaPitch))),
							start: Math.max(0, n.start + snappedDelta),
						}
						: n,
				),
			);
		},
		[notes, onNotesChange, snap, snapPitch],
	);

	const moveNotesContinuous = useCallback(
		(ids: Set<string>, deltaPitch: number, deltaStart: number) => {
			const snappedDelta = snap === "none" ? deltaStart : snapTick(deltaStart, snap);
			onNotesChange(
				notes.map((n) =>
					ids.has(n.id)
						? {
							...n,
							pitch: snapPitch(Math.max(0, Math.min(127, n.pitch + deltaPitch))),
							start: Math.max(0, n.start + snappedDelta),
						}
						: n,
				),
			);
		},
		[notes, onNotesChange, snap, snapPitch],
	);

	const resizeNote = useCallback(
		(id: string, newDuration: number) => {
			const minDur = snap === "none" ? 1 : PPQ / 8;
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, duration: Math.max(minDur, newDuration) } : n,
				),
			);
		},
		[notes, onNotesChange, snap],
	);

	const resizeNoteContinuous = useCallback(
		(id: string, newDuration: number) => {
			const minDur = snap === "none" ? 1 : PPQ / 8;
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, duration: Math.max(minDur, newDuration) } : n,
				),
			);
		},
		[notes, onNotesChange, snap],
	);

	const resizeNoteLeft = useCallback(
		(id: string, newStart: number, newDuration: number) => {
			const minDur = snap === "none" ? 1 : PPQ / 8;
			onNotesChange(
				notes.map((n) =>
					n.id === id
						? { ...n, start: Math.max(0, newStart), duration: Math.max(minDur, newDuration) }
						: n,
				),
			);
		},
		[notes, onNotesChange, snap],
	);

	const setNoteVelocity = useCallback(
		(id: string, velocity: number) => {
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, velocity: Math.max(1, Math.min(127, velocity)) } : n,
				),
			);
		},
		[notes, onNotesChange],
	);

	const toggleGlide = useCallback(
		(id: string) => {
			onNotesChange(
				notes.map((n) =>
					n.id === id ? { ...n, glide: !n.glide } : n,
				),
			);
		},
		[notes, onNotesChange],
	);

	const selectAll = useCallback(() => {
		setSelectedIds(new Set(notes.map((n) => n.id)));
	}, [notes]);

	const clearSelection = useCallback(() => {
		setSelectedIds(new Set());
	}, []);

	const toggleSelect = useCallback((id: string, additive: boolean) => {
		setSelectedIds((prev) => {
			const next = additive ? new Set(prev) : new Set<string>();
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const selectInRect = useCallback(
		(startTick: number, endTick: number, lowPitch: number, highPitch: number) => {
			const minT = Math.min(startTick, endTick);
			const maxT = Math.max(startTick, endTick);
			const minP = Math.min(lowPitch, highPitch);
			const maxP = Math.max(lowPitch, highPitch);
			const ids = new Set<string>();
			for (const n of notes) {
				if (n.pitch >= minP && n.pitch <= maxP && n.start + n.duration > minT && n.start < maxT) {
					ids.add(n.id);
				}
			}
			setSelectedIds(ids);
		},
		[notes],
	);

	const copySelected = useCallback(() => {
		setClipboard(notes.filter((n) => selectedIds.has(n.id)).map((n) => ({ ...n })));
	}, [notes, selectedIds]);

	const cutSelected = useCallback(() => {
		copySelected();
		deleteSelected();
	}, [copySelected, deleteSelected]);

	const paste = useCallback(
		(atTick: number) => {
			if (clipboard.length === 0) return;
			const minStart = Math.min(...clipboard.map((n) => n.start));
			const offset = atTick - minStart;
			const newNotes = clipboard.map((n) => ({
				...n,
				id: crypto.randomUUID(),
				start: n.start + offset,
				pitch: snapPitch(n.pitch),
			}));
			onNotesChange([...notes, ...newNotes]);
			setSelectedIds(new Set(newNotes.map((n) => n.id)));
		},
		[clipboard, notes, onNotesChange, snapPitch],
	);

	const duplicateSelected = useCallback(() => {
		if (selectedIds.size === 0) return;
		const selected = notes.filter((n) => selectedIds.has(n.id));
		const maxEnd = Math.max(...selected.map((n) => n.start + n.duration));
		const minStart = Math.min(...selected.map((n) => n.start));
		const offset = maxEnd - minStart;
		const dupes = selected.map((n) => ({
			...n,
			id: crypto.randomUUID(),
			start: n.start + offset,
			pitch: snapPitch(n.pitch),
		}));
		onNotesChange([...notes, ...dupes]);
		setSelectedIds(new Set(dupes.map((n) => n.id)));
	}, [notes, selectedIds, onNotesChange, snapPitch]);

	const snapAllToScale = useCallback(() => {
		if (!scaleOpts?.scaleName) return;
		onNotesChange(
			notes.map((n) => ({
				...n,
				pitch: nearestInScale(n.pitch, scaleOpts.scaleRoot, scaleOpts.scaleName!),
			})),
		);
	}, [notes, onNotesChange, scaleOpts?.scaleRoot, scaleOpts?.scaleName]);

	const noteAt = useCallback(
		(tick: number, pitch: number): PianoNote | undefined => {
			return notes.find(
				(n) => n.pitch === pitch && tick >= n.start && tick < n.start + n.duration,
			);
		},
		[notes],
	);

	return {
		notes,
		selectedIds,
		editMode,
		setEditMode,
		snap,
		setSnap,
		showVelocity,
		setShowVelocity,
		clipboard,

		addNote,
		deleteNotes,
		deleteSelected,
		moveNotes,
		moveNotesContinuous,
		resizeNote,
		resizeNoteContinuous,
		resizeNoteLeft,
		setNoteVelocity,
		toggleGlide,

		selectAll,
		clearSelection,
		toggleSelect,
		selectInRect,

		copySelected,
		cutSelected,
		paste,
		duplicateSelected,

		noteAt,
		snapAllToScale,
	};
}
