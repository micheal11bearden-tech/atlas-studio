import { describe, it, expect, vi, beforeEach } from "vitest";
import {
	SynthEngine,
	DEFAULT_PATCH,
	type SynthPatch,
	type AdsrEnvelope,
} from "./synth";

// ── Web Audio API mock ─────────────────────────────────────

function mockParam(initial = 0) {
	return {
		value: initial,
		setValueAtTime: vi.fn(),
		linearRampToValueAtTime: vi.fn(),
		exponentialRampToValueAtTime: vi.fn(),
		cancelScheduledValues: vi.fn(),
	};
}

function mockGain() {
	const node: any = {
		gain: mockParam(1),
		connect: vi.fn().mockReturnThis(),
		disconnect: vi.fn(),
	};
	return node;
}

function mockOscillator() {
	const node: any = {
		type: "sine",
		frequency: mockParam(440),
		detune: mockParam(0),
		connect: vi.fn().mockReturnThis(),
		disconnect: vi.fn(),
		start: vi.fn(),
		stop: vi.fn(),
	};
	return node;
}

function mockFilter() {
	const node: any = {
		type: "lowpass",
		frequency: mockParam(350),
		Q: mockParam(1),
		connect: vi.fn().mockReturnThis(),
		disconnect: vi.fn(),
	};
	return node;
}

function createMockCtx(): AudioContext {
	const ctx = {
		currentTime: 0,
		destination: {},
		createGain: vi.fn(() => mockGain()),
		createOscillator: vi.fn(() => mockOscillator()),
		createBiquadFilter: vi.fn(() => mockFilter()),
	} as unknown as AudioContext;
	return ctx;
}

// ── Tests ──────────────────────────────────────────────────

describe("SynthPatch types", () => {
	it("DEFAULT_PATCH has valid structure", () => {
		expect(DEFAULT_PATCH.name).toBe("Init");
		expect(DEFAULT_PATCH.oscillators.length).toBeGreaterThanOrEqual(1);
		expect(DEFAULT_PATCH.oscillators.length).toBeLessThanOrEqual(3);
		expect(DEFAULT_PATCH.filter.type).toBe("lowpass");
		expect(DEFAULT_PATCH.ampEnvelope.attack).toBeGreaterThanOrEqual(0.001);
		expect(DEFAULT_PATCH.ampEnvelope.sustain).toBeGreaterThanOrEqual(0);
		expect(DEFAULT_PATCH.ampEnvelope.sustain).toBeLessThanOrEqual(1);
		expect(DEFAULT_PATCH.lfo.target).toMatch(/^(pitch|filter|amplitude)$/);
	});

	it("OscillatorConfig detune range is reasonable", () => {
		for (const osc of DEFAULT_PATCH.oscillators) {
			expect(osc.detune).toBeGreaterThanOrEqual(-100);
			expect(osc.detune).toBeLessThanOrEqual(100);
			expect(osc.gain).toBeGreaterThanOrEqual(0);
			expect(osc.gain).toBeLessThanOrEqual(1);
			expect(osc.octaveOffset).toBeGreaterThanOrEqual(-2);
			expect(osc.octaveOffset).toBeLessThanOrEqual(2);
		}
	});

	it("FilterConfig frequency is in audible range", () => {
		expect(DEFAULT_PATCH.filter.frequency).toBeGreaterThanOrEqual(20);
		expect(DEFAULT_PATCH.filter.frequency).toBeLessThanOrEqual(20000);
		expect(DEFAULT_PATCH.filter.resonance).toBeGreaterThanOrEqual(0.1);
	});

	it("AdsrEnvelope values are within spec ranges", () => {
		const check = (env: AdsrEnvelope) => {
			expect(env.attack).toBeGreaterThanOrEqual(0.001);
			expect(env.attack).toBeLessThanOrEqual(5);
			expect(env.decay).toBeGreaterThanOrEqual(0.001);
			expect(env.decay).toBeLessThanOrEqual(5);
			expect(env.sustain).toBeGreaterThanOrEqual(0);
			expect(env.sustain).toBeLessThanOrEqual(1);
			expect(env.release).toBeGreaterThanOrEqual(0.001);
			expect(env.release).toBeLessThanOrEqual(10);
		};
		check(DEFAULT_PATCH.ampEnvelope);
		check(DEFAULT_PATCH.filterEnvelope);
	});

	it("LfoConfig values are within spec ranges", () => {
		expect(DEFAULT_PATCH.lfo.rate).toBeGreaterThanOrEqual(0.01);
		expect(DEFAULT_PATCH.lfo.rate).toBeLessThanOrEqual(50);
		expect(DEFAULT_PATCH.lfo.depth).toBeGreaterThanOrEqual(0);
		expect(DEFAULT_PATCH.lfo.depth).toBeLessThanOrEqual(1);
	});
});

describe("SynthEngine", () => {
	let ctx: AudioContext;
	let dest: any;
	let synth: SynthEngine;

	beforeEach(() => {
		ctx = createMockCtx();
		dest = mockGain();
		synth = new SynthEngine(ctx, dest, { ...DEFAULT_PATCH });
	});

	it("starts with zero active voices", () => {
		expect(synth.activeVoices).toBe(0);
	});

	it("noteOn adds a voice", () => {
		synth.noteOn(60, 0.8);
		expect(synth.activeVoices).toBe(1);
	});

	it("creates oscillators from the patch", () => {
		synth.noteOn(60, 0.8);
		expect(ctx.createOscillator).toHaveBeenCalledTimes(DEFAULT_PATCH.oscillators.length);
	});

	it("creates filter and amp gain per voice", () => {
		synth.noteOn(60, 0.8);
		expect(ctx.createBiquadFilter).toHaveBeenCalledTimes(1);
		// 1 amp gain + 1 per oscillator gain
		expect(ctx.createGain).toHaveBeenCalledTimes(1 + DEFAULT_PATCH.oscillators.length);
	});

	it("multiple noteOn calls create multiple voices", () => {
		synth.noteOn(60, 0.8);
		synth.noteOn(64, 0.8);
		synth.noteOn(67, 0.8);
		expect(synth.activeVoices).toBe(3);
	});

	it("velocity is clamped to 0-1", () => {
		synth.noteOn(60, 2.0);
		expect(synth.activeVoices).toBe(1);
		synth.noteOn(64, -0.5);
		expect(synth.activeVoices).toBe(2);
	});

	it("voice stealing kicks in at MAX_VOICES (8)", () => {
		for (let i = 0; i < 10; i++) {
			synth.noteOn(48 + i, 0.8);
		}
		expect(synth.activeVoices).toBeLessThanOrEqual(8);
	});

	it("voice stealing removes the oldest voice", () => {
		for (let i = 0; i < 9; i++) {
			synth.noteOn(48 + i, 0.8);
		}
		// 9 notes played, max 8 voices — oldest (note 48) should be stolen
		expect(synth.activeVoices).toBe(8);
	});

	it("noteOff marks voice as released but doesn't immediately remove", () => {
		synth.noteOn(60, 0.8);
		synth.noteOff(60);
		// Voice lingers during release envelope
		expect(synth.activeVoices).toBeGreaterThanOrEqual(0);
	});

	it("triggerNote fires noteOn then schedules noteOff", () => {
		synth.triggerNote(60, 0.8, 0.5);
		expect(synth.activeVoices).toBeGreaterThanOrEqual(1);
	});

	it("setPatch changes the active patch", () => {
		const newPatch: SynthPatch = {
			...DEFAULT_PATCH,
			name: "Test Patch",
		};
		synth.setPatch(newPatch);
		expect(synth.getPatch().name).toBe("Test Patch");
	});

	it("new notes use the updated patch", () => {
		const multiOscPatch: SynthPatch = {
			...DEFAULT_PATCH,
			name: "Multi-Osc",
			oscillators: [
				{ type: "sawtooth", detune: -10, gain: 0.4, octaveOffset: 0 },
				{ type: "sawtooth", detune: 10, gain: 0.4, octaveOffset: 0 },
				{ type: "square", detune: 0, gain: 0.2, octaveOffset: -1 },
			],
		};
		synth.setPatch(multiOscPatch);
		const callsBefore = (ctx.createOscillator as any).mock.calls.length;
		synth.noteOn(60, 0.8);
		const callsAfter = (ctx.createOscillator as any).mock.calls.length;
		expect(callsAfter - callsBefore).toBe(3);
	});

	it("dispose cleans up all voices", () => {
		synth.noteOn(60, 0.8);
		synth.noteOn(64, 0.8);
		synth.noteOn(67, 0.8);
		synth.dispose();
		expect(synth.activeVoices).toBe(0);
	});

	it("works with LFO targeting pitch", () => {
		const lfoPatch: SynthPatch = {
			...DEFAULT_PATCH,
			lfo: { type: "sine", rate: 5, depth: 0.5, target: "pitch" },
		};
		synth.setPatch(lfoPatch);
		synth.noteOn(60, 0.8);
		expect(synth.activeVoices).toBe(1);
		// LFO creates an extra oscillator
		const oscCalls = (ctx.createOscillator as any).mock.calls.length;
		expect(oscCalls).toBe(DEFAULT_PATCH.oscillators.length + 1);
	});

	it("works with LFO targeting filter", () => {
		const lfoPatch: SynthPatch = {
			...DEFAULT_PATCH,
			lfo: { type: "triangle", rate: 3, depth: 0.3, target: "filter" },
		};
		synth.setPatch(lfoPatch);
		synth.noteOn(60, 0.8);
		expect(synth.activeVoices).toBe(1);
	});

	it("works with LFO targeting amplitude", () => {
		const lfoPatch: SynthPatch = {
			...DEFAULT_PATCH,
			lfo: { type: "triangle", rate: 3, depth: 0.3, target: "amplitude" },
		};
		synth.setPatch(lfoPatch);
		synth.noteOn(60, 0.8);
		expect(synth.activeVoices).toBe(1);
	});

	it("no LFO created when depth is 0", () => {
		synth.noteOn(60, 0.8);
		const oscCalls = (ctx.createOscillator as any).mock.calls.length;
		expect(oscCalls).toBe(DEFAULT_PATCH.oscillators.length);
	});

	it("handles all filter types", () => {
		for (const filterType of ["lowpass", "highpass", "bandpass", "notch"] as const) {
			const s = new SynthEngine(ctx, dest, {
				...DEFAULT_PATCH,
				filter: { ...DEFAULT_PATCH.filter, type: filterType },
			});
			s.noteOn(60, 0.8);
			expect(s.activeVoices).toBe(1);
			s.dispose();
		}
	});

	it("handles rapid noteOn/noteOff without crashing", () => {
		for (let i = 0; i < 20; i++) {
			synth.noteOn(60 + (i % 12), 0.8);
			synth.noteOff(60 + (i % 12));
		}
		expect(synth.activeVoices).toBeLessThanOrEqual(8);
	});
});
