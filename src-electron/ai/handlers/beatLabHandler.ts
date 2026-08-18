import { getOpenAiClient } from "../openaiClient";
import { registerAiHandler } from "../aiRouter";
import type { AiRequest } from "../../../src/lib/ai/types";

// ── JSON Schemas for Structured Output ────────────────────

const PATTERN_SCHEMA = {
	type: "object" as const,
	properties: {
		grid: {
			type: "array" as const,
			items: {
				type: "array" as const,
				items: { type: "integer" as const, minimum: 0, maximum: 127 },
			},
			minItems: 16,
			maxItems: 16,
		},
		description: { type: "string" as const },
	},
	required: ["grid", "description"],
	additionalProperties: false,
};

const MELODY_SCHEMA = {
	type: "object" as const,
	properties: {
		trackIndex: { type: "integer" as const, minimum: 8, maximum: 15 },
		notes: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					pitch: { type: "integer" as const, minimum: 0, maximum: 127 },
					start: { type: "integer" as const, minimum: 0 },
					duration: { type: "integer" as const, minimum: 1 },
					velocity: { type: "integer" as const, minimum: 1, maximum: 127 },
				},
				required: ["pitch", "start", "duration", "velocity"],
				additionalProperties: false,
			},
		},
		description: { type: "string" as const },
	},
	required: ["trackIndex", "notes", "description"],
	additionalProperties: false,
};

const CHORDS_SCHEMA = {
	type: "object" as const,
	properties: {
		chords: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					name: { type: "string" as const },
					numeral: { type: "string" as const },
					pitches: {
						type: "array" as const,
						items: { type: "integer" as const, minimum: 0, maximum: 11 },
					},
					bar: { type: "integer" as const, minimum: 0 },
				},
				required: ["name", "numeral", "pitches", "bar"],
				additionalProperties: false,
			},
		},
		progression: { type: "string" as const },
		description: { type: "string" as const },
	},
	required: ["chords", "progression", "description"],
	additionalProperties: false,
};

const ARRANGEMENT_SCHEMA = {
	type: "object" as const,
	properties: {
		sections: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					name: { type: "string" as const },
					type: { type: "string" as const, enum: ["intro", "verse", "chorus", "bridge", "drop", "outro", "break"] },
					patternName: { type: "string" as const },
					bars: { type: "integer" as const, minimum: 1, maximum: 64 },
				},
				required: ["name", "type", "patternName", "bars"],
				additionalProperties: false,
			},
		},
		description: { type: "string" as const },
	},
	required: ["sections", "description"],
	additionalProperties: false,
};

const REMIX_SCHEMA = {
	type: "object" as const,
	properties: {
		grid: {
			type: "array" as const,
			items: {
				type: "array" as const,
				items: { type: "integer" as const, minimum: 0, maximum: 127 },
			},
			minItems: 16,
			maxItems: 16,
		},
		noteGrid: {
			type: "array" as const,
			items: {
				type: "array" as const,
				items: { type: "integer" as const, minimum: 0, maximum: 127 },
			},
			minItems: 16,
			maxItems: 16,
		},
		description: { type: "string" as const },
	},
	required: ["grid", "noteGrid", "description"],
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

export function registerBeatLabHandlers(): void {
	registerAiHandler("beat-lab:generate_pattern", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string; stepCount: number; trackCount: number };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			{
				...PATTERN_SCHEMA,
				properties: {
					...PATTERN_SCHEMA.properties,
					grid: {
						...PATTERN_SCHEMA.properties.grid,
						items: {
							...PATTERN_SCHEMA.properties.grid.items,
							minItems: ctx.stepCount,
							maxItems: ctx.stepCount,
						},
					},
				},
			},
			"beat_pattern",
		);
	});

	registerAiHandler("beat-lab:generate_melody", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string; targetTrack: number; ticksPerStep: number; totalTicks: number };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			MELODY_SCHEMA,
			"melody",
		);
	});

	registerAiHandler("beat-lab:suggest_chords", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			CHORDS_SCHEMA,
			"chord_progression",
		);
	});

	registerAiHandler("beat-lab:generate_arrangement", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string; patternNames: string[] };
		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			ARRANGEMENT_SCHEMA,
			"arrangement",
		);
	});

	registerAiHandler("beat-lab:remix_section", async (request: AiRequest) => {
		const ctx = request.context as { systemPrompt: string; currentGrid: number[][]; stepCount: number };
		const gridConstraint = {
			...REMIX_SCHEMA,
			properties: {
				...REMIX_SCHEMA.properties,
				grid: {
					...REMIX_SCHEMA.properties.grid,
					items: {
						...REMIX_SCHEMA.properties.grid.items,
						minItems: ctx.stepCount,
						maxItems: ctx.stepCount,
					},
				},
				noteGrid: {
					...REMIX_SCHEMA.properties.noteGrid,
					items: {
						...REMIX_SCHEMA.properties.noteGrid.items,
						minItems: ctx.stepCount,
						maxItems: ctx.stepCount,
					},
				},
			},
		};
		return callGpt(
			ctx.systemPrompt,
			`Current grid (JSON): ${JSON.stringify(ctx.currentGrid)}\n\nInstruction: ${request.prompt}`,
			gridConstraint,
			"remix",
		);
	});
}
