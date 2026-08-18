// ── Bitcrusher effect ──────────────────────────────────────────
//
// Bit depth reduction via a WaveShaperNode quantization curve.
// Sample rate reduction (downsample) is approximated by reducing
// the curve resolution — true sample-and-hold requires AudioWorklet.
// ───────────────────────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

function buildBitcrushCurve(bits: number): Float32Array {
	const samples = 65536;
	const curve = new Float32Array(samples);
	const levels = Math.pow(2, bits);
	for (let i = 0; i < samples; i++) {
		const x = (i * 2) / samples - 1; // [-1, 1]
		curve[i] = Math.round(x * levels) / levels;
	}
	return curve;
}

export function createBitcrusher(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("bitcrusher", { ...defaultParams("bitcrusher"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const waveshaper = ctx.createWaveShaper();
	const wetGain = ctx.createGain();
	const dryGain = ctx.createGain();

	waveshaper.curve = buildBitcrushCurve(p.bits);
	waveshaper.oversample = "none";
	wetGain.gain.value = p.mix;
	dryGain.gain.value = 1 - p.mix;

	// signal flow: dry path + wet (crushed) path
	input.connect(dryGain).connect(output);
	input.connect(waveshaper).connect(wetGain).connect(output);

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("bitcrusher", params);
			if (clamped.bits !== undefined) waveshaper.curve = buildBitcrushCurve(clamped.bits);
			if (clamped.mix !== undefined) {
				wetGain.gain.setTargetAtTime(clamped.mix, ctx.currentTime, 0.01);
				dryGain.gain.setTargetAtTime(1 - clamped.mix, ctx.currentTime, 0.01);
			}
			// downsample param is stored for metadata; true sample rate reduction
			// would require AudioWorklet.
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
