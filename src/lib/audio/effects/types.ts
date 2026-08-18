// ── Shared types and private helpers ──────────────────────────

export const EFFECT_TYPES = ["filter", "delay", "reverb", "distortion", "compressor", "eq", "chorus", "phaser", "gate", "limiter", "sidechain", "bitcrusher"] as const;
export type EffectType = (typeof EFFECT_TYPES)[number];

export interface EffectConfig {
	type: EffectType;
	enabled: boolean;
	params: Record<string, number>;
}

export interface EffectInstance {
	input: AudioNode;
	output: AudioNode;
	update: (params: Record<string, number>) => void;
	dispose: () => void;
}

export type ParamRanges = Record<string, [number, number]>;

export function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}
