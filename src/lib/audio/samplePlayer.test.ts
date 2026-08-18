import { describe, it, expect, vi } from "vitest";
import { SamplePlayer } from "./samplePlayer";

function mockAudioContext() {
	const bufferSource: any = {
		buffer: null,
		playbackRate: { value: 1 },
		connect: vi.fn().mockReturnThis(),
		start: vi.fn(),
		stop: vi.fn(),
	};
	const gainNode: any = {
		gain: { value: 1 },
		connect: vi.fn().mockReturnThis(),
	};
	return {
		ctx: {
			currentTime: 0,
			createBufferSource: vi.fn(() => bufferSource),
			createGain: vi.fn(() => gainNode),
		} as any,
		bufferSource,
		gainNode,
	};
}

describe("SamplePlayer", () => {
	it("play does nothing when buffer is null", () => {
		const { ctx } = mockAudioContext();
		const player = new SamplePlayer(null);
		const dest = { connect: vi.fn() } as any;
		player.play(ctx, dest, 0, 1);
		expect(ctx.createBufferSource).not.toHaveBeenCalled();
	});

	it("play creates source and connects to dest", () => {
		const { ctx, bufferSource, gainNode } = mockAudioContext();
		const mockBuffer = { duration: 1 } as any;
		const player = new SamplePlayer(mockBuffer);
		const dest = {} as any;
		player.play(ctx, dest, 0.5, 0.8);
		expect(ctx.createBufferSource).toHaveBeenCalled();
		expect(bufferSource.buffer).toBe(mockBuffer);
		expect(gainNode.gain.value).toBeCloseTo(0.8);
		expect(gainNode.connect).toHaveBeenCalledWith(dest);
		expect(bufferSource.start).toHaveBeenCalledWith(0.5);
	});

	it("play applies pitch shift when note differs from root", () => {
		const { ctx, bufferSource } = mockAudioContext();
		const mockBuffer = { duration: 1 } as any;
		const player = new SamplePlayer(mockBuffer, 60);
		const dest = {} as any;
		player.play(ctx, dest, 0, 1, 72); // one octave up
		expect(bufferSource.playbackRate.value).toBeCloseTo(2.0);
	});

	it("play with no note uses original pitch", () => {
		const { ctx, bufferSource } = mockAudioContext();
		const mockBuffer = { duration: 1 } as any;
		const player = new SamplePlayer(mockBuffer, 60);
		const dest = {} as any;
		player.play(ctx, dest, 0, 1);
		expect(bufferSource.playbackRate.value).toBe(1);
	});
});
