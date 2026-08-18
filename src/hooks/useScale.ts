import { useState, useMemo, useCallback } from "react";
import {
	type ScaleName,
	SCALE_NAMES,
	getScaleNotes,
	isInScale,
	nearestInScale,
	nextInScale,
	prevInScale,
	getDiatonicChords,
} from "../lib/audio/scales";

export function useScale() {
	const [root, setRoot] = useState(0); // C
	const [scale, setScale] = useState<ScaleName | null>("Natural Minor");

	const scaleNotes = useMemo(() => {
		if (!scale) return null;
		return getScaleNotes(root, scale);
	}, [root, scale]);

	const isNoteInScale = useCallback(
		(midi: number): boolean => {
			if (!scale) return true;
			return isInScale(midi, root, scale);
		},
		[root, scale],
	);

	const snapToScale = useCallback(
		(midi: number): number => {
			if (!scale) return midi;
			return nearestInScale(midi, root, scale);
		},
		[root, scale],
	);

	const chords = useMemo(() => {
		if (!scale) return [];
		return getDiatonicChords(root, scale);
	}, [root, scale]);

	const nextInScaleFn = useCallback(
		(midi: number) => scale ? nextInScale(midi, root, scale) : Math.min(127, midi + 1),
		[root, scale],
	);

	const prevInScaleFn = useCallback(
		(midi: number) => scale ? prevInScale(midi, root, scale) : Math.max(0, midi - 1),
		[root, scale],
	);

	return {
		root,
		setRoot,
		scale,
		setScale,
		scaleNotes,
		scaleNames: SCALE_NAMES,
		isNoteInScale,
		snapToScale,
		chords,
		nextInScale: nextInScaleFn,
		prevInScale: prevInScaleFn,
	};
}
