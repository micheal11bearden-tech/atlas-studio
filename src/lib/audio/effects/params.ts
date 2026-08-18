// ── Param ranges and public param utilities ────────────────────

import { type EffectType, type ParamRanges } from "./types";

const PARAM_RANGES: Record<EffectType, ParamRanges> = {
	filter: {
		frequency: [20, 20000],
		Q: [0.1, 20],
		type: [0, 3],
	},
	delay: {
		time: [0.01, 2],
		feedback: [0, 0.95],
		mix: [0, 1],
	},
	reverb: {
		decay: [0.1, 10],
		mix: [0, 1],
	},
	distortion: {
		amount: [0, 1],
		mix: [0, 1],
	},
	compressor: {
		threshold: [-60, 0],
		ratio: [1, 20],
		attack: [0, 1],
		release: [0.01, 1],
	},
	eq: {
		lowFreq: [20, 500],
		lowGain: [-12, 12],
		lowQ: [0.1, 10],
		midFreq: [200, 5000],
		midGain: [-12, 12],
		midQ: [0.1, 10],
		highFreq: [2000, 20000],
		highGain: [-12, 12],
		highQ: [0.1, 10],
	},
	chorus: {
		rate: [0.1, 10],
		depth: [0, 1],
		mix: [0, 1],
	},
	phaser: {
		rate: [0.1, 10],
		depth: [0, 1],
		stages: [1, 6],
		mix: [0, 1],
	},
	gate: {
		threshold: [-80, 0],
		attack: [0.001, 0.1],
		release: [0.01, 1],
	},
	limiter: {
		ceiling: [-20, 0],
		release: [0.01, 1],
	},
	sidechain: {
		rate: [0.5, 8],
		depth: [0, 1],
		attack: [0.001, 0.1],
		release: [0.05, 1],
	},
	bitcrusher: {
		bits: [1, 16],
		downsample: [1, 40],
		mix: [0, 1],
	},
};

export function defaultParams(type: EffectType): Record<string, number> {
	switch (type) {
		case "filter":
			return { frequency: 2000, Q: 1, type: 0 };
		case "delay":
			return { time: 0.25, feedback: 0.3, mix: 0.3 };
		case "reverb":
			return { decay: 1.5, mix: 0.25 };
		case "distortion":
			return { amount: 0.5, mix: 0.5 };
		case "compressor":
			return { threshold: -24, ratio: 4, attack: 0.003, release: 0.25 };
		case "eq":
			return { lowFreq: 200, lowGain: 0, lowQ: 1, midFreq: 1000, midGain: 0, midQ: 1, highFreq: 5000, highGain: 0, highQ: 1 };
		case "chorus":
			return { rate: 1.5, depth: 0.5, mix: 0.5 };
		case "phaser":
			return { rate: 0.5, depth: 0.7, stages: 4, mix: 0.5 };
		case "gate":
			return { threshold: -40, attack: 0.005, release: 0.1 };
		case "limiter":
			return { ceiling: -1, release: 0.05 };
		case "sidechain":
			return { rate: 2, depth: 0.8, attack: 0.005, release: 0.2 };
		case "bitcrusher":
			return { bits: 8, downsample: 1, mix: 1 };
	}
}

export function getParamRange(type: EffectType, param: string): [number, number] {
	return PARAM_RANGES[type][param] ?? [0, 1];
}

export function clampParams(
	type: EffectType,
	params: Record<string, number>,
): Record<string, number> {
	const result: Record<string, number> = {};
	for (const [key, value] of Object.entries(params)) {
		const [min, max] = getParamRange(type, key);
		result[key] = Math.max(min, Math.min(max, value));
	}
	return result;
}
