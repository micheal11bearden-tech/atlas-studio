// ── Reverb effect ──────────────────────────────────────────────

import { type EffectConfig, type EffectInstance, clamp } from "./types";
import { defaultParams, clampParams } from "./params";

function buildImpulseResponse(ctx: AudioContext, decay: number): AudioBuffer {
	const length = Math.floor(ctx.sampleRate * clamp(decay, 0.1, 10));
	const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
	for (let ch = 0; ch < 2; ch++) {
		const data = buffer.getChannelData(ch);
		for (let i = 0; i < length; i++) {
			data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
		}
	}
	return buffer;
}

export function createReverb(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("reverb", { ...defaultParams("reverb"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const convolver = ctx.createConvolver();
	const wetGain = ctx.createGain();
	const dryGain = ctx.createGain();

	convolver.buffer = buildImpulseResponse(ctx, p.decay);
	wetGain.gain.value = p.mix;
	dryGain.gain.value = 1 - p.mix;

	input.connect(dryGain).connect(output);
	input.connect(convolver).connect(wetGain).connect(output);

	let currentDecay = p.decay;

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("reverb", params);
			if (clamped.decay !== undefined && clamped.decay !== currentDecay) {
				currentDecay = clamped.decay;
				convolver.buffer = buildImpulseResponse(ctx, currentDecay);
			}
			if (clamped.mix !== undefined) {
				wetGain.gain.setTargetAtTime(clamped.mix, ctx.currentTime, 0.01);
				dryGain.gain.setTargetAtTime(1 - clamped.mix, ctx.currentTime, 0.01);
			}
		},
		dispose() {
			input.disconnect();
			convolver.disconnect();
			wetGain.disconnect();
			dryGain.disconnect();
			output.disconnect();
		},
	};
}
