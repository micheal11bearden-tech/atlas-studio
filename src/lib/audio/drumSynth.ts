import { getContext, getMaster, getTrackDest, getTrackType, getTrackSynth, getSoundFontPlayer, getTrackInstrumentConfig } from "./engine";
import { noteToFreq } from "./notes";
import { hasSample, playSample } from "./sampleBank";

// ── Types ──────────────────────────────────────────────────

type SoundFn = (ctx: AudioContext, dest: AudioNode, time: number, vel: number, note?: number) => void;

export interface Kit {
	name: string;
	sounds: SoundFn[];
}

// ── Noise buffer (shared) ──────────────────────────────────

let noiseBuffer: AudioBuffer | null = null;

function noise(ctx: AudioContext): AudioBufferSourceNode {
	if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
		const len = ctx.sampleRate * 2;
		noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
		const d = noiseBuffer.getChannelData(0);
		for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
	}
	const src = ctx.createBufferSource();
	src.buffer = noiseBuffer;
	return src;
}

// ── Factory functions ──────────────────────────────────────

function oscHit(
	wave: OscillatorType,
	startFreq: number,
	endFreq: number,
	freqRamp: number,
	decay: number,
	baseGain: number,
): SoundFn {
	return (ctx, dest, time, vel) => {
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.setValueAtTime(startFreq, time);
		osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), time + freqRamp);
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

function noiseHit(
	filterType: BiquadFilterType,
	freq: number,
	q: number,
	decay: number,
	baseGain: number,
): SoundFn {
	return (ctx, dest, time, vel) => {
		const n = noise(ctx);
		const f = ctx.createBiquadFilter();
		f.type = filterType;
		f.frequency.value = freq;
		f.Q.value = q;
		const g = ctx.createGain();
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		n.connect(f).connect(g).connect(dest);
		n.start(time);
		n.stop(time + decay + 0.01);
	};
}

function layered(a: SoundFn, b: SoundFn): SoundFn {
	return (ctx, dest, time, vel) => {
		a(ctx, dest, time, vel);
		b(ctx, dest, time, vel);
	};
}

function claps(count: number, spacing: number, filterFreq: number, q: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		for (let i = 0; i < count; i++) {
			const t = time + i * spacing;
			const n = noise(ctx);
			const f = ctx.createBiquadFilter();
			f.type = "bandpass";
			f.frequency.value = filterFreq;
			f.Q.value = q;
			const g = ctx.createGain();
			g.gain.setValueAtTime(baseGain * vel, t);
			g.gain.exponentialRampToValueAtTime(0.001, t + decay);
			n.connect(f).connect(g).connect(dest);
			n.start(t);
			n.stop(t + decay + 0.01);
		}
	};
}

function multiOsc(wave: OscillatorType, freqs: number[], attack: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const g = ctx.createGain();
		g.gain.setValueAtTime(0, time);
		g.gain.linearRampToValueAtTime(baseGain * vel, time + attack);
		g.gain.linearRampToValueAtTime(0, time + decay);
		g.connect(dest);
		for (const freq of freqs) {
			const osc = ctx.createOscillator();
			osc.type = wave;
			osc.frequency.value = freq;
			osc.connect(g);
			osc.start(time);
			osc.stop(time + decay + 0.01);
		}
	};
}

function filteredOsc(wave: OscillatorType, freq: number, filterType: BiquadFilterType, filterFreq: number, filterEnd: number, filterQ: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const osc = ctx.createOscillator();
		const f = ctx.createBiquadFilter();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.value = freq;
		f.type = filterType;
		f.frequency.setValueAtTime(filterFreq, time);
		f.frequency.exponentialRampToValueAtTime(Math.max(filterEnd, 1), time + decay * 0.8);
		f.Q.value = filterQ;
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(f).connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

function rapidHits(wave: OscillatorType, freqs: number[], spacing: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		for (const [i, freq] of freqs.entries()) {
			const t = time + i * spacing;
			const osc = ctx.createOscillator();
			const g = ctx.createGain();
			osc.type = wave;
			osc.frequency.value = freq;
			g.gain.setValueAtTime(baseGain * vel, t);
			g.gain.exponentialRampToValueAtTime(0.001, t + decay);
			osc.connect(g).connect(dest);
			osc.start(t);
			osc.stop(t + decay + 0.01);
		}
	};
}

function noiseBurst(count: number, spacing: number, freq: number, decay: number, baseGain: number, gainStep: number): SoundFn {
	return (ctx, dest, time, vel) => {
		for (let i = 0; i < count; i++) {
			const t = time + i * spacing;
			const n = noise(ctx);
			const f = ctx.createBiquadFilter();
			f.type = "bandpass";
			f.frequency.value = freq;
			const g = ctx.createGain();
			g.gain.setValueAtTime((baseGain + i * gainStep) * vel, t);
			g.gain.exponentialRampToValueAtTime(0.001, t + decay);
			n.connect(f).connect(g).connect(dest);
			n.start(t);
			n.stop(t + decay + 0.01);
		}
	};
}

function noiseSweep(startFreq: number, endFreq: number, q: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const n = noise(ctx);
		const f = ctx.createBiquadFilter();
		f.type = "bandpass";
		f.frequency.setValueAtTime(startFreq, time);
		f.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), time + decay * 0.85);
		f.Q.value = q;
		const g = ctx.createGain();
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		n.connect(f).connect(g).connect(dest);
		n.start(time);
		n.stop(time + decay + 0.01);
	};
}

// ── Pitched factory functions ──────────────────────────────

/**
 * Single oscillator pitched to noteToFreq(note), with amplitude decay.
 * Default note=60 (C4) if none provided.
 */
function pitchedOsc(wave: OscillatorType, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel, note = 60) => {
		const freq = noteToFreq(note);
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.setValueAtTime(freq, time);
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

/**
 * Pitched oscillator passed through a biquad filter.
 * filterRatio multiplies the note freq to set the filter cutoff.
 */
function pitchedFiltered(
	wave: OscillatorType,
	filterType: BiquadFilterType,
	filterRatio: number,
	filterQ: number,
	decay: number,
	baseGain: number,
): SoundFn {
	return (ctx, dest, time, vel, note = 60) => {
		const freq = noteToFreq(note);
		const osc = ctx.createOscillator();
		const f = ctx.createBiquadFilter();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.setValueAtTime(freq, time);
		f.type = filterType;
		f.frequency.setValueAtTime(Math.max(freq * filterRatio, 20), time);
		f.frequency.exponentialRampToValueAtTime(Math.max(freq * filterRatio * 0.3, 20), time + decay * 0.8);
		f.Q.value = filterQ;
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(f).connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

/**
 * Three slightly detuned oscillators for a lush pad sound.
 * detuneCents spreads them apart (e.g. 10 cents).
 */
function pitchedPad(
	wave: OscillatorType,
	detuneCents: number,
	attack: number,
	decay: number,
	baseGain: number,
): SoundFn {
	return (ctx, dest, time, vel, note = 60) => {
		const freq = noteToFreq(note);
		const g = ctx.createGain();
		g.gain.setValueAtTime(0, time);
		g.gain.linearRampToValueAtTime(baseGain * vel, time + attack);
		g.gain.linearRampToValueAtTime(0, time + decay);
		g.connect(dest);
		const detuneOffsets = [-detuneCents, 0, detuneCents];
		for (const cents of detuneOffsets) {
			const osc = ctx.createOscillator();
			osc.type = wave;
			osc.frequency.value = freq;
			osc.detune.value = cents;
			osc.connect(g);
			osc.start(time);
			osc.stop(time + decay + 0.01);
		}
	};
}

// ── Track labels per kit ───────────────────────────────────

export const TRACK_LABELS = [
	"Kick", "Snare", "Hi-Hat", "Clap",
	"Tom", "Crash", "Ride", "Perc",
	"Bass", "Lead", "Pad", "FX",
	"Vocal", "Stab", "Arp", "Fill",
];

// ── Kit definitions ────────────────────────────────────────

const kit808: Kit = {
	name: "808",
	sounds: [
		oscHit("sine", 150, 40, 0.08, 0.4, 0.9),
		layered(
			noiseHit("bandpass", 3000, 1, 0.2, 0.6),
			oscHit("sine", 200, 200, 0.01, 0.1, 0.5),
		),
		noiseHit("highpass", 8000, 1, 0.06, 0.3),
		claps(3, 0.01, 2000, 0.5, 0.15, 0.4),
		oscHit("sine", 200, 80, 0.12, 0.3, 0.7),
		noiseHit("bandpass", 5000, 0.3, 1.5, 0.4),
		noiseHit("highpass", 6000, 1, 0.6, 0.25),
		noiseHit("bandpass", 3500, 2, 0.04, 0.5),
		pitchedOsc("triangle", 0.5, 0.7),
		pitchedFiltered("sawtooth", "lowpass", 6, 1, 0.25, 0.3),
		pitchedPad("sine", 10, 0.1, 0.6, 0.2),
		noiseSweep(500, 8000, 5, 0.35, 0.3),
		pitchedFiltered("sawtooth", "bandpass", 2, 5, 0.3, 0.3),
		pitchedOsc("square", 0.12, 0.3),
		pitchedOsc("sine", 0.1, 0.25),
		noiseBurst(4, 0.03, 3000, 0.05, 0.3, 0.05),
	],
};

const kitTrap: Kit = {
	name: "Trap",
	sounds: [
		oscHit("sine", 80, 28, 0.12, 0.8, 1.0),
		layered(
			noiseHit("bandpass", 4000, 1.5, 0.15, 0.7),
			oscHit("sine", 250, 250, 0.01, 0.06, 0.4),
		),
		noiseHit("highpass", 10000, 0.5, 0.04, 0.35),
		claps(4, 0.008, 2500, 0.8, 0.12, 0.45),
		oscHit("sine", 120, 45, 0.1, 0.4, 0.8),
		noiseHit("bandpass", 6000, 0.5, 1.8, 0.35),
		noiseHit("highpass", 7000, 1, 0.5, 0.2),
		noiseHit("bandpass", 4500, 3, 0.03, 0.55),
		pitchedOsc("sawtooth", 0.6, 0.8),
		pitchedFiltered("square", "lowpass", 8, 2, 0.2, 0.3),
		pitchedPad("sine", 8, 0.15, 0.8, 0.18),
		noiseSweep(400, 12000, 6, 0.4, 0.3),
		pitchedFiltered("sawtooth", "bandpass", 2, 6, 0.35, 0.25),
		pitchedOsc("sawtooth", 0.1, 0.3),
		pitchedOsc("square", 0.08, 0.22),
		noiseBurst(6, 0.02, 4000, 0.04, 0.25, 0.04),
	],
};

const kitLoFi: Kit = {
	name: "Lo-Fi",
	sounds: [
		oscHit("sine", 120, 45, 0.06, 0.35, 0.7),
		layered(
			noiseHit("bandpass", 2000, 0.8, 0.25, 0.4),
			oscHit("sine", 180, 180, 0.01, 0.12, 0.35),
		),
		noiseHit("highpass", 6000, 0.5, 0.08, 0.2),
		claps(2, 0.015, 1500, 0.3, 0.18, 0.3),
		oscHit("sine", 180, 70, 0.1, 0.25, 0.55),
		noiseHit("bandpass", 3000, 0.5, 1.2, 0.25),
		noiseHit("highpass", 5000, 0.5, 0.5, 0.18),
		noiseHit("bandpass", 2500, 1.5, 0.05, 0.35),
		pitchedOsc("sine", 0.4, 0.55),
		pitchedFiltered("triangle", "lowpass", 4, 1, 0.3, 0.25),
		pitchedPad("sine", 6, 0.15, 0.8, 0.18),
		noiseSweep(300, 4000, 3, 0.5, 0.2),
		pitchedFiltered("sine", "bandpass", 2, 4, 0.35, 0.2),
		pitchedOsc("triangle", 0.18, 0.22),
		pitchedOsc("sine", 0.14, 0.18),
		noiseBurst(3, 0.04, 2000, 0.06, 0.2, 0.03),
	],
};

const kitAcoustic: Kit = {
	name: "Acoustic",
	sounds: [
		oscHit("sine", 200, 55, 0.04, 0.25, 0.85),
		layered(
			noiseHit("bandpass", 3500, 1.2, 0.18, 0.55),
			oscHit("sine", 220, 220, 0.01, 0.08, 0.45),
		),
		noiseHit("highpass", 9000, 0.8, 0.05, 0.28),
		claps(1, 0, 2200, 0.6, 0.14, 0.5),
		oscHit("sine", 250, 100, 0.08, 0.2, 0.7),
		noiseHit("bandpass", 4000, 0.4, 2.0, 0.35),
		noiseHit("highpass", 7000, 0.6, 0.8, 0.22),
		noiseHit("bandpass", 5000, 2, 0.03, 0.45),
		pitchedOsc("sine", 0.35, 0.6),
		pitchedFiltered("sine", "lowpass", 5, 1, 0.3, 0.3),
		pitchedPad("sine", 12, 0.12, 0.7, 0.2),
		noiseSweep(600, 6000, 4, 0.4, 0.25),
		pitchedFiltered("sawtooth", "bandpass", 2, 4, 0.3, 0.25),
		pitchedOsc("sine", 0.14, 0.28),
		pitchedOsc("sine", 0.12, 0.2),
		noiseBurst(4, 0.025, 3500, 0.04, 0.3, 0.05),
	],
};

const kitElectronic: Kit = {
	name: "Electronic",
	sounds: [
		oscHit("sine", 180, 35, 0.06, 0.3, 0.95),
		layered(
			noiseHit("bandpass", 5000, 2, 0.12, 0.5),
			oscHit("square", 180, 180, 0.01, 0.05, 0.3),
		),
		noiseHit("highpass", 11000, 1, 0.035, 0.32),
		claps(5, 0.006, 3000, 1, 0.1, 0.35),
		oscHit("square", 150, 60, 0.08, 0.2, 0.6),
		noiseHit("bandpass", 7000, 0.6, 1.6, 0.3),
		noiseHit("highpass", 8000, 1.5, 0.4, 0.2),
		noiseHit("bandpass", 6000, 4, 0.025, 0.5),
		pitchedOsc("sawtooth", 0.45, 0.65),
		pitchedFiltered("sawtooth", "lowpass", 12, 3, 0.18, 0.35),
		pitchedPad("sawtooth", 15, 0.08, 0.5, 0.15),
		noiseSweep(200, 15000, 8, 0.3, 0.3),
		pitchedFiltered("square", "bandpass", 3, 8, 0.25, 0.3),
		pitchedOsc("square", 0.08, 0.32),
		pitchedOsc("square", 0.06, 0.22),
		noiseBurst(8, 0.015, 5000, 0.03, 0.2, 0.03),
	],
};

// ── Public API ─────────────────────────────────────────────

export const KITS: Kit[] = [kit808, kitTrap, kitLoFi, kitAcoustic, kitElectronic];

export function triggerSound(
	track: number,
	time?: number,
	velocity: number = 1,
	kitIndex: number = 0,
	note?: number,
) {
	if (hasSample(track)) {
		playSample(track, time, velocity, note);
		return;
	}

	const trackType = getTrackType(track);
	if (trackType === "melodic") {
		const config = getTrackInstrumentConfig(track);
		const sfPlayer = getSoundFontPlayer();
		const ctx = getContext();
		const t = time ?? ctx.currentTime;
		const midiNote = note ?? 60;
		const sfAvailable = config.sfEnabled && sfPlayer?.isLoaded();
		const trackDest = getTrackDest(track);

		if (sfAvailable) {
			const sfVel = velocity * (1 - config.mixRatio);
			sfPlayer!.triggerNote(config.sfChannel, midiNote, sfVel, 0.3, t, trackDest);
		}

		if (config.synthEnabled) {
			const synth = getTrackSynth(track);
			if (synth) {
				const synthVel = sfAvailable ? velocity * config.mixRatio : velocity;
				if (synthVel > 0.01) synth.triggerNote(midiNote, synthVel, 0.3, t);
			}
		} else if (!sfAvailable) {
			const synth = getTrackSynth(track);
			if (synth) synth.triggerNote(midiNote, velocity, 0.3, t);
		}

		return;
	}

	const ctx = getContext();
	const t = time ?? ctx.currentTime;
	const dest = getTrackDest(track);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, dest, t, velocity, note);
}

export function triggerSoundWithDuration(
	track: number,
	time: number,
	velocity: number,
	kitIndex: number,
	note: number,
	durationSec: number,
) {
	if (hasSample(track)) {
		playSample(track, time, velocity, note);
		return;
	}

	const trackType = getTrackType(track);
	if (trackType === "melodic") {
		const config = getTrackInstrumentConfig(track);
		const sfPlayer = getSoundFontPlayer();
		const sfAvailable = config.sfEnabled && sfPlayer?.isLoaded();
		const trackDest = getTrackDest(track);

		if (sfAvailable) {
			const sfVel = velocity * (1 - config.mixRatio);
			sfPlayer!.triggerNote(config.sfChannel, note, sfVel, durationSec, time, trackDest);
		}

		if (config.synthEnabled) {
			const synth = getTrackSynth(track);
			if (synth) {
				const synthVel = sfAvailable ? velocity * config.mixRatio : velocity;
				if (synthVel > 0.01) synth.triggerNote(note, synthVel, durationSec, time);
			}
		} else if (!sfAvailable) {
			const synth = getTrackSynth(track);
			if (synth) synth.triggerNote(note, velocity, durationSec, time);
		}

		return;
	}

	const ctx = getContext();
	const trackDest = getTrackDest(track);
	const gate = ctx.createGain();
	gate.gain.setValueAtTime(1, time);
	gate.gain.setValueAtTime(1, time + durationSec);
	gate.gain.linearRampToValueAtTime(0, time + durationSec + 0.02);
	gate.connect(trackDest);
	const kit = KITS[kitIndex] ?? KITS[0];
	kit.sounds[track]?.(ctx, gate, time, velocity, note);
}

// Legacy compat: SYNTHS array for bounceBeatLab
export const SYNTHS = kit808.sounds.map((fn) => {
	return (time: number) => {
		const ctx = getContext();
		fn(ctx, getMaster(), time, 1);
	};
});
