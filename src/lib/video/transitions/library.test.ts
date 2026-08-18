import { describe, it, expect } from "vitest";
import {
	serializeTransition,
	deserializeTransition,
	validateTransitionScene,
	createLibraryEntry,
	type LibraryEntry,
} from "./library";
import { createTransitionScene, createMaskShapeNode } from "./types";
import { addNode } from "./sceneGraph";

describe("serializeTransition", () => {
	it("serializes a TransitionScene to a JSON string", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100");
		const scene = addNode(createTransitionScene(), mask);
		const json = serializeTransition(scene);
		expect(typeof json).toBe("string");
		const parsed = JSON.parse(json);
		expect(parsed.id).toBe(scene.id);
		expect(parsed.nodes).toHaveLength(1);
	});
});

describe("deserializeTransition", () => {
	it("round-trips a scene through serialize/deserialize", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100 Z");
		const scene = addNode(createTransitionScene({ name: "Test" }), mask);
		const json = serializeTransition(scene);
		const restored = deserializeTransition(json);
		expect(restored.id).toBe(scene.id);
		expect(restored.name).toBe("Test");
		expect(restored.nodes).toHaveLength(1);
		expect(restored.nodes[0].type).toBe("mask_shape");
	});

	it("throws on invalid JSON", () => {
		expect(() => deserializeTransition("not json")).toThrow();
	});
});

describe("validateTransitionScene", () => {
	it("returns valid for a correct scene", () => {
		const scene = createTransitionScene();
		expect(validateTransitionScene(scene).valid).toBe(true);
	});

	it("returns invalid for missing id", () => {
		const scene = createTransitionScene();
		(scene as any).id = "";
		const result = validateTransitionScene(scene);
		expect(result.valid).toBe(false);
		expect(result.errors.length).toBeGreaterThan(0);
	});

	it("returns invalid for negative duration", () => {
		const scene = createTransitionScene({ durationMs: -100 });
		const result = validateTransitionScene(scene);
		expect(result.valid).toBe(false);
	});
});

describe("createLibraryEntry", () => {
	it("creates a library entry from a scene", () => {
		const scene = createTransitionScene({ name: "My Preset" });
		const entry = createLibraryEntry(scene, ["cool", "custom"]);
		expect(entry.scene).toBe(scene);
		expect(entry.tags).toEqual(["cool", "custom"]);
		expect(entry.name).toBe("My Preset");
		expect(typeof entry.createdAt).toBe("string");
	});
});
