// ── Chorus effect ──────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createChorus(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("chorus", { ...defaultParams("chorus"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const dryGain = ctx.createGain();
	const wetGain = ctx.createGain();
	const delayNode = ctx.createDelay(0.1);
	const lfo = ctx.createOscillator();
	const lfoGain = ctx.createGain();

	// Base delay for chorus effect (small delay modulated by LFO)
	delayNode.delayTime.value = 0.02;

	lfo.type = "sine";
	lfo.frequency.value = p.rate;
	// LFO depth controls how much the delay time varies (in seconds)
	lfoGain.gain.value = p.depth * 0.01;

	dryGain.gain.value = 1 - p.mix;
	wetGain.gain.value = p.mix;

	// LFO modulates delay time
	lfo.connect(lfoGain).connect(delayNode.delayTime);
	lfo.start();

	// signal flow: dry path + wet (delayed) path
	input.connect(dryGain).connect(output);
	input.connect(delayNode).connect(wetGain).connect(output);

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("chorus", params);
			if (clamped.rate !== undefined) lfo.frequency.setTargetAtTime(clamped.rate, ctx.currentTime, 0.01);
			if (clamped.depth !== undefined) lfoGain.gain.setTargetAtTime(clamped.depth * 0.01, ctx.currentTime, 0.01);
			if (clamped.mix !== undefined) {
				wetGain.gain.setTargetAtTime(clamped.mix, ctx.currentTime, 0.01);
				dryGain.gain.setTargetAtTime(1 - clamped.mix, ctx.currentTime, 0.01);
			}
		},
		dispose() {
			lfo.stop();
			lfo.disconnect();
			lfoGain.disconnect();
			input.disconnect();
			delayNode.disconnect();
			wetGain.disconnect();
			dryGain.disconnect();
			output.disconnect();
		},
	};
}
