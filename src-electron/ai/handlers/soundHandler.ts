import { getOpenAiClient } from "../openaiClient";
import { registerAiHandler } from "../aiRouter";
import type { AiRequest } from "../../../src/lib/ai/types";

// ── JSON Schemas for Structured Output ────────────────────

const FIND_SFX_SCHEMA = {
	type: "object" as const,
	properties: {
		suggestions: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					query: { type: "string" as const },
					category: { type: "string" as const },
					reason: { type: "string" as const },
				},
				required: ["query", "category", "reason"] as const,
				additionalProperties: false,
			},
			minItems: 1,
			maxItems: 8,
		},
		description: { type: "string" as const },
	},
	required: ["suggestions", "description"] as const,
	additionalProperties: false,
};

const CLEAN_AUDIO_SCHEMA = {
	type: "object" as const,
	properties: {
		steps: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					effect: { type: "string" as const, enum: ["eq", "compressor", "gate", "limiter", "filter", "reverb"] },
					params: {
						type: "object" as const,
						additionalProperties: { type: "number" as const },
					},
					reason: { type: "string" as const },
				},
				required: ["effect", "params", "reason"] as const,
				additionalProperties: false,
			},
		},
		description: { type: "string" as const },
	},
	required: ["steps", "description"] as const,
	additionalProperties: false,
};

const AI_SUGGESTIONS_SCHEMA = {
	type: "object" as const,
	properties: {
		suggestions: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					action: { type: "string" as const },
					label: { type: "string" as const },
					detail: { type: "string" as const },
				},
				required: ["action", "label", "detail"] as const,
				additionalProperties: false,
			},
			minItems: 1,
			maxItems: 5,
		},
		description: { type: "string" as const },
	},
	required: ["suggestions", "description"] as const,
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
		temperature: 0.7,
		max_tokens: 2048,
	});

	const content = response.choices[0]?.message?.content;
	if (!content) throw new Error("Empty response from AI");
	return JSON.parse(content);
}

// ── Handler Registration ──────────────────────────────────

export function registerSoundLabHandlers(): void {
	registerAiHandler("sound-lab:find_sfx", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string; availableCategories: string[] };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			FIND_SFX_SCHEMA,
			"sfx_suggestions",
		);
	});

	registerAiHandler("sound-lab:clean_audio", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string; trackInfo: string };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			CLEAN_AUDIO_SCHEMA,
			"audio_cleanup",
		);
	});

	registerAiHandler("sound-lab:ai_suggestions", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			AI_SUGGESTIONS_SCHEMA,
			"audio_suggestions",
		);
	});
}
