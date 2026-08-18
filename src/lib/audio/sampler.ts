export interface AdsrEnvelope {
	attack: number;
	decay: number;
	sustain: number;
	release: number;
}

export interface LoopConfig {
	enabled: boolean;
	start: number;
	end: number;
}

export interface Slice {
	id: string;
	start: number;
	end: number;
	name: string;
}

export interface SamplerConfig {
	rootNote: number;
	adsr: AdsrEnvelope;
	loop: LoopConfig;
	slices: Slice[];
	gain: number;
	reverse: boolean;
	startOffset: number;
	endOffset: number;
}

export const DEFAULT_ADSR: AdsrEnvelope = {
	attack: 0.005,
	decay: 0.1,
	sustain: 0.8,
	release: 0.1,
};

export const DEFAULT_SAMPLER_CONFIG: SamplerConfig = {
	rootNote: 60,
	adsr: { ...DEFAULT_ADSR },
	loop: { enabled: false, start: 0, end: 0 },
	slices: [],
	gain: 1,
	reverse: false,
	startOffset: 0,
	endOffset: 0,
};

export class Sampler {
	private buffer: AudioBuffer | null = null;
	private reversedBuffer: AudioBuffer | null = null;
	config: SamplerConfig;

	constructor(config?: Partial<SamplerConfig>) {
		this.config = { ...DEFAULT_SAMPLER_CONFIG, ...config };
	}

	setBuffer(buffer: AudioBuffer | null): void {
		this.buffer = buffer;
		this.reversedBuffer = null;
		if (buffer && this.config.endOffset === 0) {
			this.config.endOffset = buffer.duration;
		}
		if (buffer && this.config.loop.end === 0) {
			this.config.loop.end = buffer.duration;
		}
	}

	get isLoaded(): boolean {
		return this.buffer !== null;
	}

	get duration(): number {
		return this.buffer?.duration ?? 0;
	}

	play(
		ctx: AudioContext,
		dest: AudioNode,
		time: number,
		velocity: number,
		note?: number,
		sliceId?: string,
	): void {
		const buf = this.getPlaybackBuffer(ctx);
		if (!buf) return;

		const src = ctx.createBufferSource();
		src.buffer = buf;

		// Pitch shift
		if (note !== undefined && note !== this.config.rootNote) {
			src.playbackRate.value = Math.pow(2, (note - this.config.rootNote) / 12);
		}

		// Loop config
		if (this.config.loop.enabled && !sliceId) {
			src.loop = true;
			src.loopStart = this.config.loop.start;
			src.loopEnd = this.config.loop.end > 0 ? this.config.loop.end : buf.duration;
		}

		// ADSR envelope
		const envGain = ctx.createGain();
		const { attack, decay, sustain, release } = this.config.adsr;
		const peakVelocity = velocity * this.config.gain;

		envGain.gain.setValueAtTime(0.001, time);
		envGain.gain.linearRampToValueAtTime(peakVelocity, time + attack);
		envGain.gain.linearRampToValueAtTime(peakVelocity * sustain, time + attack + decay);

		src.connect(envGain);
		envGain.connect(dest);

		// Determine start/end from slice or config
		let offset = this.config.startOffset;
		let duration: number | undefined;

		if (sliceId) {
			const slice = this.config.slices.find((s) => s.id === sliceId);
			if (slice) {
				offset = slice.start;
				duration = slice.end - slice.start;
			}
		} else if (this.config.endOffset > 0 && this.config.endOffset < buf.duration) {
			duration = this.config.endOffset - offset;
		}

		if (duration !== undefined) {
			src.start(time, offset, duration);
			// Schedule release at note end
			const releaseStart = time + duration - release;
			if (releaseStart > time) {
				envGain.gain.setValueAtTime(peakVelocity * sustain, releaseStart);
				envGain.gain.linearRampToValueAtTime(0.001, releaseStart + release);
			}
		} else {
			src.start(time, offset);
		}
	}

	autoSlice(count: number): void {
		if (!this.buffer) return;
		const dur = this.buffer.duration;
		const sliceLen = dur / count;
		this.config.slices = [];
		for (let i = 0; i < count; i++) {
			this.config.slices.push({
				id: `slice-${i}`,
				start: i * sliceLen,
				end: (i + 1) * sliceLen,
				name: `Slice ${i + 1}`,
			});
		}
	}

	transientSlice(threshold: number = 0.3): void {
		if (!this.buffer) return;
		const data = this.buffer.getChannelData(0);
		const sampleRate = this.buffer.sampleRate;
		const windowSize = Math.floor(sampleRate * 0.01);
		const slices: Slice[] = [];
		let lastCut = 0;
		let sliceIdx = 0;

		for (let i = windowSize; i < data.length - windowSize; i += windowSize) {
			let energy = 0;
			let prevEnergy = 0;
			for (let j = 0; j < windowSize; j++) {
				energy += Math.abs(data[i + j]);
				prevEnergy += Math.abs(data[i - windowSize + j]);
			}
			energy /= windowSize;
			prevEnergy /= windowSize;

			if (energy > threshold && energy > prevEnergy * 2) {
				if (i / sampleRate - lastCut > 0.05) {
					if (lastCut > 0) {
						slices.push({
							id: `slice-${sliceIdx}`,
							start: lastCut,
							end: i / sampleRate,
							name: `Slice ${sliceIdx + 1}`,
						});
						sliceIdx++;
					}
					lastCut = i / sampleRate;
				}
			}
		}

		// Final slice to end
		if (lastCut > 0) {
			slices.push({
				id: `slice-${sliceIdx}`,
				start: lastCut,
				end: this.buffer.duration,
				name: `Slice ${sliceIdx + 1}`,
			});
		}

		this.config.slices = slices;
	}

	private getPlaybackBuffer(ctx: AudioContext): AudioBuffer | null {
		if (!this.buffer) return null;
		if (!this.config.reverse) return this.buffer;

		if (!this.reversedBuffer) {
			const buf = this.buffer;
			this.reversedBuffer = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
			for (let ch = 0; ch < buf.numberOfChannels; ch++) {
				const src = buf.getChannelData(ch);
				const dst = this.reversedBuffer.getChannelData(ch);
				for (let i = 0; i < src.length; i++) {
					dst[i] = src[src.length - 1 - i];
				}
			}
		}

		return this.reversedBuffer;
	}
}
