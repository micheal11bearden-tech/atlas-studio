import { describe, it, expect, vi, beforeEach } from "vitest";
import { AudioEngine } from "./audioEngine";
import type { TrackConfig } from "./trackConfig";

function mockParam(initial = 0) {
	return {
		value: initial,
		setValueAtTime: vi.fn(),
		linearRampToValueAtTime: vi.fn(),
		exponentialRampToValueAtTime: vi.fn(),
		cancelScheduledValues: vi.fn(),
	};
}

function mockAnalyser() {
	return {
		fftSize: 256,
		smoothingTimeConstant: 0.3,
		frequencyBinCount: 128,
		connect: vi.fn().mockReturnThis(),
		disconnect: vi.fn(),
		getFloatTimeDomainData: vi.fn((buf: Float32Array) => buf.fill(0)),
		getByteFrequencyData: vi.fn(),
	};
}

function mockAudioContext(): any {
	return {
		currentTime: 0,
		state: "running",
		destination: {},
		resume: vi.fn(),
		createGain: vi.fn(() => ({
			gain: mockParam(1),
			connect: vi.fn().mockReturnThis(),
			disconnect: vi.fn(),
		})),
		createStereoPanner: vi.fn(() => ({
			pan: mockParam(0),
			connect: vi.fn().mockReturnThis(),
			disconnect: vi.fn(),
		})),
		createAnalyser: vi.fn(() => mockAnalyser()),
		createBufferSource: vi.fn(() => ({
			buffer: null,
			playbackRate: { value: 1 },
			connect: vi.fn().mockReturnThis(),
			start: vi.fn(),
			stop: vi.fn(),
		})),
	};
}

function makeConfig(overrides: Partial<TrackConfig> = {}): TrackConfig {
	return {
		id: "trk-test-1",
		name: "Test",
		mode: "rhythm",
		source: "sample",
		color: "#ff0000",
		...overrides,
	};
}

describe("AudioEngine", () => {
	let engine: AudioEngine;
	let ctx: any;

	beforeEach(() => {
		ctx = mockAudioContext();
		engine = new AudioEngine(ctx);
	});

	it("addChannel creates a new channel", () => {
		const config = makeConfig({ id: "trk-1" });
		engine.addChannel(config);
		const ch = engine.getChannel("trk-1");
		expect(ch).toBeDefined();
		expect(ch!.id).toBe("trk-1");
	});

	it("addChannel connects gain -> pan -> master", () => {
		const config = makeConfig({ id: "trk-2" });
		engine.addChannel(config);
		expect(ctx.createGain).toHaveBeenCalled();
		expect(ctx.createStereoPanner).toHaveBeenCalled();
	});

	it("removeChannel removes the channel", () => {
		const config = makeConfig({ id: "trk-3" });
		engine.addChannel(config);
		engine.removeChannel("trk-3");
		expect(engine.getChannel("trk-3")).toBeUndefined();
	});

	it("setChannelVolume updates gain value", () => {
		const config = makeConfig({ id: "trk-4" });
		engine.addChannel(config);
		engine.setChannelVolume("trk-4", 0.5);
		const ch = engine.getChannel("trk-4")!;
		expect(ch.gain.gain.value).toBe(0.5);
	});

	it("setChannelMuted sets gain to 0", () => {
		const config = makeConfig({ id: "trk-5" });
		engine.addChannel(config);
		engine.setChannelVolume("trk-5", 0.7);
		engine.setChannelMuted("trk-5", true);
		const ch = engine.getChannel("trk-5")!;
		expect(ch.gain.gain.value).toBe(0);
	});

	it("setChannelMuted false restores volume", () => {
		const config = makeConfig({ id: "trk-6" });
		engine.addChannel(config);
		engine.setChannelVolume("trk-6", 0.7);
		engine.setChannelMuted("trk-6", true);
		engine.setChannelMuted("trk-6", false);
		const ch = engine.getChannel("trk-6")!;
		expect(ch.gain.gain.value).toBe(0.7);
	});

	it("getChannel returns undefined for unknown ID", () => {
		expect(engine.getChannel("nonexistent")).toBeUndefined();
	});

	it("channelCount returns number of active channels", () => {
		engine.addChannel(makeConfig({ id: "a" }));
		engine.addChannel(makeConfig({ id: "b" }));
		expect(engine.channelCount).toBe(2);
		engine.removeChannel("a");
		expect(engine.channelCount).toBe(1);
	});
});
