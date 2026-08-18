// ── Filter effect ──────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

const FILTER_TYPES: BiquadFilterType[] = ["lowpass", "highpass", "bandpass", "notch"];

export function createFilter(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("filter", { ...defaultParams("filter"), ...config.params });

	const node = ctx.createBiquadFilter();
	node.frequency.value = p.frequency;
	node.Q.value = p.Q;
	node.type = FILTER_TYPES[Math.round(p.type)] ?? "lowpass";

	return {
		input: node,
		output: node,
		update(params) {
			const clamped = clampParams("filter", params);
			if (clamped.frequency !== undefined) node.frequency.setTargetAtTime(clamped.frequency, ctx.currentTime, 0.01);
			if (clamped.Q !== undefined) node.Q.setTargetAtTime(clamped.Q, ctx.currentTime, 0.01);
			if (clamped.type !== undefined) node.type = FILTER_TYPES[Math.round(clamped.type)] ?? "lowpass";
		},
		dispose() {
			node.disconnect();
		},
	};
}
