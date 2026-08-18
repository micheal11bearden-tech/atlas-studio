import { getOpenAiClient } from "../openaiClient";
import { registerAiHandler } from "../aiRouter";
import type { AiRequest } from "../../../src/lib/ai/types";

const TRANSITION_SCHEMA = {
	type: "object" as const,
	properties: {
		name: { type: "string" as const },
		durationMs: { type: "number" as const },
		reveal: { type: "string" as const, enum: ["clipB_through_mask", "clipA_through_mask", "both"] },
		nodes: { type: "array" as const },
		metadata: { type: "object" as const },
	},
	required: ["name", "durationMs", "reveal", "nodes"],
	additionalProperties: false,
};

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

export function registerTransitionHandlers(): void {
	registerAiHandler("video-studio:generate_transition", async (request: AiRequest) => {
		const ctx = request.context as {
			systemPrompt: string;
			width: number;
			height: number;
			durationMs: number;
		};

		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			TRANSITION_SCHEMA,
			"transition_scene",
		);
	});

	registerAiHandler("video-studio:refine_transition", async (request: AiRequest) => {
		const ctx = request.context as {
			systemPrompt: string;
			existingScene: string;
		};

		const refinementPrompt = `Current transition JSON:\n${ctx.existingScene}\n\nUser request: ${request.prompt}\n\nOutput the updated TransitionScene JSON with the requested changes applied.`;

		return callGpt(
			ctx.systemPrompt,
			refinementPrompt,
			TRANSITION_SCHEMA,
			"transition_scene",
		);
	});
}
