import { parseSf2, type Sf2Data, type Sf2Zone, type Sf2SampleHeader } from "./sf2Parser";

const MAX_VOICES = 32;

interface Voice {
	channel: number;
	note: number;
	source: AudioBufferSourceNode;
	gain: GainNode;
	startTime: number;
	released: boolean;
}

interface ChannelState {
	bank: number;
	program: number;
}

export class SoundFontPlayer {
	private ctx: AudioContext;
	private dest: AudioNode;
	private sf2: Sf2Data | null = null;
	private voices: Voice[] = [];
	private channels: ChannelState[] = Array.from({ length: 16 }, () => ({ bank: 0, program: 0 }));
	private sampleBuffers: Map<number, AudioBuffer> = new Map();

	constructor(ctx: AudioContext, dest: AudioNode) {
		this.ctx = ctx;
		this.dest = dest;
	}

	async load(data: ArrayBuffer): Promise<void> {
		this.sf2 = parseSf2(data);
		this.sampleBuffers.clear();
		this.buildSampleBuffers();
	}

	isLoaded(): boolean {
		return this.sf2 !== null;
	}

	getActiveVoices(): number {
		return this.voices.length;
	}

	getLoadedPrograms(): { bank: number; program: number; name: string }[] {
		if (!this.sf2) return [];
		return this.sf2.presets.map((p) => ({
			bank: p.bank,
			program: p.program,
			name: p.name.trim(),
		}));
	}

	setProgram(channel: number, bank: number, program: number): void {
		if (channel < 0 || channel > 15) return;
		this.channels[channel] = { bank, program };
	}

	noteOn(channel: number, note: number, velocity: number, time?: number, dest?: AudioNode): void {
		if (!this.sf2) return;
		const t = time ?? this.ctx.currentTime;
		const vel = Math.max(0, Math.min(127, Math.round(velocity * 127)));
		const ch = this.channels[channel];
		if (!ch) return;

		const zones = this.findZones(ch.bank, ch.program, note, vel);
		if (zones.length === 0) return;

		if (this.voices.length >= MAX_VOICES) {
			this.stealVoice(t);
		}

		for (const { zone, sample } of zones) {
			const voice = this.createVoice(channel, note, vel, zone, sample, t, dest);
			if (voice) this.voices.push(voice);
		}
	}

	noteOff(channel: number, note: number, time?: number): void {
		const t = time ?? this.ctx.currentTime;
		for (const voice of this.voices) {
			if (voice.channel === channel && voice.note === note && !voice.released) {
				this.releaseVoice(voice, t);
			}
		}
	}

	triggerNote(channel: number, note: number, velocity: number, duration: number, time?: number, dest?: AudioNode): void {
		const t = time ?? this.ctx.currentTime;
		this.noteOn(channel, note, velocity, t, dest);
		this.noteOff(channel, note, t + duration);
	}

	dispose(): void {
		for (const voice of this.voices) {
			try { voice.source.stop(); } catch { /* already stopped */ }
			try { voice.gain.disconnect(); } catch { /* ok */ }
		}
		this.voices = [];
	}

	// ── Private ───────────────────────────────────────────

	private buildSampleBuffers(): void {
		if (!this.sf2) return;
		const { samples, sampleData } = this.sf2;

		for (let i = 0; i < samples.length; i++) {
			const hdr = samples[i];
			if (hdr.sampleType === 0 || hdr.end <= hdr.start) continue;

			const length = hdr.end - hdr.start;
			const buf = this.ctx.createBuffer(1, length, hdr.sampleRate);
			const channel = buf.getChannelData(0);

			for (let s = 0; s < length; s++) {
				const idx = hdr.start + s;
				if (idx < sampleData.length) {
					channel[s] = sampleData[idx] / 32768;
				}
			}

			this.sampleBuffers.set(i, buf);
		}
	}

	private findZones(bank: number, program: number, note: number, vel: number): { zone: Sf2Zone; sample: Sf2SampleHeader }[] {
		if (!this.sf2) return [];

		const preset = this.sf2.presets.find((p) => p.bank === bank && p.program === program);
		if (!preset) return [];

		const results: { zone: Sf2Zone; sample: Sf2SampleHeader }[] = [];

		for (const instZones of this.sf2.instrumentZones) {
			for (const zone of instZones) {
				if (note >= zone.keyLo && note <= zone.keyHi &&
					vel >= zone.velLo && vel <= zone.velHi &&
					zone.sampleIndex >= 0 && zone.sampleIndex < this.sf2.samples.length) {
					results.push({ zone, sample: this.sf2.samples[zone.sampleIndex] });
					if (results.length >= 2) return results;
				}
			}
		}

		return results;
	}

	private createVoice(channel: number, note: number, vel: number, zone: Sf2Zone, sample: Sf2SampleHeader, time: number, dest?: AudioNode): Voice | null {
		const buf = this.sampleBuffers.get(zone.sampleIndex);
		if (!buf) return null;

		const source = this.ctx.createBufferSource();
		source.buffer = buf;

		// Pitch calculation
		const rootKey = zone.rootKey >= 0 ? zone.rootKey : sample.originalPitch;
		const centsTune = (note - rootKey) * 100 + zone.fineTune + sample.pitchCorrection;
		source.playbackRate.value = Math.pow(2, centsTune / 1200);

		// Loop
		if (zone.sampleMode === 1 || zone.sampleMode === 3) {
			source.loop = true;
			const loopStart = (zone.loopStart || sample.loopStart) - sample.start;
			const loopEnd = (zone.loopEnd || sample.loopEnd) - sample.start;
			if (loopEnd > loopStart && loopStart >= 0) {
				source.loopStart = loopStart / sample.sampleRate;
				source.loopEnd = loopEnd / sample.sampleRate;
			}
		}

		// Gain with velocity and attenuation
		const gain = this.ctx.createGain();
		const velGain = vel / 127;
		const attenDb = zone.attenuation / 10;
		const attenLinear = Math.pow(10, -attenDb / 20);
		gain.gain.setValueAtTime(velGain * attenLinear, time);

		// Volume envelope attack
		const attack = this.timecentsToSeconds(zone.attackVolEnv);
		if (attack > 0.001) {
			gain.gain.setValueAtTime(0, time);
			gain.gain.linearRampToValueAtTime(velGain * attenLinear, time + attack);
		}

		source.connect(gain).connect(dest ?? this.dest);
		source.start(time);

		const voice: Voice = { channel, note, source, gain, startTime: time, released: false };

		// Auto-cleanup for non-looping samples
		if (!source.loop) {
			const duration = buf.duration / source.playbackRate.value;
			setTimeout(() => this.removeVoice(voice), (duration + 0.5) * 1000);
		}

		return voice;
	}

	private releaseVoice(voice: Voice, time: number): void {
		voice.released = true;
		const release = this.timecentsToSeconds(-3000);
		const t = time;

		voice.gain.gain.cancelScheduledValues(t);
		voice.gain.gain.setValueAtTime(Math.max(0.001, voice.gain.gain.value), t);
		voice.gain.gain.exponentialRampToValueAtTime(0.001, t + release);

		voice.source.stop(t + release + 0.05);
		setTimeout(() => this.removeVoice(voice), (release + 0.1) * 1000);
	}

	private stealVoice(time: number): void {
		if (this.voices.length === 0) return;
		let oldest = this.voices[0];
		for (const v of this.voices) {
			if (v.startTime < oldest.startTime) oldest = v;
		}
		try { oldest.source.stop(time); } catch { /* ok */ }
		try { oldest.gain.disconnect(); } catch { /* ok */ }
		this.voices = this.voices.filter((v) => v !== oldest);
	}

	private removeVoice(voice: Voice): void {
		this.voices = this.voices.filter((v) => v !== voice);
		try { voice.gain.disconnect(); } catch { /* ok */ }
	}

	private timecentsToSeconds(tc: number): number {
		return Math.pow(2, tc / 1200);
	}
}
