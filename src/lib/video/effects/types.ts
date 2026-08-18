import { nanoid } from "nanoid";

export const ALL_EFFECT_TYPES = [
	// Color
	"brightness", "contrast", "saturation", "color_temperature", "tint",
	"hue_rotate", "exposure", "highlights", "shadows",
	// Blur / Sharpen
	"blur", "sharpen", "directional_blur", "radial_blur",
	// Stylize
	"vignette", "grain", "noise", "glow", "pixelate", "posterize",
	// Compositing
	"chroma_key", "opacity",
	// Speed
	"speed",
] as const;

export type EffectType = typeof ALL_EFFECT_TYPES[number];

export interface EffectInstance {
	id: string;
	type: EffectType;
	params: Record<string, number>;
	enabled: boolean;
}

export interface EffectParamDef {
	key: string;
	label: string;
	min: number;
	max: number;
	step: number;
	defaultValue: number;
	unit?: string;
}

export const EFFECT_PARAM_DEFS: Record<EffectType, EffectParamDef[]> = {
	brightness:        [{ key: "amount", label: "Brightness", min: 0, max: 3, step: 0.01, defaultValue: 1.0 }],
	contrast:          [{ key: "amount", label: "Contrast", min: 0, max: 3, step: 0.01, defaultValue: 1.0 }],
	saturation:        [{ key: "amount", label: "Saturation", min: 0, max: 3, step: 0.01, defaultValue: 1.0 }],
	color_temperature: [{ key: "amount", label: "Temperature", min: -100, max: 100, step: 1, defaultValue: 0, unit: "K" }],
	tint:              [{ key: "amount", label: "Tint", min: -100, max: 100, step: 1, defaultValue: 0 }],
	hue_rotate:        [{ key: "degrees", label: "Hue", min: 0, max: 360, step: 1, defaultValue: 0, unit: "°" }],
	exposure:          [{ key: "amount", label: "Exposure", min: -3, max: 3, step: 0.05, defaultValue: 0, unit: "EV" }],
	highlights:        [{ key: "amount", label: "Highlights", min: -100, max: 100, step: 1, defaultValue: 0 }],
	shadows:           [{ key: "amount", label: "Shadows", min: -100, max: 100, step: 1, defaultValue: 0 }],
	blur:              [{ key: "radius", label: "Radius", min: 0, max: 50, step: 0.5, defaultValue: 5, unit: "px" }],
	sharpen:           [{ key: "amount", label: "Amount", min: 0, max: 10, step: 0.1, defaultValue: 1.0 }],
	directional_blur:  [
		{ key: "radius", label: "Radius", min: 0, max: 50, step: 0.5, defaultValue: 10, unit: "px" },
		{ key: "angle", label: "Angle", min: 0, max: 360, step: 1, defaultValue: 0, unit: "°" },
	],
	radial_blur:       [
		{ key: "radius", label: "Radius", min: 0, max: 50, step: 0.5, defaultValue: 10, unit: "px" },
		{ key: "center_x", label: "Center X", min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
		{ key: "center_y", label: "Center Y", min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
	],
	vignette:          [
		{ key: "amount", label: "Amount", min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
		{ key: "radius", label: "Radius", min: 0.1, max: 1, step: 0.01, defaultValue: 0.7 },
	],
	grain:             [
		{ key: "amount", label: "Amount", min: 0, max: 1, step: 0.01, defaultValue: 0.3 },
		{ key: "size", label: "Size", min: 1, max: 5, step: 0.1, defaultValue: 1.5 },
	],
	noise:             [{ key: "amount", label: "Amount", min: 0, max: 1, step: 0.01, defaultValue: 0.2 }],
	glow:              [
		{ key: "radius", label: "Radius", min: 0, max: 30, step: 0.5, defaultValue: 10, unit: "px" },
		{ key: "intensity", label: "Intensity", min: 0, max: 2, step: 0.01, defaultValue: 0.5 },
	],
	pixelate:          [{ key: "size", label: "Size", min: 2, max: 100, step: 1, defaultValue: 10, unit: "px" }],
	posterize:         [{ key: "levels", label: "Levels", min: 2, max: 32, step: 1, defaultValue: 6 }],
	chroma_key:        [
		{ key: "hue", label: "Key Hue", min: 0, max: 360, step: 1, defaultValue: 120, unit: "°" },
		{ key: "tolerance", label: "Tolerance", min: 0, max: 180, step: 1, defaultValue: 40, unit: "°" },
		{ key: "softness", label: "Softness", min: 0, max: 100, step: 1, defaultValue: 10 },
	],
	opacity:           [{ key: "amount", label: "Opacity", min: 0, max: 1, step: 0.01, defaultValue: 1.0 }],
	speed:             [{ key: "amount", label: "Speed", min: 0.1, max: 8, step: 0.05, defaultValue: 1.0, unit: "x" }],
};

export function createEffectInstance(type: EffectType): EffectInstance {
	const params: Record<string, number> = {};
	for (const def of EFFECT_PARAM_DEFS[type]) {
		params[def.key] = def.defaultValue;
	}
	return { id: nanoid(8), type, enabled: true, params };
}

export function clampEffectParams(
	type: EffectType,
	raw: Record<string, number>,
): Record<string, number> {
	const defs = EFFECT_PARAM_DEFS[type];
	const result: Record<string, number> = {};
	for (const def of defs) {
		const v = raw[def.key] ?? def.defaultValue;
		result[def.key] = Math.max(def.min, Math.min(def.max, v));
	}
	return result;
}
