import { describe, it, expect } from "vitest";
import {
	buildFindSfxRequest,
	buildCleanAudioRequest,
	buildAiSuggestionsRequest,
	parseFindSfxResponse,
	parseCleanAudioResponse,
	parseAiSuggestionsResponse,
	type SoundLabAiContext,
} from "./aiActions";

const BASE_CONTEXT: SoundLabAiContext = {
	trackCount: 3,
	totalDurationSec: 45.2,
	hasSelection: false,
	availableCategories: ["kick", "snare", "hihat", "fx", "vocal"],
};

// ── Request Builders ────────────────────────────────────────

describe("buildFindSfxRequest", () => {
	it("creates a valid AI request for sound-lab:find_sfx", () => {
		const req = buildFindSfxRequest(BASE_CONTEXT, "whoosh transition");
		expect(req.module).toBe("sound-lab");
		expect(req.action).toBe("find_sfx");
		expect(req.prompt).toBe("whoosh transition");
		expect(req.estimatedCredits).toBe(1);
		expect(req.context.systemPrompt).toContain("sound effects");
	});

	it("includes track count in system prompt", () => {
		const req = buildFindSfxRequest(BASE_CONTEXT, "test");
		expect(req.context.systemPrompt).toContain("Tracks: 3");
	});
});

describe("buildCleanAudioRequest", () => {
	it("creates a valid AI request for sound-lab:clean_audio", () => {
		const req = buildCleanAudioRequest(BASE_CONTEXT, "remove background noise");
		expect(req.module).toBe("sound-lab");
		expect(req.action).toBe("clean_audio");
		expect(req.estimatedCredits).toBe(2);
		expect(req.context.systemPrompt).toContain("audio engineer");
	});

	it("includes selected track name when present", () => {
		const ctx = { ...BASE_CONTEXT, selectedTrackName: "Vocals" };
		const req = buildCleanAudioRequest(ctx, "clean up");
		expect(req.context.systemPrompt).toContain("Vocals");
	});
});

describe("buildAiSuggestionsRequest", () => {
	it("creates a valid AI request for sound-lab:ai_suggestions", () => {
		const req = buildAiSuggestionsRequest(BASE_CONTEXT, "what should I add next?");
		expect(req.module).toBe("sound-lab");
		expect(req.action).toBe("ai_suggestions");
		expect(req.estimatedCredits).toBe(1);
		expect(req.context.systemPrompt).toContain("creative");
	});

	it("includes selection state in context", () => {
		const ctx = { ...BASE_CONTEXT, hasSelection: true };
		const req = buildAiSuggestionsRequest(ctx, "ideas");
		expect(req.context.systemPrompt).toContain("selection");
	});
});

// ── Response Parsers ────────────────────────────────────────

describe("parseFindSfxResponse", () => {
	it("parses valid response", () => {
		const result = parseFindSfxResponse({
			suggestions: [
				{ query: "whoosh", category: "fx", reason: "transition sound" },
				{ query: "swoosh wind", category: "vocal", reason: "soft transition" },
			],
			description: "Found transition sounds",
		});
		expect(result.suggestions).toHaveLength(2);
		expect(result.suggestions[0].query).toBe("whoosh");
		expect(result.suggestions[0].category).toBe("fx");
		expect(result.description).toBe("Found transition sounds");
	});

	it("clamps suggestions to max 8", () => {
		const many = Array.from({ length: 12 }, (_, i) => ({
			query: `q${i}`, category: "fx", reason: `r${i}`,
		}));
		const result = parseFindSfxResponse({ suggestions: many, description: "" });
		expect(result.suggestions).toHaveLength(8);
	});

	it("defaults invalid category to fx", () => {
		const result = parseFindSfxResponse({
			suggestions: [{ query: "test", category: "invalid_cat", reason: "test" }],
			description: "",
		});
		expect(result.suggestions[0].category).toBe("fx");
	});

	it("handles missing data gracefully", () => {
		const result = parseFindSfxResponse({});
		expect(result.suggestions).toHaveLength(0);
		expect(result.description).toBe("");
	});
});

describe("parseCleanAudioResponse", () => {
	it("parses valid response", () => {
		const result = parseCleanAudioResponse({
			steps: [
				{ effect: "eq", params: { lowCut: 80, highShelf: -3 }, reason: "Remove rumble" },
				{ effect: "compressor", params: { threshold: -20, ratio: 4 }, reason: "Even out dynamics" },
			],
			description: "Applied cleanup chain",
		});
		expect(result.steps).toHaveLength(2);
		expect(result.steps[0].effect).toBe("eq");
		expect(result.steps[0].params.lowCut).toBe(80);
	});

	it("filters out invalid effect types", () => {
		const result = parseCleanAudioResponse({
			steps: [
				{ effect: "eq", params: {}, reason: "ok" },
				{ effect: "fake_effect", params: {}, reason: "invalid" },
				{ effect: "limiter", params: {}, reason: "ok" },
			],
			description: "",
		});
		expect(result.steps).toHaveLength(2);
		expect(result.steps.map((s) => s.effect)).toEqual(["eq", "limiter"]);
	});

	it("handles missing params gracefully", () => {
		const result = parseCleanAudioResponse({
			steps: [{ effect: "gate", params: null, reason: "test" }],
			description: "",
		});
		expect(result.steps[0].params).toEqual({});
	});
});

describe("parseAiSuggestionsResponse", () => {
	it("parses valid response", () => {
		const result = parseAiSuggestionsResponse({
			suggestions: [
				{ action: "add_effect", label: "Add reverb", detail: "Try a short reverb on vocals" },
				{ action: "add_track", label: "Add bass", detail: "Project needs low end" },
			],
			description: "Here are some ideas",
		});
		expect(result.suggestions).toHaveLength(2);
		expect(result.suggestions[0].label).toBe("Add reverb");
	});

	it("clamps to max 5 suggestions", () => {
		const many = Array.from({ length: 10 }, (_, i) => ({
			action: "other", label: `Idea ${i}`, detail: `Detail ${i}`,
		}));
		const result = parseAiSuggestionsResponse({ suggestions: many, description: "" });
		expect(result.suggestions).toHaveLength(5);
	});

	it("handles empty input", () => {
		const result = parseAiSuggestionsResponse({});
		expect(result.suggestions).toHaveLength(0);
		expect(result.description).toBe("");
	});
});
