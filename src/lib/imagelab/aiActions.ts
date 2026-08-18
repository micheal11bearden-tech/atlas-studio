import type { AiRequest } from "../ai/types";
import { AI_CREDIT_COSTS } from "../ai/types";
import type { ImageFilters } from "./types";

// ── Response Types ────────────────────────────────────────

export interface GenerateImageResult {
	imageUrl: string;
	revisedPrompt: string;
}

export interface EditImageResult {
	filters: Partial<ImageFilters>;
	suggestion: string;
}

export interface SuggestTextResult {
	texts: string[];
	headline: string;
	subtitle: string;
}

// ── Request Builders ──────────────────────────────────────

export function buildGenerateImageRequest(
	prompt: string,
	canvasWidth: number,
	canvasHeight: number,
): AiRequest {
	return {
		module: "image-lab",
		action: "generate_image",
		context: {
			canvasWidth,
			canvasHeight,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["image-lab:generate_image"],
	};
}

export function buildEditImageRequest(
	prompt: string,
	currentFilters: ImageFilters,
	elementDescription: string,
): AiRequest {
	return {
		module: "image-lab",
		action: "edit_image",
		context: {
			currentFilters,
			elementDescription,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["image-lab:edit_image"],
	};
}

export function buildSuggestTextRequest(
	prompt: string,
	purpose: string,
	existingTexts: string[],
): AiRequest {
	return {
		module: "image-lab",
		action: "suggest_text",
		context: {
			purpose,
			existingTexts,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["image-lab:suggest_text"],
	};
}

// ── Response Parsers ──────────────────────────────────────

export function parseGenerateImageResponse(data: unknown): GenerateImageResult {
	const fallback: GenerateImageResult = { imageUrl: "", revisedPrompt: "" };

	if (!data || typeof data !== "object") return fallback;
	const d = data as Record<string, unknown>;

	return {
		imageUrl: typeof d.imageUrl === "string" ? d.imageUrl : "",
		revisedPrompt: typeof d.revisedPrompt === "string" ? d.revisedPrompt : "",
	};
}

export function parseEditImageResponse(data: unknown): EditImageResult {
	const fallback: EditImageResult = { filters: {}, suggestion: "" };

	if (!data || typeof data !== "object") return fallback;
	const d = data as Record<string, unknown>;

	const filters: Partial<ImageFilters> = {};

	if (d.filters && typeof d.filters === "object") {
		const raw = d.filters as Record<string, unknown>;

		if (raw.brightness !== undefined) {
			filters.brightness = clampPercent(raw.brightness);
		}
		if (raw.contrast !== undefined) {
			filters.contrast = clampPercent(raw.contrast);
		}
		if (raw.saturation !== undefined) {
			filters.saturation = clampPercent(raw.saturation);
		}
		if (raw.blur !== undefined) {
			filters.blur = clampBlur(raw.blur);
		}
		if (raw.grayscale !== undefined) {
			filters.grayscale = clampZeroHundred(raw.grayscale);
		}
		if (raw.sepia !== undefined) {
			filters.sepia = clampZeroHundred(raw.sepia);
		}
	}

	return {
		filters,
		suggestion: typeof d.suggestion === "string" ? d.suggestion : "",
	};
}

export function parseSuggestTextResponse(data: unknown): SuggestTextResult {
	const fallback: SuggestTextResult = { texts: [], headline: "", subtitle: "" };

	if (!data || typeof data !== "object") return fallback;
	const d = data as Record<string, unknown>;

	const texts = Array.isArray(d.texts)
		? (d.texts as unknown[]).filter((t) => typeof t === "string") as string[]
		: [];

	return {
		texts,
		headline: typeof d.headline === "string" ? d.headline : "",
		subtitle: typeof d.subtitle === "string" ? d.subtitle : "",
	};
}

// ── Helpers ───────────────────────────────────────────────

// brightness, contrast, saturation: 0-200 (100 = neutral)
function clampPercent(v: unknown): number {
	return Math.max(0, Math.min(200, Math.round(Number(v) || 100)));
}

// blur: 0-20px
function clampBlur(v: unknown): number {
	return Math.max(0, Math.min(20, Number(v) || 0));
}

// grayscale, sepia: 0-100
function clampZeroHundred(v: unknown): number {
	return Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
}
