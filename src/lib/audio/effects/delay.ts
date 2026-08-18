// ── Delay effect ───────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createDelay(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("delay", { ...defaultParams("delay"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const delayNode = ctx.createDelay(2);
	const feedbackGain = ctx.createGain();
	const wetGain = ctx.createGain();
	const dryGain = ctx.createGain();

	delayNode.delayTime.value = p.time;
	feedbackGain.gain.value = p.feedback;
	wetGain.gain.value = p.mix;
	dryGain.gain.value = 1 - p.mix;

	// signal flow
	input.connect(dryGain).connect(output);
	input.connect(delayNode);
	delayNode.connect(feedbackGain).connect(delayNode); // feedback loop
	delayNode.connect(wetGain).connect(output);

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("delay", params);
			if (clamped.time !== undefined) delayNode.delayTime.setTargetAtTime(clamped.time, ctx.currentTime, 0.01);
			if (clamped.feedback !== undefined) feedbackGain.gain.setTargetAtTime(clamped.feedback, ctx.currentTime, 0.01);
			if (clamped.mix !== undefined) {
				wetGain.gain.setTargetAtTime(clamped.mix, ctx.currentTime, 0.01);
				dryGain.gain.setTargetAtTime(1 - clamped.mix, ctx.currentTime, 0.01);
			}
		},
		dispose() {
			input.disconnect();
			delayNode.disconnect();
			feedbackGain.disconnect();
			wetGain.disconnect();
			dryGain.disconnect();
			output.disconnect();
		},
	};
}
