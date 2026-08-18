import { describe, it, expect } from "vitest";
import {
	applyCustomTransition,
	removeCustomTransition,
	getCustomTransition,
} from "./editorIntegration";
import { createTransitionScene, createMaskShapeNode } from "./types";
import { addNode } from "./sceneGraph";
import type { TransitionScene } from "./types";

interface EditorStateWithCustomTransitions {
	clipTransitions: Record<string, any>;
	customTransitions: Record<string, TransitionScene>;
}

function makeState(): EditorStateWithCustomTransitions {
	return {
		clipTransitions: {},
		customTransitions: {},
	};
}

describe("applyCustomTransition", () => {
	it("stores a TransitionScene keyed by clipId", () => {
		const state = makeState();
		const mask = createMaskShapeNode("M 0 0 L 100 100 Z");
		const scene = addNode(createTransitionScene(), mask);
		const updated = applyCustomTransition(state, "clip-1", scene);
		expect(updated.customTransitions["clip-1"]).toBe(scene);
	});

	it("sets the clipTransition type to 'custom'", () => {
		const state = makeState();
		const scene = createTransitionScene();
		const updated = applyCustomTransition(state, "clip-2", scene);
		expect(updated.clipTransitions["clip-2"].type).toBe("custom");
		expect(updated.clipTransitions["clip-2"].durationMs).toBe(scene.durationMs);
	});

	it("does not mutate original state", () => {
		const state = makeState();
		const scene = createTransitionScene();
		applyCustomTransition(state, "clip-1", scene);
		expect(state.customTransitions).toEqual({});
	});
});

describe("removeCustomTransition", () => {
	it("removes the custom transition", () => {
		const state = makeState();
		const scene = createTransitionScene();
		const withTransition = applyCustomTransition(state, "clip-1", scene);
		const removed = removeCustomTransition(withTransition, "clip-1");
		expect(removed.customTransitions["clip-1"]).toBeUndefined();
		expect(removed.clipTransitions["clip-1"]).toBeUndefined();
	});
});

describe("getCustomTransition", () => {
	it("returns the scene for a given clipId", () => {
		const state = makeState();
		const scene = createTransitionScene({ name: "Test" });
		const updated = applyCustomTransition(state, "clip-1", scene);
		expect(getCustomTransition(updated, "clip-1")?.name).toBe("Test");
	});

	it("returns undefined for non-custom clip", () => {
		expect(getCustomTransition(makeState(), "clip-1")).toBeUndefined();
	});
});
