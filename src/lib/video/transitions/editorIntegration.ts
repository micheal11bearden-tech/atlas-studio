import type { TransitionScene } from "./types";

interface EditorStateWithCustomTransitions {
	clipTransitions: Record<string, { type: string; durationMs: number; easing?: string }>;
	customTransitions: Record<string, TransitionScene>;
}

export function applyCustomTransition<T extends EditorStateWithCustomTransitions>(
	state: T,
	clipId: string,
	scene: TransitionScene,
): T {
	return {
		...state,
		clipTransitions: {
			...state.clipTransitions,
			[clipId]: {
				type: "custom",
				durationMs: scene.durationMs,
			},
		},
		customTransitions: {
			...state.customTransitions,
			[clipId]: scene,
		},
	};
}

export function removeCustomTransition<T extends EditorStateWithCustomTransitions>(
	state: T,
	clipId: string,
): T {
	const clipTransitions = { ...state.clipTransitions };
	delete clipTransitions[clipId];

	const customTransitions = { ...state.customTransitions };
	delete customTransitions[clipId];

	return { ...state, clipTransitions, customTransitions };
}

export function getCustomTransition(
	state: EditorStateWithCustomTransitions,
	clipId: string,
): TransitionScene | undefined {
	return state.customTransitions[clipId];
}
