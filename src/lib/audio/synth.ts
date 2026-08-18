import { noteToFreq } from "./notes";

// ── Types ──────────────────────────────────────────────────

export interface OscillatorConfig {
	type: "sine" | "square" | "sawtooth" | "triangle";
	detune: number;
	gain: number;
	octaveOffset: number;
}

export interface FilterConfig {
	type: "lowpass" | "highpass" | "bandpass" | "notch";
	frequency: number;
	resonance: number;
}

export interface AdsrEnvelope {
	attack: number;
	decay: number;
	sustain: number;
	release: number;
}

export interface LfoConfig {
	type: "sine" | "square" | "sawtooth" | "triangle";
	rate: number;
	depth: number;
	target: "pitch" | "filter" | "amplitude";
}

export interface SynthPatch {
	name: string;
	oscillators: OscillatorConfig[];
	filter: FilterConfig;
	ampEnvelope: AdsrEnvelope;
	filterEnvelope: AdsrEnvelope;
	lfo: LfoConfig;
}

// ── Voice ──────────────────────────────────────────────────

interface Voice {
	note: number;
	startTime: number;
	oscillators: OscillatorNode[];
	filter: BiquadFilterNode;
	ampGain: GainNode;
	lfo: OscillatorNode | null;
	lfoGain: GainNode | null;
	released: boolean;
}

// ── Synth Engine ───────────────────────────────────────────

const MAX_VOICES = 8;
const MIN_ATTACK = 0.005;

export class SynthEngine {
	private ctx: AudioContext;
	private dest: AudioNode;
	private patch: SynthPatch;
	private voices: Voice[] = [];

	constructor(ctx: AudioContext, dest: AudioNode, patch: SynthPatch) {
		this.ctx = ctx;
		this.dest = dest;
		this.patch = patch;
	}

	setPatch(patch: SynthPatch) {
		this.patch = patch;
	}

	getPatch(): SynthPatch {
		return this.patch;
	}

	noteOn(note: number, velocity: number, time?: number): void {
		const t = time ?? this.ctx.currentTime;
		const vel = Math.max(0, Math.min(1, velocity));

		if (this.voices.length >= MAX_VOICES) {
			this.stealVoice(t);
		}

		const voice = this.createVoice(note, vel, t);
		this.voices.push(voice);
	}

	noteOff(note: number, time?: number): void {
		const t = time ?? this.ctx.currentTime;
		for (const voice of this.voices) {
			if (voice.note === note && !voice.released) {
				this.releaseVoice(voice, t);
			}
		}
	}

	triggerNote(note: number, velocity: number, duration: number, time?: number): void {
		const t = time ?? this.ctx.currentTime;
		this.noteOn(note, velocity, t);
		this.noteOff(note, t + duration);
	}

	dispose(): void {
		const now = this.ctx.currentTime;
		for (const voice of this.voices) {
			this.killVoice(voice, now);
		}
		this.voices = [];
	}

	get activeVoices(): number {
		return this.voices.length;
	}

	// ── Internal ───────────────────────────────────────────

	private createVoice(note: number, velocity: number, time: number): Voice {
		const { patch, ctx, dest } = this;
		const baseFreq = noteToFreq(note);

		const ampGain = ctx.createGain();
		ampGain.gain.setValueAtTime(0, time);

		const filter = ctx.createBiquadFilter();
		filter.type = patch.filter.type;
		filter.Q.setValueAtTime(patch.filter.resonance, time);

		// Filter envelope
		const filterBaseFreq = patch.filter.frequency;
		const fEnv = patch.filterEnvelope;
		const fAttack = Math.max(MIN_ATTACK, fEnv.attack);
		filter.frequency.setValueAtTime(
			Math.max(20, filterBaseFreq * 0.1),
			time,
		);
		filter.frequency.linearRampToValueAtTime(filterBaseFreq, time + fAttack);
		filter.frequency.exponentialRampToValueAtTime(
			Math.max(20, filterBaseFreq * fEnv.sustain + 20),
			time + fAttack + Math.max(0.001, fEnv.decay),
		);

		// Amp envelope (ADSR)
		const aEnv = patch.ampEnvelope;
		const attack = Math.max(MIN_ATTACK, aEnv.attack);
		ampGain.gain.setValueAtTime(0, time);
		ampGain.gain.linearRampToValueAtTime(velocity, time + attack);
		ampGain.gain.exponentialRampToValueAtTime(
			Math.max(0.001, velocity * aEnv.sustain),
			time + attack + Math.max(0.001, aEnv.decay),
		);

		filter.connect(ampGain);
		ampGain.connect(dest);

		// Oscillators
		const oscillators: OscillatorNode[] = [];
		for (const oscConfig of patch.oscillators) {
			const osc = ctx.createOscillator();
			osc.type = oscConfig.type;
			const oscFreq = baseFreq * Math.pow(2, oscConfig.octaveOffset);
			osc.frequency.setValueAtTime(oscFreq, time);
			osc.detune.setValueAtTime(oscConfig.detune, time);

			const oscGain = ctx.createGain();
			oscGain.gain.setValueAtTime(oscConfig.gain, time);
			osc.connect(oscGain).connect(filter);

			osc.start(time);
			oscillators.push(osc);
		}

		// LFO
		let lfo: OscillatorNode | null = null;
		let lfoGain: GainNode | null = null;
		if (patch.lfo.depth > 0) {
			lfo = ctx.createOscillator();
			lfo.type = patch.lfo.type;
			lfo.frequency.setValueAtTime(patch.lfo.rate, time);

			lfoGain = ctx.createGain();

			switch (patch.lfo.target) {
				case "pitch":
					lfoGain.gain.setValueAtTime(patch.lfo.depth * 100, time);
					for (const osc of oscillators) {
						lfo.connect(lfoGain).connect(osc.detune);
					}
					break;
				case "filter":
					lfoGain.gain.setValueAtTime(patch.lfo.depth * patch.filter.frequency, time);
					lfo.connect(lfoGain).connect(filter.frequency);
					break;
				case "amplitude":
					lfoGain.gain.setValueAtTime(patch.lfo.depth * 0.5, time);
					lfo.connect(lfoGain).connect(ampGain.gain);
					break;
			}

			lfo.start(time);
		}

		const releaseEnd = time + attack + aEnv.decay + aEnv.release + 10;

		const voice: Voice = {
			note,
			startTime: time,
			oscillators,
			filter,
			ampGain,
			lfo,
			lfoGain,
			released: false,
		};

		// Auto-cleanup after maximum voice lifetime
		const cleanup = () => this.removeVoice(voice);
		setTimeout(cleanup, (releaseEnd - this.ctx.currentTime) * 1000 + 500);

		return voice;
	}

	private releaseVoice(voice: Voice, time: number): void {
		voice.released = true;
		const release = Math.max(0.01, this.patch.ampEnvelope.release);

		voice.ampGain.gain.cancelScheduledValues(time);
		voice.ampGain.gain.setValueAtTime(
			Math.max(0.001, voice.ampGain.gain.value),
			time,
		);
		voice.ampGain.gain.exponentialRampToValueAtTime(0.001, time + release);

		voice.filter.frequency.cancelScheduledValues(time);

		const stopTime = time + release + 0.05;
		for (const osc of voice.oscillators) {
			osc.stop(stopTime);
		}
		if (voice.lfo) {
			voice.lfo.stop(stopTime);
		}

		setTimeout(() => this.removeVoice(voice), (stopTime - this.ctx.currentTime) * 1000 + 100);
	}

	private stealVoice(time: number): void {
		if (this.voices.length === 0) return;

		// Oldest-note-first voice stealing
		let oldest = this.voices[0];
		for (const v of this.voices) {
			if (v.startTime < oldest.startTime) oldest = v;
		}

		this.killVoice(oldest, time);
		this.voices = this.voices.filter((v) => v !== oldest);
	}

	private killVoice(voice: Voice, time: number): void {
		const fadeTime = 0.005;
		voice.ampGain.gain.cancelScheduledValues(time);
		voice.ampGain.gain.setValueAtTime(
			Math.max(0.001, voice.ampGain.gain.value),
			time,
		);
		voice.ampGain.gain.linearRampToValueAtTime(0, time + fadeTime);

		for (const osc of voice.oscillators) {
			try { osc.stop(time + fadeTime + 0.01); } catch { /* already stopped */ }
		}
		if (voice.lfo) {
			try { voice.lfo.stop(time + fadeTime + 0.01); } catch { /* already stopped */ }
		}
		voice.released = true;
	}

	private removeVoice(voice: Voice): void {
		this.voices = this.voices.filter((v) => v !== voice);
		try { voice.ampGain.disconnect(); } catch { /* already disconnected */ }
		try { voice.filter.disconnect(); } catch { /* already disconnected */ }
		if (voice.lfoGain) {
			try { voice.lfoGain.disconnect(); } catch { /* already disconnected */ }
		}
	}
}

// ── Default patch ──────────────────────────────────────────

export const DEFAULT_PATCH: SynthPatch = {
	name: "Init",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.5, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 2000,
		resonance: 1,
	},
	ampEnvelope: {
		attack: 0.01,
		decay: 0.3,
		sustain: 0.7,
		release: 0.2,
	},
	filterEnvelope: {
		attack: 0.01,
		decay: 0.5,
		sustain: 0.3,
		release: 0.3,
	},
	lfo: {
		type: "sine",
		rate: 1,
		depth: 0,
		target: "filter",
	},
};
