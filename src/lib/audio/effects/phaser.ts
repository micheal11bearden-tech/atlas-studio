// ── Phaser effect ──────────────────────────────────────────────

import { type EffectConfig, type EffectInstance } from "./types";
import { defaultParams, clampParams } from "./params";

const MAX_STAGES = 6;

export function createPhaser(ctx: AudioContext, config: EffectConfig): EffectInstance {
	const p = clampParams("phaser", { ...defaultParams("phaser"), ...config.params });

	const input = ctx.createGain();
	const output = ctx.createGain();
	const dryGain = ctx.createGain();
	const wetGain = ctx.createGain();
	const lfo = ctx.createOscillator();
	const lfoGain = ctx.createGain();

	dryGain.gain.value = 1 - p.mix;
	wetGain.gain.value = p.mix;

	lfo.type = "sine";
	lfo.frequency.value = p.rate;
	// LFO sweeps allpass frequencies around a center point
	lfoGain.gain.value = p.depth * 3000;

	// Create allpass filter chain (always allocate MAX_STAGES, connect only active ones)
	const allpassFilters: BiquadFilterNode[] = [];
	for (let i = 0; i < MAX_STAGES; i++) {
		const ap = ctx.createBiquadFilter();
		ap.type = "allpass";
		ap.frequency.value = 1000 + i * 500;
		ap.Q.value = 0.5;
		allpassFilters.push(ap);
	}

	// Connect LFO to allpass frequencies
	lfo.connect(lfoGain);
	for (const ap of allpassFilters) {
		lfoGain.connect(ap.frequency);
	}
	lfo.start();

	// Chain active allpass stages
	const stages = Math.round(p.stages);
	function connectChain(numStages: number): void {
		// Disconnect previous wet path
		for (const ap of allpassFilters) {
			ap.disconnect();
		}
		input.disconnect(allpassFilters[0]);

		// Reconnect: input → ap[0] → ap[1] → ... → ap[n-1] → wetGain
		input.connect(allpassFilters[0]);
		for (let i = 0; i < numStages - 1; i++) {
			allpassFilters[i].connect(allpassFilters[i + 1]);
		}
		allpassFilters[numStages - 1].connect(wetGain);
	}

	// Dry path
	input.connect(dryGain).connect(output);
	wetGain.connect(output);

	// Initial wet chain
	input.connect(allpassFilters[0]);
	for (let i = 0; i < stages - 1; i++) {
		allpassFilters[i].connect(allpassFilters[i + 1]);
	}
	allpassFilters[stages - 1].connect(wetGain);

	let currentStages = stages;

	return {
		input,
		output,
		update(params) {
			const clamped = clampParams("phaser", params);
			if (clamped.rate !== undefined) lfo.frequency.setTargetAtTime(clamped.rate, ctx.currentTime, 0.01);
			if (clamped.depth !== undefined) lfoGain.gain.setTargetAtTime(clamped.depth * 3000, ctx.currentTime, 0.01);
			if (clamped.stages !== undefined) {
				const newStages = Math.round(clamped.stages);
				if (newStages !== currentStages) {
					currentStages = newStages;
					connectChain(currentStages);
				}
			}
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
			for (const ap of allpassFilters) {
				ap.disconnect();
			}
			wetGain.disconnect();
			dryGain.disconnect();
			output.disconnect();
		},
	};
}
