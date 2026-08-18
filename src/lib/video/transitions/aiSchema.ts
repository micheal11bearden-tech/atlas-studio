import { deserializeTransition } from "./library";
import type { TransitionScene } from "./types";

export const TRANSITION_SCENE_SCHEMA = {
	type: "object" as const,
	properties: {
		name: { type: "string" as const },
		durationMs: { type: "number" as const },
		reveal: { type: "string" as const, enum: ["clipB_through_mask", "clipA_through_mask", "both"] },
		nodes: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					type: { type: "string" as const, enum: ["mask_shape", "text_mask", "particle_emitter", "effect_layer", "group"] },
					name: { type: "string" as const },
					path: { type: "string" as const },
					text: { type: "string" as const },
					transform3d: { type: "object" as const },
					keyframeTracks: { type: "array" as const },
					edge: { type: "object" as const },
					particle: { type: "object" as const },
					emission: { type: "object" as const },
					effectType: { type: "string" as const },
					params: { type: "object" as const },
					blendMode: { type: "string" as const },
					children: { type: "array" as const },
				},
				required: ["type", "name"],
			},
		},
		metadata: {
			type: "object" as const,
			properties: {
				tags: { type: "array" as const, items: { type: "string" as const } },
				category: { type: "string" as const },
				aiGenerated: { type: "boolean" as const },
				aiPrompt: { type: "string" as const },
			},
		},
	},
	required: ["name", "durationMs", "reveal", "nodes"],
};

export interface TransitionPromptContext {
	width: number;
	height: number;
	durationMs: number;
	clipADescription?: string;
	clipBDescription?: string;
}

export function buildTransitionPrompt(
	userPrompt: string,
	context: TransitionPromptContext,
): { systemPrompt: string; userPrompt: string } {
	const systemPrompt = `You are a motion graphics transition designer for a video editor.
Generate a TransitionScene JSON that creates a custom video transition.

Canvas dimensions: ${context.width}x${context.height} pixels.
Transition duration: ${context.durationMs}ms.
${context.clipADescription ? `Outgoing clip: ${context.clipADescription}` : ""}
${context.clipBDescription ? `Incoming clip: ${context.clipBDescription}` : ""}

Available node types:
- mask_shape: SVG path mask that reveals the incoming clip. Has path (SVG d attribute), transform3d, edge effects, keyframeTracks.
- text_mask: Text rendered as a mask. Has text, fontFamily, fontSize, fontWeight, letterSpacing, edge effects.
- particle_emitter: Particles that spawn from a mask edge/fill/point. Has source, sourceNodeId, particle config, emission config.
- effect_layer: Visual effect layer. Has effectType (blur/glow/distortion/color_shift/pixelate/noise/wave/ripple), params, blendMode.
- group: Groups child nodes for collective transforms.

Transform3D properties: x, y, z, rotateX, rotateY, rotateZ, scale, perspective, anchorX, anchorY, opacity.
Edge effects: feather, glow, shadow, stroke, chromaticAberration, distortion.
Keyframe tracks animate any numeric property over the transition duration.

Output valid JSON matching the TransitionScene schema. Every node needs an id (8 char string), type, name, visible: true, locked: false, transform3d, and keyframeTracks.`;

	return { systemPrompt, userPrompt };
}

export function parseAiTransitionResponse(response: string): TransitionScene {
	return deserializeTransition(response);
}
