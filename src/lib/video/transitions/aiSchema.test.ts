import { describe, it, expect } from "vitest";
import {
	TRANSITION_SCENE_SCHEMA,
	buildTransitionPrompt,
	parseAiTransitionResponse,
} from "./aiSchema";
import { createTransitionScene, createMaskShapeNode } from "./types";
import { addNode } from "./sceneGraph";

describe("TRANSITION_SCENE_SCHEMA", () => {
	it("has required top-level properties", () => {
		const props = TRANSITION_SCENE_SCHEMA.properties;
		expect(props).toHaveProperty("name");
		expect(props).toHaveProperty("durationMs");
		expect(props).toHaveProperty("reveal");
		expect(props).toHaveProperty("nodes");
	});

	it("defines node types in nodes array", () => {
		const nodesSchema = TRANSITION_SCENE_SCHEMA.properties.nodes;
		expect(nodesSchema.type).toBe("array");
	});
});

describe("buildTransitionPrompt", () => {
	it("includes the user prompt in the system message", () => {
		const result = buildTransitionPrompt("glitchy star reveal", {
			width: 1920,
			height: 1080,
			durationMs: 1000,
		});
		expect(result.systemPrompt).toContain("transition");
		expect(result.userPrompt).toContain("glitchy star reveal");
	});

	it("includes resolution info in context", () => {
		const result = buildTransitionPrompt("simple fade", {
			width: 1920,
			height: 1080,
			durationMs: 800,
		});
		expect(result.systemPrompt).toContain("1920");
		expect(result.systemPrompt).toContain("1080");
	});
});

describe("parseAiTransitionResponse", () => {
	it("parses a valid AI response into a TransitionScene", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100 Z");
		const scene = addNode(createTransitionScene({ name: "AI Generated" }), mask);
		const json = JSON.stringify(scene);
		const parsed = parseAiTransitionResponse(json);
		expect(parsed.name).toBe("AI Generated");
		expect(parsed.nodes).toHaveLength(1);
	});

	it("throws on invalid response", () => {
		expect(() => parseAiTransitionResponse("{}")).toThrow();
	});
});
