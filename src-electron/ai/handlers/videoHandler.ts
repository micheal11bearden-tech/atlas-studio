import { getOpenAiClient } from "../openaiClient";
import { registerAiHandler } from "../aiRouter";
import type { AiRequest } from "../../../src/lib/ai/types";

// ── JSON Schemas for Structured Output ────────────────────

const ASSEMBLY_SCHEMA = {
	type: "object" as const,
	properties: {
		clips: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					clipIndex: { type: "integer" as const, minimum: 0 },
					trimStart: { type: "number" as const, minimum: 0 },
					trimEnd: { type: "number" as const, minimum: 0 },
					transitionType: { type: "string" as const },
					transitionDurationMs: { type: "integer" as const, minimum: 100, maximum: 3000 },
				},
				required: ["clipIndex", "trimStart", "trimEnd", "transitionType", "transitionDurationMs"],
				additionalProperties: false,
			},
		},
		description: { type: "string" as const },
	},
	required: ["clips", "description"],
	additionalProperties: false,
};

const TRANSITIONS_SCHEMA = {
	type: "object" as const,
	properties: {
		transitions: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					afterClipIndex: { type: "integer" as const, minimum: 0 },
					type: { type: "string" as const },
					durationMs: { type: "integer" as const, minimum: 100, maximum: 3000 },
					reason: { type: "string" as const },
				},
				required: ["afterClipIndex", "type", "durationMs", "reason"],
				additionalProperties: false,
			},
		},
		description: { type: "string" as const },
	},
	required: ["transitions", "description"],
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

// ── Handler Registration ──────────────────────────────────

export function registerVideoHandlers(): void {
	registerAiHandler("video-studio:ai_assembly", async (request: AiRequest) => {
		const ctx = request.context as {
			systemPrompt: string;
			clips: { name: string; type: string; durationSec: number }[];
		};
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			ASSEMBLY_SCHEMA,
			"video_assembly",
		);
	});

	registerAiHandler("video-studio:suggest_transitions", async (request: AiRequest) => {
		const ctx = request.context as {
			systemPrompt: string;
			clips: { name: string; type: string; durationSec: number }[];
		};
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			TRANSITIONS_SCHEMA,
			"transition_suggestions",
		);
	});
}
