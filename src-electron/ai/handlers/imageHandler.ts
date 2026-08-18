import { getOpenAiClient } from "../openaiClient";
import { registerAiHandler } from "../aiRouter";
import type { AiRequest } from "../../../src/lib/ai/types";
import type { ImageFilters } from "../../../src/lib/imagelab/types";

// ── JSON Schemas for Structured Output ────────────────────

const EDIT_IMAGE_SCHEMA = {
	type: "object" as const,
	properties: {
		filters: {
			type: "object" as const,
			properties: {
				brightness: { type: "number" as const },
				contrast: { type: "number" as const },
				saturation: { type: "number" as const },
				blur: { type: "number" as const },
				grayscale: { type: "number" as const },
				sepia: { type: "number" as const },
			},
			additionalProperties: false,
		},
		suggestion: { type: "string" as const },
	},
	required: ["filters", "suggestion"],
	additionalProperties: false,
};

const SUGGEST_TEXT_SCHEMA = {
	type: "object" as const,
	properties: {
		texts: {
			type: "array" as const,
			items: { type: "string" as const },
		},
		headline: { type: "string" as const },
		subtitle: { type: "string" as const },
	},
	required: ["texts", "headline", "subtitle"],
	additionalProperties: false,
};

// ── Shared Call Helper ────────────────────────────────────

async function callGpt(
	systemPrompt: string,
	userPrompt: string,
	schema: Record<string, unknown>,
	schemaName: string,
): Promise<unknown> {
	const client = getOpenAiClient();

	const response = await client.chat.completions.create({
		model: "gpt-4.1",
		messages: [
			{ role: "system", content: systemPrompt },
			{ role: "user", content: userPrompt },
		],
		response_format: {
			type: "json_schema",
			json_schema: {
				name: schemaName,
				strict: true,
				schema,
			},
		},
		temperature: 0.8,
		max_tokens: 4096,
	});

	const content = response.choices[0]?.message?.content;
	if (!content) throw new Error("Empty response from AI");
	return JSON.parse(content);
}

// ── Size Inference ────────────────────────────────────────

type DallE3Size = "1024x1024" | "1792x1024" | "1024x1792";

function inferSize(width: number, height: number): DallE3Size {
	const ratio = width / height;
	if (ratio > 1.2) return "1792x1024";
	if (ratio < 0.8) return "1024x1792";
	return "1024x1024";
}

// ── Filter Clamping ───────────────────────────────────────

function clampFilters(raw: Record<string, unknown>): Partial<ImageFilters> {
	const out: Partial<ImageFilters> = {};

	if (raw.brightness !== undefined) {
		out.brightness = Math.max(0, Math.min(200, Math.round(Number(raw.brightness) || 100)));
	}
	if (raw.contrast !== undefined) {
		out.contrast = Math.max(0, Math.min(200, Math.round(Number(raw.contrast) || 100)));
	}
	if (raw.saturation !== undefined) {
		out.saturation = Math.max(0, Math.min(200, Math.round(Number(raw.saturation) || 100)));
	}
	if (raw.blur !== undefined) {
		out.blur = Math.max(0, Math.min(20, Number(raw.blur) || 0));
	}
	if (raw.grayscale !== undefined) {
		out.grayscale = Math.max(0, Math.min(100, Math.round(Number(raw.grayscale) || 0)));
	}
	if (raw.sepia !== undefined) {
		out.sepia = Math.max(0, Math.min(100, Math.round(Number(raw.sepia) || 0)));
	}

	return out;
}

// ── Handler Registration ──────────────────────────────────

export function registerImageLabHandlers(): void {
	registerAiHandler("image-lab:generate_image", async (request: AiRequest) => {
		const ctx = request.context as { canvasWidth: number; canvasHeight: number };
		const client = getOpenAiClient();

		const size = inferSize(ctx.canvasWidth ?? 1080, ctx.canvasHeight ?? 1080);

		const response = await client.images.generate({
			model: "dall-e-3",
			prompt: request.prompt,
			n: 1,
			size,
			quality: "standard",
			response_format: "url",
		});

		return {
			imageUrl: response.data[0]?.url ?? "",
			revisedPrompt: response.data[0]?.revised_prompt ?? request.prompt,
		};
	});

	registerAiHandler("image-lab:edit_image", async (request: AiRequest) => {
		const ctx = request.context as {
			currentFilters: ImageFilters;
			elementDescription: string;
		};

		const systemPrompt = [
			"You are an image editor. Given the current image filters and a user instruction, suggest new filter values.",
			"",
			"Filter value ranges:",
			"  brightness: 0-200 (100 = neutral)",
			"  contrast: 0-200 (100 = neutral)",
			"  saturation: 0-200 (100 = neutral)",
			"  blur: 0-20 (0 = no blur, in pixels)",
			"  grayscale: 0-100 (0 = full color, 100 = fully gray)",
			"  sepia: 0-100 (0 = off, 100 = fully sepia)",
			"",
			"Current filter values:",
			JSON.stringify(ctx.currentFilters, null, 2),
			"",
			`Image element: ${ctx.elementDescription}`,
			"",
			"Only include filter properties that need to change. Provide a brief explanation in 'suggestion'.",
		].join("\n");

		const raw = await callGpt(systemPrompt, request.prompt, EDIT_IMAGE_SCHEMA, "image_edit") as Record<string, unknown>;
		const rawFilters = (raw.filters ?? {}) as Record<string, unknown>;

		return {
			filters: clampFilters(rawFilters),
			suggestion: typeof raw.suggestion === "string" ? raw.suggestion : "",
		};
	});

	registerAiHandler("image-lab:suggest_text", async (request: AiRequest) => {
		const ctx = request.context as {
			purpose: string;
			existingTexts: string[];
		};

		const systemPrompt = [
			"You are a creative copywriter. Generate text content for a graphic design canvas.",
			`Canvas purpose: ${ctx.purpose}`,
			ctx.existingTexts.length > 0
				? `Existing text on canvas:\n${ctx.existingTexts.map((t) => `  - "${t}"`).join("\n")}`
				: "The canvas has no existing text.",
			"",
			"Return:",
			"  texts: array of all suggested text strings (including headline and subtitle)",
			"  headline: the main headline text",
			"  subtitle: the supporting subtitle or tagline",
			"Keep text concise and impactful. Match the tone and purpose of the canvas.",
		].join("\n");

		return callGpt(systemPrompt, request.prompt, SUGGEST_TEXT_SCHEMA, "suggest_text");
	});
}
