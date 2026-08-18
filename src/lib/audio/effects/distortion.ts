// ── Distortion effect ──────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

function buildDistortionCurve(amount: number): Float32Array {
	const samples = 256;
	const curve = new Float32Array(samples);
	const k = amount * 100;
	for (let i = 0; i < samples; i++) {
		const x = (i * 2) / samples - 1;
		curve[i] = k === 0 ? x : ((3 + k) * x) / (3 + k * Math.abs(x));
	}
	return curve;
}

export function createDistortion(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("distortion", { ...defaultParams("distortion"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const waveshaper = ctx.createWaveShaper();
	const wetGain = ctx.createGain();
	const dryGain = ctx.createGain();

	waveshaper.curve = buildDistortionCurve(p.amount);
	waveshaper.oversample = "4x";
	wetGain.gain.value = p.mix;
	dryGain.gain.value = 1 - p.mix;

	input.connect(dryGain).connect(output);
	input.connect(waveshaper).connect(wetGain).connect(output);

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("distortion", params);
			if (clamped.amount !== undefined) waveshaper.curve = buildDistortionCurve(clamped.amount);
			if (clamped.mix !== undefined) {
				wetGain.gain.setTargetAtTime(clamped.mix, ctx.currentTime, 0.01);
				dryGain.gain.setTargetAtTime(1 - clamped.mix, ctx.currentTime, 0.01);
			}
		},
		dispose() {
			input.disconnect();
			waveshaper.disconnect();
			wetGain.disconnect();
			dryGain.disconnect();
			output.disconnect();
		},
	};
}
