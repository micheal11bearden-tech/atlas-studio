// ── 3-band parametric EQ effect ────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createEq(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("eq", { ...defaultParams("eq"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();

	const low = ctx.createBiquadFilter();
	low.type = "peaking";
	low.frequency.value = p.lowFreq;
	low.gain.value = p.lowGain;
	low.Q.value = p.lowQ;

	const mid = ctx.createBiquadFilter();
	mid.type = "peaking";
	mid.frequency.value = p.midFreq;
	mid.gain.value = p.midGain;
	mid.Q.value = p.midQ;

	const high = ctx.createBiquadFilter();
	high.type = "peaking";
	high.frequency.value = p.highFreq;
	high.gain.value = p.highGain;
	high.Q.value = p.highQ;

	// signal flow: input → low → mid → high → output
	input.connect(low).connect(mid).connect(high).connect(output);

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("eq", params);
			if (clamped.lowFreq !== undefined) low.frequency.setTargetAtTime(clamped.lowFreq, ctx.currentTime, 0.01);
			if (clamped.lowGain !== undefined) low.gain.setTargetAtTime(clamped.lowGain, ctx.currentTime, 0.01);
			if (clamped.lowQ !== undefined) low.Q.setTargetAtTime(clamped.lowQ, ctx.currentTime, 0.01);
			if (clamped.midFreq !== undefined) mid.frequency.setTargetAtTime(clamped.midFreq, ctx.currentTime, 0.01);
			if (clamped.midGain !== undefined) mid.gain.setTargetAtTime(clamped.midGain, ctx.currentTime, 0.01);
			if (clamped.midQ !== undefined) mid.Q.setTargetAtTime(clamped.midQ, ctx.currentTime, 0.01);
			if (clamped.highFreq !== undefined) high.frequency.setTargetAtTime(clamped.highFreq, ctx.currentTime, 0.01);
			if (clamped.highGain !== undefined) high.gain.setTargetAtTime(clamped.highGain, ctx.currentTime, 0.01);
			if (clamped.highQ !== undefined) high.Q.setTargetAtTime(clamped.highQ, ctx.currentTime, 0.01);
		},
		dispose() {
			input.disconnect();
			low.disconnect();
			mid.disconnect();
			high.disconnect();
			output.disconnect();
		},
	};
}
