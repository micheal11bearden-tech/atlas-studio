// ── Noise gate effect ──────────────────────────────────────────
//
// Implemented using a DynamicsCompressorNode configured with a high ratio
// and fast attack to act as a gate. The threshold controls the open/close
// point. This is a pragmatic Web Audio approach — true envelope-following
// gates require AudioWorklet.
// ───────────────────────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createGate(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("gate", { ...defaultParams("gate"), ...config.params });

	const node = ctx.createDynamicsCompressor();
	node.threshold.value = p.threshold;
	node.ratio.value = 20; // very high ratio to act as a gate
	node.knee.value = 0;
	node.attack.value = p.attack;
	node.release.value = p.release;

	return {
		input: node,
		output: node,
		update(params) {
			const clamped = clampParams("gate", params);
			if (clamped.threshold !== undefined) node.threshold.setTargetAtTime(clamped.threshold, ctx.currentTime, 0.01);
			if (clamped.attack !== undefined) node.attack.setTargetAtTime(clamped.attack, ctx.currentTime, 0.01);
			if (clamped.release !== undefined) node.release.setTargetAtTime(clamped.release, ctx.currentTime, 0.01);
		},
		dispose() {
			node.disconnect();
		},
	};
}
