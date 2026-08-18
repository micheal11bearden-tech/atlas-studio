// ── Compressor effect ──────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createCompressor(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("compressor", { ...defaultParams("compressor"), ...config.params });

	const node = ctx.createDynamicsCompressor();
	node.threshold.value = p.threshold;
	node.ratio.value = p.ratio;
	node.attack.value = p.attack;
	node.release.value = p.release;

	return {
		input: node,
		output: node,
		update(params) {
			const clamped = clampParams("compressor", params);
			if (clamped.threshold !== undefined) node.threshold.setTargetAtTime(clamped.threshold, ctx.currentTime, 0.01);
			if (clamped.ratio !== undefined) node.ratio.setTargetAtTime(clamped.ratio, ctx.currentTime, 0.01);
			if (clamped.attack !== undefined) node.attack.setTargetAtTime(clamped.attack, ctx.currentTime, 0.01);
			if (clamped.release !== undefined) node.release.setTargetAtTime(clamped.release, ctx.currentTime, 0.01);
		},
		dispose() {
			node.disconnect();
		},
	};
}
