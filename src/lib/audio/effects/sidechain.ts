// ── Sidechain compressor effect ────────────────────────────────
//
// Simulates sidechain pumping (common in EDM) using an internal LFO
// that modulates a gain node. No external sidechain input is needed —
// the LFO drives the duck envelope.
// ───────────────────────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

export function createSidechain(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("sidechain", { ...defaultParams("sidechain"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const gainNode = ctx.createGain();
	const lfo = ctx.createOscillator();
	const lfoGain = ctx.createGain();

	// The LFO drives gain modulation to create the pumping effect.
	// A sine wave oscillating between (1 - depth) and 1.
	gainNode.gain.value = 1;
	lfo.type = "sine";
	lfo.frequency.value = p.rate;

	// LFO output range [-1, 1] scaled by depth/2, centered at 1 - depth/2
	// so gain oscillates between (1 - depth) and 1.
	lfoGain.gain.value = p.depth * 0.5;
	gainNode.gain.value = 1 - p.depth * 0.5;

	lfo.connect(lfoGain).connect(gainNode.gain);
	lfo.start();

	// signal flow: input → gainNode → output
	input.connect(gainNode).connect(output);

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("sidechain", params);
			if (clamped.rate !== undefined) lfo.frequency.setTargetAtTime(clamped.rate, ctx.currentTime, 0.01);
			if (clamped.depth !== undefined) {
				lfoGain.gain.setTargetAtTime(clamped.depth * 0.5, ctx.currentTime, 0.01);
				gainNode.gain.setTargetAtTime(1 - clamped.depth * 0.5, ctx.currentTime, 0.01);
			}
			// attack and release params are stored for UI/metadata but the LFO-based
			// approach uses rate to control the envelope shape.
		},
		dispose() {
			lfo.stop();
			lfo.disconnect();
			lfoGain.disconnect();
			input.disconnect();
			gainNode.disconnect();
			output.disconnect();
		},
	};
}
