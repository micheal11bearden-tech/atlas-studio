import { describe, it, expect, vi, beforeEach } from "vitest";
import { SoundFontPlayer } from "./soundfont";

const mockCtx = {
	currentTime: 0,
	createBufferSource: vi.fn(() => ({
		buffer: null,
		playbackRate: { value: 1, setValueAtTime: vi.fn() },
		loop: false,
		loopStart: 0,
		loopEnd: 0,
		connect: vi.fn().mockReturnThis(),
		start: vi.fn(),
		stop: vi.fn(),
		disconnect: vi.fn(),
	})),
	createGain: vi.fn(() => ({
		gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() },
		connect: vi.fn().mockReturnThis(),
		disconnect: vi.fn(),
	})),
	createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => ({
		numberOfChannels: channels,
		length,
		sampleRate,
		getChannelData: vi.fn(() => new Float32Array(length)),
	})),
	sampleRate: 44100,
} as unknown as AudioContext;

const mockDest = { connect: vi.fn() } as unknown as AudioNode;

describe("SoundFontPlayer", () => {
	let player: SoundFontPlayer;

	beforeEach(() => {
		vi.clearAllMocks();
		player = new SoundFontPlayer(mockCtx, mockDest);
	});

	it("starts unloaded", () => {
		expect(player.isLoaded()).toBe(false);
	});

	it("setProgram sets channel program without throwing", () => {
		expect(() => player.setProgram(0, 0, 0)).not.toThrow();
	});

	it("noteOn does nothing when not loaded", () => {
		player.noteOn(0, 60, 100);
		expect(mockCtx.createBufferSource).not.toHaveBeenCalled();
	});

	it("getActiveVoices starts at 0", () => {
		expect(player.getActiveVoices()).toBe(0);
	});
});
