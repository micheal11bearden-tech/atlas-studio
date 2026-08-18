// Pure-math audio synthesis — mirrors Web Audio API patterns from drumSynth.ts
// without requiring a browser/OfflineAudioContext.

export const SAMPLE_RATE = 44100;

// ── Oscillator waveforms ──────────────────────────────────

export function sine(phase: number): number {
	return Math.sin(2 * Math.PI * phase);
}

export function sawtooth(phase: number): number {
	const p = phase % 1;
	return 2 * p - 1;
}

export function square(phase: number): number {
	return (phase % 1) < 0.5 ? 1 : -1;
}

export function triangle(phase: number): number {
	const p = phase % 1;
	return 4 * Math.abs(p - 0.5) - 1;
}

export type WaveType = "sine" | "sawtooth" | "square" | "triangle";

const WAVE_FN: Record<WaveType, (phase: number) => number> = {
	sine,
	sawtooth,
	square,
	triangle,
};

export function oscillator(type: WaveType, freq: number, t: number): number {
	return WAVE_FN[type](freq * t);
}

// ── Noise ─────────────────────────────────────────────────

export function whiteNoise(): number {
	return Math.random() * 2 - 1;
}

// ── Biquad filter (second-order IIR) ──────────────────────

export type FilterType = "lowpass" | "highpass" | "bandpass";

export interface BiquadState {
	x1: number;
	x2: number;
	y1: number;
	y2: number;
}

export function createBiquadState(): BiquadState {
	return { x1: 0, x2: 0, y1: 0, y2: 0 };
}

interface BiquadCoeffs {
	b0: number;
	b1: number;
	b2: number;
	a1: number;
	a2: number;
}

function computeBiquadCoeffs(type: FilterType, freq: number, q: number, sampleRate: number): BiquadCoeffs {
	const w0 = (2 * Math.PI * Math.min(freq, sampleRate * 0.49)) / sampleRate;
	const cosW0 = Math.cos(w0);
	const sinW0 = Math.sin(w0);
	const alpha = sinW0 / (2 * Math.max(q, 0.001));

	let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;

	switch (type) {
		case "lowpass":
			b0 = (1 - cosW0) / 2;
			b1 = 1 - cosW0;
			b2 = (1 - cosW0) / 2;
			a0 = 1 + alpha;
			a1 = -2 * cosW0;
			a2 = 1 - alpha;
			break;
		case "highpass":
			b0 = (1 + cosW0) / 2;
			b1 = -(1 + cosW0);
			b2 = (1 + cosW0) / 2;
			a0 = 1 + alpha;
			a1 = -2 * cosW0;
			a2 = 1 - alpha;
			break;
		case "bandpass":
			b0 = alpha;
			b1 = 0;
			b2 = -alpha;
			a0 = 1 + alpha;
			a1 = -2 * cosW0;
			a2 = 1 - alpha;
			break;
	}

	return {
		b0: b0 / a0,
		b1: b1 / a0,
		b2: b2 / a0,
		a1: a1 / a0,
		a2: a2 / a0,
	};
}

export function filterSample(state: BiquadState, coeffs: BiquadCoeffs, x: number): number {
	const y = coeffs.b0 * x + coeffs.b1 * state.x1 + coeffs.b2 * state.x2
		- coeffs.a1 * state.y1 - coeffs.a2 * state.y2;
	state.x2 = state.x1;
	state.x1 = x;
	state.y2 = state.y1;
	state.y1 = y;
	return y;
}

export function applyFilter(
	samples: Float32Array,
	type: FilterType,
	freq: number,
	q: number,
	sampleRate: number = SAMPLE_RATE,
): Float32Array {
	const coeffs = computeBiquadCoeffs(type, freq, q, sampleRate);
	const state = createBiquadState();
	const out = new Float32Array(samples.length);
	for (let i = 0; i < samples.length; i++) {
		out[i] = filterSample(state, coeffs, samples[i]);
	}
	return out;
}

export function applyFilterSweep(
	samples: Float32Array,
	type: FilterType,
	startFreq: number,
	endFreq: number,
	q: number,
	sampleRate: number = SAMPLE_RATE,
): Float32Array {
	const state = createBiquadState();
	const out = new Float32Array(samples.length);
	const len = samples.length;
	for (let i = 0; i < len; i++) {
		const t = i / len;
		const freq = startFreq * Math.pow(endFreq / Math.max(startFreq, 0.001), t);
		const coeffs = computeBiquadCoeffs(type, Math.max(freq, 1), q, sampleRate);
		out[i] = filterSample(state, coeffs, samples[i]);
	}
	return out;
}

// ── Envelope functions ────────────────────────────────────

export function expDecay(t: number, decay: number, gain: number): number {
	if (t >= decay) return 0;
	return gain * Math.exp(-5 * t / decay);
}

export function linAttackDecay(t: number, attack: number, decay: number, gain: number): number {
	if (t < attack) return gain * (t / attack);
	const d = t - attack;
	if (d >= decay - attack) return 0;
	return gain * (1 - d / (decay - attack));
}

export function adsr(
	t: number,
	duration: number,
	attack: number,
	decay: number,
	sustain: number,
	release: number,
): number {
	if (t < attack) return t / attack;
	if (t < attack + decay) return 1 - (1 - sustain) * ((t - attack) / decay);
	if (t < duration) return sustain;
	const rel = t - duration;
	if (rel >= release) return 0;
	return sustain * (1 - rel / release);
}

// ── Frequency helpers ─────────────────────────────────────

export function expRamp(start: number, end: number, t: number, duration: number): number {
	if (duration <= 0 || t >= duration) return end;
	return start * Math.pow(Math.max(end, 0.001) / Math.max(start, 0.001), t / duration);
}

export function noteToFreq(note: number): number {
	return 440 * Math.pow(2, (note - 69) / 12);
}

// ── Rendering helpers ─────────────────────────────────────

export function renderOsc(
	type: WaveType,
	freq: number,
	duration: number,
	sampleRate: number = SAMPLE_RATE,
): Float32Array {
	const len = Math.ceil(duration * sampleRate);
	const out = new Float32Array(len);
	let phase = 0;
	const phaseInc = freq / sampleRate;
	for (let i = 0; i < len; i++) {
		out[i] = WAVE_FN[type](phase);
		phase += phaseInc;
	}
	return out;
}

export function renderFreqSweep(
	type: WaveType,
	startFreq: number,
	endFreq: number,
	sweepTime: number,
	duration: number,
	sampleRate: number = SAMPLE_RATE,
): Float32Array {
	const len = Math.ceil(duration * sampleRate);
	const out = new Float32Array(len);
	let phase = 0;
	for (let i = 0; i < len; i++) {
		const t = i / sampleRate;
		const freq = t < sweepTime
			? expRamp(startFreq, endFreq, t, sweepTime)
			: endFreq;
		out[i] = WAVE_FN[type](phase);
		phase += freq / sampleRate;
	}
	return out;
}

export function renderNoise(duration: number, sampleRate: number = SAMPLE_RATE): Float32Array {
	const len = Math.ceil(duration * sampleRate);
	const out = new Float32Array(len);
	for (let i = 0; i < len; i++) {
		out[i] = whiteNoise();
	}
	return out;
}

export function applyGainEnvelope(
	samples: Float32Array,
	envelope: (t: number) => number,
	sampleRate: number = SAMPLE_RATE,
): Float32Array {
	const out = new Float32Array(samples.length);
	for (let i = 0; i < samples.length; i++) {
		out[i] = samples[i] * envelope(i / sampleRate);
	}
	return out;
}

export function mixBuffers(...buffers: Float32Array[]): Float32Array {
	const maxLen = Math.max(...buffers.map((b) => b.length));
	const out = new Float32Array(maxLen);
	for (const buf of buffers) {
		for (let i = 0; i < buf.length; i++) {
			out[i] += buf[i];
		}
	}
	return out;
}

export function mixAtOffset(base: Float32Array, overlay: Float32Array, offsetSamples: number): Float32Array {
	const totalLen = Math.max(base.length, offsetSamples + overlay.length);
	const out = new Float32Array(totalLen);
	for (let i = 0; i < base.length; i++) out[i] = base[i];
	for (let i = 0; i < overlay.length; i++) {
		out[offsetSamples + i] += overlay[i];
	}
	return out;
}

export function normalize(samples: Float32Array, peak: number = 0.95): Float32Array {
	let max = 0;
	for (let i = 0; i < samples.length; i++) {
		const abs = Math.abs(samples[i]);
		if (abs > max) max = abs;
	}
	if (max === 0) return samples;
	const scale = peak / max;
	const out = new Float32Array(samples.length);
	for (let i = 0; i < samples.length; i++) {
		out[i] = samples[i] * scale;
	}
	return out;
}
