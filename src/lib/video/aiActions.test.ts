import { describe, it, expect } from "vitest";
import {
	buildAssemblyRequest,
	buildSuggestTransitionsRequest,
	parseAssemblyResponse,
	parseTransitionsResponse,
} from "./aiActions";

// ── Fixtures ──────────────────────────────────────────────

const sampleClips = [
	{ name: "Intro.mp4", type: "video", durationSec: 10 },
	{ name: "Main.mp4", type: "video", durationSec: 30 },
	{ name: "Outro.mp4", type: "video", durationSec: 8 },
];

// ── buildAssemblyRequest ──────────────────────────────────

describe("buildAssemblyRequest", () => {
	it("builds a valid AiRequest with correct module and action", () => {
		const req = buildAssemblyRequest(sampleClips, "Cinematic");
		expect(req.module).toBe("video-studio");
		expect(req.action).toBe("ai_assembly");
		expect(req.estimatedCredits).toBe(5);
	});

	it("includes clip names in the system prompt", () => {
		const req = buildAssemblyRequest(sampleClips, "Cinematic");
		const sys = req.context.systemPrompt as string;
		expect(sys).toContain("Intro.mp4");
		expect(sys).toContain("Main.mp4");
		expect(sys).toContain("Outro.mp4");
	});

	it("includes style in the system prompt", () => {
		const req = buildAssemblyRequest(sampleClips, "Fast Cuts");
		const sys = req.context.systemPrompt as string;
		expect(sys).toContain("Fast Cuts");
	});

	it("uses default prompt when none provided", () => {
		const req = buildAssemblyRequest(sampleClips, "Documentary");
		expect(req.prompt).toContain("Documentary");
	});

	it("uses custom prompt when provided", () => {
		const req = buildAssemblyRequest(sampleClips, "Cinematic", "Make it epic");
		expect(req.prompt).toBe("Make it epic");
	});

	it("passes clips in context", () => {
		const req = buildAssemblyRequest(sampleClips, "Cinematic");
		expect(req.context.clips).toBe(sampleClips);
	});
});

// ── buildSuggestTransitionsRequest ───────────────────────

describe("buildSuggestTransitionsRequest", () => {
	it("builds a valid AiRequest with correct module and action", () => {
		const req = buildSuggestTransitionsRequest(sampleClips, [{ type: "none" }, { type: "none" }]);
		expect(req.module).toBe("video-studio");
		expect(req.action).toBe("suggest_transitions");
		expect(req.estimatedCredits).toBe(1);
	});

	it("includes clip names in the system prompt", () => {
		const req = buildSuggestTransitionsRequest(sampleClips, []);
		const sys = req.context.systemPrompt as string;
		expect(sys).toContain("Intro.mp4");
		expect(sys).toContain("Outro.mp4");
	});

	it("includes current transition types in the system prompt", () => {
		const req = buildSuggestTransitionsRequest(sampleClips, [{ type: "crossfade" }, { type: "dissolve" }]);
		const sys = req.context.systemPrompt as string;
		expect(sys).toContain("crossfade");
		expect(sys).toContain("dissolve");
	});

	it("uses custom prompt when provided", () => {
		const req = buildSuggestTransitionsRequest(sampleClips, [], "Use dynamic transitions");
		expect(req.prompt).toBe("Use dynamic transitions");
	});
});

// ── parseAssemblyResponse ─────────────────────────────────

describe("parseAssemblyResponse", () => {
	it("handles a valid response", () => {
		const data = {
			clips: [
				{ clipIndex: 0, trimStart: 0, trimEnd: 8, transitionType: "crossfade", transitionDurationMs: 500 },
				{ clipIndex: 2, trimStart: 1, trimEnd: 7, transitionType: "none", transitionDurationMs: 200 },
			],
			description: "Cinematic intro-to-outro sequence",
		};
		const result = parseAssemblyResponse(data, 3);
		expect(result.clips.length).toBe(2);
		expect(result.clips[0].clipIndex).toBe(0);
		expect(result.clips[0].trimEnd).toBe(8);
		expect(result.clips[1].clipIndex).toBe(2);
		expect(result.description).toBe("Cinematic intro-to-outro sequence");
	});

	it("filters out clips with invalid (out-of-range) clip indices", () => {
		const data = {
			clips: [
				{ clipIndex: 0, trimStart: 0, trimEnd: 5, transitionType: "none", transitionDurationMs: 300 },
				{ clipIndex: 5, trimStart: 0, trimEnd: 5, transitionType: "none", transitionDurationMs: 300 },
				{ clipIndex: -1, trimStart: 0, trimEnd: 5, transitionType: "none", transitionDurationMs: 300 },
			],
			description: "Test",
		};
		const result = parseAssemblyResponse(data, 3);
		expect(result.clips.length).toBe(1);
		expect(result.clips[0].clipIndex).toBe(0);
	});

	it("filters out clips where trimEnd <= trimStart", () => {
		const data = {
			clips: [
				{ clipIndex: 0, trimStart: 5, trimEnd: 5, transitionType: "none", transitionDurationMs: 300 },
				{ clipIndex: 1, trimStart: 5, trimEnd: 3, transitionType: "none", transitionDurationMs: 300 },
				{ clipIndex: 2, trimStart: 0, trimEnd: 8, transitionType: "none", transitionDurationMs: 300 },
			],
			description: "Test",
		};
		const result = parseAssemblyResponse(data, 3);
		expect(result.clips.length).toBe(1);
		expect(result.clips[0].clipIndex).toBe(2);
	});

	it("clamps transitionDurationMs to 100-3000", () => {
		const data = {
			clips: [
				{ clipIndex: 0, trimStart: 0, trimEnd: 5, transitionType: "crossfade", transitionDurationMs: 9999 },
				{ clipIndex: 1, trimStart: 0, trimEnd: 5, transitionType: "dissolve", transitionDurationMs: 10 },
			],
			description: "",
		};
		const result = parseAssemblyResponse(data, 3);
		expect(result.clips[0].transitionDurationMs).toBe(3000);
		expect(result.clips[1].transitionDurationMs).toBe(100);
	});

	it("returns empty clips on null/undefined input", () => {
		expect(parseAssemblyResponse(null, 3).clips).toEqual([]);
		expect(parseAssemblyResponse(undefined, 3).clips).toEqual([]);
	});

	it("returns empty clips when clips field is missing", () => {
		const result = parseAssemblyResponse({ description: "No clips" }, 3);
		expect(result.clips).toEqual([]);
		expect(result.description).toBe("No clips");
	});

	it("defaults transitionType to 'none' when missing", () => {
		const data = {
			clips: [
				{ clipIndex: 0, trimStart: 0, trimEnd: 5, transitionType: "", transitionDurationMs: 300 },
			],
			description: "",
		};
		const result = parseAssemblyResponse(data, 3);
		expect(result.clips[0].transitionType).toBe("none");
	});
});

// ── parseTransitionsResponse ──────────────────────────────

describe("parseTransitionsResponse", () => {
	it("handles a valid response", () => {
		const data = {
			transitions: [
				{ afterClipIndex: 0, type: "crossfade", durationMs: 800, reason: "Smooth cut between scenes" },
				{ afterClipIndex: 1, type: "dissolve", durationMs: 600, reason: "Soft ending" },
			],
			description: "Dynamic transitions for cinematic feel",
		};
		const result = parseTransitionsResponse(data, 3);
		expect(result.transitions.length).toBe(2);
		expect(result.transitions[0].afterClipIndex).toBe(0);
		expect(result.transitions[0].type).toBe("crossfade");
		expect(result.transitions[1].durationMs).toBe(600);
		expect(result.description).toBe("Dynamic transitions for cinematic feel");
	});

	it("filters out transitions with invalid afterClipIndex", () => {
		const data = {
			transitions: [
				{ afterClipIndex: 0, type: "crossfade", durationMs: 500, reason: "ok" },
				{ afterClipIndex: 2, type: "dissolve", durationMs: 500, reason: "out of range — last clip" },
				{ afterClipIndex: 5, type: "none", durationMs: 500, reason: "way out of range" },
				{ afterClipIndex: -1, type: "none", durationMs: 500, reason: "negative" },
			],
			description: "",
		};
		// 3 clips => valid afterClipIndex is 0 or 1 (max = clipCount - 2 = 1)
		const result = parseTransitionsResponse(data, 3);
		expect(result.transitions.length).toBe(1);
		expect(result.transitions[0].afterClipIndex).toBe(0);
	});

	it("clamps durationMs to 100-3000", () => {
		const data = {
			transitions: [
				{ afterClipIndex: 0, type: "fade_black", durationMs: 50, reason: "too short" },
				{ afterClipIndex: 1, type: "fade_white", durationMs: 9000, reason: "too long" },
			],
			description: "",
		};
		const result = parseTransitionsResponse(data, 4);
		expect(result.transitions[0].durationMs).toBe(100);
		expect(result.transitions[1].durationMs).toBe(3000);
	});

	it("returns empty transitions on null/undefined input", () => {
		expect(parseTransitionsResponse(null, 3).transitions).toEqual([]);
		expect(parseTransitionsResponse(undefined, 3).transitions).toEqual([]);
	});

	it("returns empty transitions when transitions field is missing", () => {
		const result = parseTransitionsResponse({ description: "No transitions" }, 3);
		expect(result.transitions).toEqual([]);
	});

	it("defaults type to 'none' when empty string provided", () => {
		const data = {
			transitions: [
				{ afterClipIndex: 0, type: "", durationMs: 500, reason: "empty type" },
			],
			description: "",
		};
		const result = parseTransitionsResponse(data, 3);
		expect(result.transitions[0].type).toBe("none");
	});
});
