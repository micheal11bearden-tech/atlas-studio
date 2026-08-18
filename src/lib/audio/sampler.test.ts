import { describe, it, expect, beforeEach } from "vitest";
import { Sampler, DEFAULT_ADSR, DEFAULT_SAMPLER_CONFIG } from "./sampler";

function createMockAudioContext(): any {
	const nodes: any[] = [];
	return {
		createBufferSource: () => {
			const src: any = {
				buffer: null,
				playbackRate: { value: 1 },
				loop: false,
				loopStart: 0,
				loopEnd: 0,
				connect: (dest: any) => dest,
				start: () => {},
				stop: () => {},
			};
			nodes.push(src);
			return src;
		},
		createGain: () => {
			const gain: any = {
				gain: {
					value: 1,
					setValueAtTime: () => {},
					linearRampToValueAtTime: () => {},
					exponentialRampToValueAtTime: () => {},
				},
				connect: (dest: any) => dest,
				disconnect: () => {},
			};
			return gain;
		},
		createBuffer: (channels: number, length: number, sampleRate: number) => {
			const channelData: Float32Array[] = [];
			for (let i = 0; i < channels; i++) {
				channelData.push(new Float32Array(length));
			}
			return {
				numberOfChannels: channels,
				length,
				sampleRate,
				duration: length / sampleRate,
				getChannelData: (ch: number) => channelData[ch],
			};
		},
		sampleRate: 44100,
		_nodes: nodes,
	};
}

function createMockBuffer(duration: number = 1, sampleRate: number = 44100): any {
	const length = Math.floor(duration * sampleRate);
	const data = new Float32Array(length);
	for (let i = 0; i < length; i++) {
		data[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate);
	}
	return {
		numberOfChannels: 1,
		length,
		sampleRate,
		duration,
		getChannelData: () => data,
	};
}

describe("Sampler", () => {
	let ctx: any;
	let dest: any;

	beforeEach(() => {
		ctx = createMockAudioContext();
		dest = { connect: () => {} };
	});

	describe("constructor", () => {
		it("creates with defaults", () => {
			const s = new Sampler();
			expect(s.config.rootNote).toBe(60);
			expect(s.config.adsr).toEqual(DEFAULT_ADSR);
			expect(s.config.loop.enabled).toBe(false);
			expect(s.config.slices).toEqual([]);
			expect(s.isLoaded).toBe(false);
		});

		it("accepts partial config", () => {
			const s = new Sampler({ rootNote: 48, gain: 0.5 });
			expect(s.config.rootNote).toBe(48);
			expect(s.config.gain).toBe(0.5);
			expect(s.config.adsr).toEqual(DEFAULT_ADSR);
		});
	});

	describe("setBuffer", () => {
		it("sets buffer and updates end offset", () => {
			const s = new Sampler();
			const buf = createMockBuffer(2);
			s.setBuffer(buf);
			expect(s.isLoaded).toBe(true);
			expect(s.duration).toBe(2);
			expect(s.config.endOffset).toBe(2);
			expect(s.config.loop.end).toBe(2);
		});

		it("handles null buffer", () => {
			const s = new Sampler();
			s.setBuffer(null);
			expect(s.isLoaded).toBe(false);
			expect(s.duration).toBe(0);
		});
	});

	describe("play", () => {
		it("plays without errors", () => {
			const s = new Sampler();
			s.setBuffer(createMockBuffer());
			expect(() => s.play(ctx, dest, 0, 0.8)).not.toThrow();
		});

		it("does not play without buffer", () => {
			const s = new Sampler();
			s.play(ctx, dest, 0, 0.8);
			// No error, just no-op
		});

		it("plays with pitch shift", () => {
			const s = new Sampler();
			s.setBuffer(createMockBuffer());
			s.play(ctx, dest, 0, 0.8, 72);
			// Should not throw
		});

		it("plays specific slice", () => {
			const s = new Sampler();
			s.setBuffer(createMockBuffer(2));
			s.autoSlice(4);
			expect(() => s.play(ctx, dest, 0, 0.8, undefined, "slice-1")).not.toThrow();
		});
	});

	describe("autoSlice", () => {
		it("creates equal slices", () => {
			const s = new Sampler();
			s.setBuffer(createMockBuffer(2));
			s.autoSlice(4);
			expect(s.config.slices).toHaveLength(4);
			expect(s.config.slices[0].start).toBeCloseTo(0);
			expect(s.config.slices[0].end).toBeCloseTo(0.5);
			expect(s.config.slices[1].start).toBeCloseTo(0.5);
			expect(s.config.slices[3].end).toBeCloseTo(2);
		});

		it("does nothing without buffer", () => {
			const s = new Sampler();
			s.autoSlice(4);
			expect(s.config.slices).toEqual([]);
		});
	});

	describe("transientSlice", () => {
		it("does nothing without buffer", () => {
			const s = new Sampler();
			s.transientSlice();
			expect(s.config.slices).toEqual([]);
		});

		it("processes buffer without errors", () => {
			const s = new Sampler();
			const buf = createMockBuffer(1);
			// Add some transients
			const data = buf.getChannelData(0);
			for (let i = 0; i < data.length; i++) {
				if (i % 11025 === 0) data[i] = 1;
			}
			s.setBuffer(buf);
			expect(() => s.transientSlice(0.1)).not.toThrow();
		});
	});

	describe("reverse", () => {
		it("plays in reverse", () => {
			const s = new Sampler({ reverse: true });
			s.setBuffer(createMockBuffer());
			expect(() => s.play(ctx, dest, 0, 0.8)).not.toThrow();
		});
	});

	describe("loop", () => {
		it("enables looping", () => {
			const s = new Sampler({ loop: { enabled: true, start: 0.1, end: 0.5 } });
			s.setBuffer(createMockBuffer(1));
			expect(() => s.play(ctx, dest, 0, 0.8)).not.toThrow();
		});
	});

	describe("DEFAULT_SAMPLER_CONFIG", () => {
		it("has valid defaults", () => {
			expect(DEFAULT_SAMPLER_CONFIG.rootNote).toBe(60);
			expect(DEFAULT_SAMPLER_CONFIG.gain).toBe(1);
			expect(DEFAULT_SAMPLER_CONFIG.reverse).toBe(false);
			expect(DEFAULT_SAMPLER_CONFIG.adsr.attack).toBeGreaterThan(0);
			expect(DEFAULT_SAMPLER_CONFIG.adsr.sustain).toBeLessThanOrEqual(1);
		});
	});
});
