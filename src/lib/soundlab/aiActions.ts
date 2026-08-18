import type { AiRequest } from "../ai/types";
import { AI_CREDIT_COSTS } from "../ai/types";
import type { SampleCategory } from "../samples/bridge";

// ── Response Schemas ────────────────────────────────────────

export interface FindSfxResponse {
	suggestions: { query: string; category: string; reason: string }[];
	description: string;
}

export interface CleanAudioResponse {
	steps: { effect: string; params: Record<string, number>; reason: string }[];
	description: string;
}

export interface AiSuggestionResponse {
	suggestions: { action: string; label: string; detail: string }[];
	description: string;
}

// ── Context ─────────────────────────────────────────────────

export interface SoundLabAiContext {
	trackCount: number;
	totalDurationSec: number;
	hasSelection: boolean;
	selectedTrackName?: string;
	availableCategories: SampleCategory[];
}

const SAMPLE_CATEGORIES: SampleCategory[] = [
	"kick", "snare", "hihat", "clap", "perc",
	"bass", "synth", "pad", "fx",
	"vocal", "loop", "one-shot",
];

function formatContext(ctx: SoundLabAiContext): string {
	const lines = [
		`Tracks: ${ctx.trackCount}`,
		`Total duration: ${ctx.totalDurationSec.toFixed(1)}s`,
	];
	if (ctx.hasSelection) lines.push("Has active selection");
	if (ctx.selectedTrackName) lines.push(`Selected track: ${ctx.selectedTrackName}`);
	return lines.join("\n");
}

// ── Request Builders ────────────────────────────────────────

export function buildFindSfxRequest(ctx: SoundLabAiContext, prompt: string): AiRequest {
	const systemPrompt = [
		"You are an audio production assistant helping find sound effects.",
		"Given the user's description, suggest search queries and categories to find matching sounds.",
		`Available categories: ${SAMPLE_CATEGORIES.join(", ")}`,
		"",
		"Project context:",
		formatContext(ctx),
	].join("\n");

	return {
		module: "sound-lab",
		action: "find_sfx",
		context: { systemPrompt, availableCategories: SAMPLE_CATEGORIES },
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["sound-lab:find_sfx"],
	};
}

export function buildCleanAudioRequest(ctx: SoundLabAiContext, prompt: string): AiRequest {
	const trackInfo = ctx.selectedTrackName
		? `Working on track "${ctx.selectedTrackName}"`
		: `Project has ${ctx.trackCount} tracks`;

	const systemPrompt = [
		"You are an audio engineer helping clean up and enhance audio.",
		"Suggest a chain of effects to apply based on the user's description.",
		"Available effects: eq, compressor, gate, limiter, filter, reverb.",
		"Each effect needs numeric parameters appropriate to that effect type.",
		"",
		"Project context:",
		formatContext(ctx),
	].join("\n");

	return {
		module: "sound-lab",
		action: "clean_audio",
		context: { systemPrompt, trackInfo },
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["sound-lab:clean_audio"],
	};
}

export function buildAiSuggestionsRequest(ctx: SoundLabAiContext, prompt: string): AiRequest {
	const systemPrompt = [
		"You are a creative audio production assistant.",
		"Given the user's project state and question, suggest next steps or creative ideas.",
		"Each suggestion should have a short label, a detailed explanation, and an action type.",
		"Action types: add_track, add_effect, adjust_mix, add_sfx, export, other.",
		"",
		"Project context:",
		formatContext(ctx),
	].join("\n");

	return {
		module: "sound-lab",
		action: "ai_suggestions",
		context: { systemPrompt },
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["sound-lab:ai_suggestions"],
	};
}

// ── Response Parsers ────────────────────────────────────────

export function parseFindSfxResponse(data: unknown): FindSfxResponse {
	const raw = data as Record<string, unknown>;
	const suggestions = Array.isArray(raw.suggestions) ? raw.suggestions : [];
	return {
		suggestions: suggestions.slice(0, 8).map((s: Record<string, unknown>) => ({
			query: String(s.query ?? ""),
			category: SAMPLE_CATEGORIES.includes(s.category as SampleCategory)
				? String(s.category)
				: "fx",
			reason: String(s.reason ?? ""),
		})),
		description: String(raw.description ?? ""),
	};
}

export function parseCleanAudioResponse(data: unknown): CleanAudioResponse {
	const raw = data as Record<string, unknown>;
	const steps = Array.isArray(raw.steps) ? raw.steps : [];
	const validEffects = new Set(["eq", "compressor", "gate", "limiter", "filter", "reverb"]);
	return {
		steps: steps.filter((s: Record<string, unknown>) => validEffects.has(String(s.effect))).map((s: Record<string, unknown>) => ({
			effect: String(s.effect),
			params: typeof s.params === "object" && s.params !== null
				? Object.fromEntries(
					Object.entries(s.params as Record<string, unknown>)
						.filter(([, v]) => typeof v === "number")
						.map(([k, v]) => [k, v as number]),
				)
				: {},
			reason: String(s.reason ?? ""),
		})),
		description: String(raw.description ?? ""),
	};
}

export function parseAiSuggestionsResponse(data: unknown): AiSuggestionResponse {
	const raw = data as Record<string, unknown>;
	const suggestions = Array.isArray(raw.suggestions) ? raw.suggestions : [];
	return {
		suggestions: suggestions.slice(0, 5).map((s: Record<string, unknown>) => ({
			action: String(s.action ?? "other"),
			label: String(s.label ?? "Suggestion"),
			detail: String(s.detail ?? ""),
		})),
		description: String(raw.description ?? ""),
	};
}
