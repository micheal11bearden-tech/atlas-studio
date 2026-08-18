// ── Brick-wall limiter effect ──────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createLimiter(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("limiter", { ...defaultParams("limiter"), ...config.params });

	const node = ctx.createDynamicsCompressor();
	node.threshold.value = p.ceiling;
	node.ratio.value = 20;
	node.knee.value = 0;
	node.attack.value = 0.001; // very fast attack for brick-wall behavior
	node.release.value = p.release;

	return {
		input: node,
		output: node,
		update(params) {
			const clamped = clampParams("limiter", params);
			if (clamped.ceiling !== undefined) node.threshold.setTargetAtTime(clamped.ceiling, ctx.currentTime, 0.01);
			if (clamped.release !== undefined) node.release.setTargetAtTime(clamped.release, ctx.currentTime, 0.01);
		},
		dispose() {
			node.disconnect();
		},
	};
}
