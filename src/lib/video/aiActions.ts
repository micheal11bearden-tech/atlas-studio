import type { AiRequest } from "../ai/types";
import { AI_CREDIT_COSTS } from "../ai/types";

// ── Exported Types ────────────────────────────────────────

export interface AssemblyClip {
	clipIndex: number;
	trimStart: number;
	trimEnd: number;
	transitionType: string;
	transitionDurationMs: number;
}

export interface AssemblyResult {
	clips: AssemblyClip[];
	description: string;
}

export interface TransitionSuggestion {
	afterClipIndex: number;
	type: string;
	durationMs: number;
	reason: string;
}

export interface TransitionsResult {
	transitions: TransitionSuggestion[];
	description: string;
}

// ── Clip Descriptor ───────────────────────────────────────

export interface ClipDescriptor {
	name: string;
	type: string;
	durationSec: number;
}

// ── Request Builders ──────────────────────────────────────

function formatClipList(clips: ClipDescriptor[]): string {
	return clips
		.map((c, i) => `  [${i}] "${c.name}" (${c.type}, ${c.durationSec.toFixed(1)}s)`)
		.join("\n");
}

export function buildAssemblyRequest(
	clips: ClipDescriptor[],
	style: string,
	prompt?: string,
): AiRequest {
	const systemPrompt = [
		"You are an AI video editor that arranges clips into a compelling sequence.",
		`Style: ${style}`,
		"",
		`Available clips (${clips.length} total):`,
		formatClipList(clips),
		"",
		"Instructions:",
		"- Select and order the clips to create an engaging video in the requested style.",
		"- Set trimStart and trimEnd (in seconds) to use the best portion of each clip.",
		"  trimEnd must be > trimStart and within the clip duration.",
		"- Choose appropriate transitions between clips.",
		"  Transition types include: none, crossfade, dissolve, fade_black, fade_white,",
		"  wipe_left, wipe_right, slide_left, slide_right, zoom_in.",
		"- transitionDurationMs must be between 100 and 3000.",
		"- clipIndex must be a valid index (0 to " + (clips.length - 1) + ").",
		"- Provide a brief description of your editorial choices.",
	].join("\n");

	return {
		module: "video-studio",
		action: "ai_assembly",
		context: {
			systemPrompt,
			clips,
		},
		prompt: prompt ?? `Assemble these clips in a ${style} style.`,
		estimatedCredits: AI_CREDIT_COSTS["video-studio:ai_assembly"] ?? 5,
	};
}

export function buildSuggestTransitionsRequest(
	clips: ClipDescriptor[],
	currentTransitions: { type: string }[],
	prompt?: string,
): AiRequest {
	const systemPrompt = [
		"You are an AI video editor that suggests better transitions between clips.",
		"",
		`Clips in current sequence (${clips.length} total):`,
		formatClipList(clips),
		"",
		"Current transitions:",
		currentTransitions.map((t, i) => `  After clip [${i}]: ${t.type}`).join("\n") || "  (none defined)",
		"",
		"Instructions:",
		"- Suggest improved transitions between the clips.",
		"- afterClipIndex refers to the clip BEFORE the cut (0-based).",
		"  Valid range: 0 to " + (clips.length - 2) + " (no transition needed after the last clip).",
		"- Transition types: none, crossfade, dissolve, fade_black, fade_white,",
		"  wipe_left, wipe_right, slide_left, slide_right, zoom_in.",
		"- durationMs must be between 100 and 3000.",
		"- Provide a reason for each suggestion and a brief overall description.",
	].join("\n");

	return {
		module: "video-studio",
		action: "suggest_transitions",
		context: {
			systemPrompt,
			clips,
			currentTransitions,
		},
		prompt: prompt ?? "Suggest better transitions for this video.",
		estimatedCredits: AI_CREDIT_COSTS["video-studio:suggest_transitions"] ?? 1,
	};
}

// ── Response Parsers ──────────────────────────────────────

const TRANSITION_DURATION_MIN = 100;
const TRANSITION_DURATION_MAX = 3000;

export function parseAssemblyResponse(data: unknown, clipCount: number): AssemblyResult {
	const fallback: AssemblyResult = { clips: [], description: "" };

	if (!data || typeof data !== "object") return fallback;
	const d = data as Record<string, unknown>;

	const description = typeof d.description === "string" ? d.description : "";
	if (!Array.isArray(d.clips)) return { clips: [], description };

	const clips: AssemblyClip[] = [];
	for (const item of d.clips) {
		if (!item || typeof item !== "object") continue;
		const c = item as Record<string, unknown>;

		const clipIndex = typeof c.clipIndex === "number" ? Math.round(c.clipIndex) : -1;
		if (clipIndex < 0 || clipIndex >= clipCount) continue;

		const trimStart = Math.max(0, Number(c.trimStart) || 0);
		const trimEnd = Number(c.trimEnd) || 0;
		if (trimEnd <= trimStart) continue;

		const transitionType = typeof c.transitionType === "string" && c.transitionType ? c.transitionType : "none";
		const transitionDurationMs = Math.round(
			Math.max(
				TRANSITION_DURATION_MIN,
				Math.min(TRANSITION_DURATION_MAX, Number(c.transitionDurationMs) || 500),
			),
		);

		clips.push({ clipIndex, trimStart, trimEnd, transitionType, transitionDurationMs });
	}

	return { clips, description };
}

export function parseTransitionsResponse(data: unknown, clipCount: number): TransitionsResult {
	const fallback: TransitionsResult = { transitions: [], description: "" };

	if (!data || typeof data !== "object") return fallback;
	const d = data as Record<string, unknown>;

	const description = typeof d.description === "string" ? d.description : "";
	if (!Array.isArray(d.transitions)) return { transitions: [], description };

	const maxAfterIndex = clipCount - 2;
	const transitions: TransitionSuggestion[] = [];

	for (const item of d.transitions) {
		if (!item || typeof item !== "object") continue;
		const t = item as Record<string, unknown>;

		const afterClipIndex = typeof t.afterClipIndex === "number" ? Math.round(t.afterClipIndex) : -1;
		if (afterClipIndex < 0 || afterClipIndex > maxAfterIndex) continue;

		const type = typeof t.type === "string" && t.type ? t.type : "none";
		const durationMs = Math.round(
			Math.max(
				TRANSITION_DURATION_MIN,
				Math.min(TRANSITION_DURATION_MAX, Number(t.durationMs) || 500),
			),
		);
		const reason = typeof t.reason === "string" ? t.reason : "";

		transitions.push({ afterClipIndex, type, durationMs, reason });
	}

	return { transitions, description };
}
