import { useState, useRef, useCallback } from "react";

const MAX_HISTORY = 50;

export interface UseHistoryResult<T> {
	state: T;
	setState: React.Dispatch<React.SetStateAction<T>>;
	setStateSilent: React.Dispatch<React.SetStateAction<T>>;
	undo: () => void;
	redo: () => void;
	canUndo: boolean;
	canRedo: boolean;
	resetHistory: (initial: T) => void;
}

function resolveAction<T>(action: React.SetStateAction<T>, prev: T): T {
	return typeof action === "function"
		? (action as (prev: T) => T)(prev)
		: action;
}

export function useHistory<T>(initialValue: T | (() => T)): UseHistoryResult<T> {
	const [present, setPresent] = useState<T>(initialValue);
	const pastRef = useRef<T[]>([]);
	const futureRef = useRef<T[]>([]);

	const setState: React.Dispatch<React.SetStateAction<T>> = useCallback((action) => {
		setPresent((prev) => {
			const next = resolveAction(action, prev);
			if (next === prev) return prev;
			pastRef.current = [...pastRef.current.slice(-(MAX_HISTORY - 1)), prev];
			futureRef.current = [];
			return next;
		});
	}, []);

	const setStateSilent: React.Dispatch<React.SetStateAction<T>> = useCallback((action) => {
		setPresent((prev) => resolveAction(action, prev));
	}, []);

	const undo = useCallback(() => {
		setPresent((prev) => {
			if (pastRef.current.length === 0) return prev;
			const previous = pastRef.current[pastRef.current.length - 1];
			pastRef.current = pastRef.current.slice(0, -1);
			futureRef.current = [...futureRef.current, prev];
			return previous;
		});
	}, []);

	const redo = useCallback(() => {
		setPresent((prev) => {
			if (futureRef.current.length === 0) return prev;
			const next = futureRef.current[futureRef.current.length - 1];
			futureRef.current = futureRef.current.slice(0, -1);
			pastRef.current = [...pastRef.current, prev];
			return next;
		});
	}, []);

	const resetHistory = useCallback((initial: T) => {
		pastRef.current = [];
		futureRef.current = [];
		setPresent(initial);
	}, []);

	return {
		state: present,
		setState,
		setStateSilent,
		undo,
		redo,
		canUndo: pastRef.current.length > 0,
		canRedo: futureRef.current.length > 0,
		resetHistory,
	};
}
