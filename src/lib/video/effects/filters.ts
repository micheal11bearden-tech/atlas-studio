import type { EffectInstance } from "./types";

export type FilterCategory =
	| "cinematic" | "vintage" | "film" | "bw"
	| "warm" | "cool" | "social" | "dramatic";

export interface FilterPreset {
	id: string;
	name: string;
	category: FilterCategory;
	effects: EffectInstance[];
}

function fx(id: string, type: EffectInstance["type"], params: Record<string, number>): EffectInstance {
	return { id, type, params, enabled: true };
}

export const FILTER_PRESETS: FilterPreset[] = [
	{
		id: "cinematic",
		name: "Cinematic",
		category: "cinematic",
		effects: [
			fx("cin-1", "color_temperature", { amount: 15 }),
			fx("cin-2", "saturation", { amount: 0.85 }),
			fx("cin-3", "contrast", { amount: 1.15 }),
			fx("cin-4", "vignette", { amount: 0.35, radius: 0.65 }),
		],
	},
	{
		id: "vintage-70s",
		name: "Vintage 70s",
		category: "vintage",
		effects: [
			fx("v70-1", "color_temperature", { amount: 30 }),
			fx("v70-2", "contrast", { amount: 0.85 }),
			fx("v70-3", "saturation", { amount: 0.75 }),
			fx("v70-4", "grain", { amount: 0.25, size: 2.0 }),
		],
	},
	{
		id: "film-noir",
		name: "Film Noir",
		category: "bw",
		effects: [
			fx("fn-1", "saturation", { amount: 0 }),
			fx("fn-2", "contrast", { amount: 1.6 }),
			fx("fn-3", "vignette", { amount: 0.6, radius: 0.5 }),
		],
	},
	{
		id: "golden-hour",
		name: "Golden Hour",
		category: "warm",
		effects: [
			fx("gh-1", "color_temperature", { amount: 40 }),
			fx("gh-2", "brightness", { amount: 1.1 }),
			fx("gh-3", "glow", { radius: 8, intensity: 0.3 }),
		],
	},
	{
		id: "cool-blue",
		name: "Cool Blue",
		category: "cool",
		effects: [
			fx("cb-1", "tint", { amount: -30 }),
			fx("cb-2", "contrast", { amount: 1.2 }),
			fx("cb-3", "saturation", { amount: 0.8 }),
		],
	},
	{
		id: "faded-polaroid",
		name: "Faded Polaroid",
		category: "vintage",
		effects: [
			fx("fp-1", "saturation", { amount: 0.6 }),
			fx("fp-2", "brightness", { amount: 1.1 }),
			fx("fp-3", "color_temperature", { amount: 20 }),
			fx("fp-4", "grain", { amount: 0.2, size: 1.5 }),
		],
	},
	{
		id: "high-contrast-bw",
		name: "High Contrast B&W",
		category: "bw",
		effects: [
			fx("hcbw-1", "saturation", { amount: 0 }),
			fx("hcbw-2", "contrast", { amount: 1.8 }),
			fx("hcbw-3", "sharpen", { amount: 1.5 }),
		],
	},
	{
		id: "pastel",
		name: "Pastel",
		category: "social",
		effects: [
			fx("pas-1", "saturation", { amount: 0.5 }),
			fx("pas-2", "brightness", { amount: 1.15 }),
			fx("pas-3", "contrast", { amount: 0.9 }),
		],
	},
	{
		id: "neon-night",
		name: "Neon Night",
		category: "dramatic",
		effects: [
			fx("nn-1", "saturation", { amount: 1.8 }),
			fx("nn-2", "contrast", { amount: 1.3 }),
			fx("nn-3", "tint", { amount: -20 }),
		],
	},
	{
		id: "documentary",
		name: "Documentary",
		category: "cinematic",
		effects: [
			fx("doc-1", "saturation", { amount: 0.9 }),
			fx("doc-2", "contrast", { amount: 1.05 }),
			fx("doc-3", "grain", { amount: 0.1, size: 1.0 }),
		],
	},
	{
		id: "instagram-warm",
		name: "Instagram Warm",
		category: "social",
		effects: [
			fx("iw-1", "color_temperature", { amount: 25 }),
			fx("iw-2", "saturation", { amount: 1.2 }),
			fx("iw-3", "vignette", { amount: 0.2, radius: 0.75 }),
		],
	},
	{
		id: "muted-earth",
		name: "Muted Earth",
		category: "vintage",
		effects: [
			fx("me-1", "saturation", { amount: 0.65 }),
			fx("me-2", "color_temperature", { amount: 15 }),
			fx("me-3", "contrast", { amount: 1.05 }),
		],
	},
	{
		id: "cyberpunk",
		name: "Cyberpunk",
		category: "dramatic",
		effects: [
			fx("cp-1", "tint", { amount: -40 }),
			fx("cp-2", "contrast", { amount: 1.4 }),
			fx("cp-3", "saturation", { amount: 1.3 }),
			fx("cp-4", "glow", { radius: 6, intensity: 0.4 }),
		],
	},
	{
		id: "sunset-glow",
		name: "Sunset Glow",
		category: "warm",
		effects: [
			fx("sg-1", "color_temperature", { amount: 50 }),
			fx("sg-2", "brightness", { amount: 1.05 }),
			fx("sg-3", "glow", { radius: 12, intensity: 0.25 }),
		],
	},
	{
		id: "vhs-retro",
		name: "VHS Retro",
		category: "vintage",
		effects: [
			fx("vhs-1", "noise", { amount: 0.15 }),
			fx("vhs-2", "blur", { radius: 0.5 }),
			fx("vhs-3", "saturation", { amount: 0.8 }),
			fx("vhs-4", "contrast", { amount: 0.9 }),
		],
	},
];
