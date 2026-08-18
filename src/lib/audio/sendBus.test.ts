import { describe, it, expect, beforeEach } from "vitest";
import { createBusConfig, createSendBus, rebuildBusEffects, disposeSendBus } from "./sendBus";
import type { SendBusConfig } from "./sendBus";

function mockAudioContext(): AudioContext {
	const gains: any[] = [];
	const ctx = {
		createGain: () => {
			const node = {
				gain: { value: 1, setValueAtTime: () => {} },
				connect: (dest: any) => dest,
				disconnect: () => {},
			};
			gains.push(node);
			return node;
		},
		createBiquadFilter: () => ({
			type: "lowpass",
			frequency: { value: 1000 },
			Q: { value: 1 },
			gain: { value: 0 },
			connect: (dest: any) => dest,
			disconnect: () => {},
		}),
		createDelay: () => ({
			delayTime: { value: 0.3 },
			connect: (dest: any) => dest,
			disconnect: () => {},
		}),
		createConvolver: () => ({
			buffer: null,
			connect: (dest: any) => dest,
			disconnect: () => {},
		}),
		createWaveShaper: () => ({
			curve: null,
			oversample: "none",
			connect: (dest: any) => dest,
			disconnect: () => {},
		}),
		createDynamicsCompressor: () => ({
			threshold: { value: -24 },
			knee: { value: 30 },
			ratio: { value: 12 },
			attack: { value: 0.003 },
			release: { value: 0.25 },
			connect: (dest: any) => dest,
			disconnect: () => {},
		}),
		sampleRate: 44100,
		currentTime: 0,
		_gains: gains,
	};
	return ctx as any;
}

describe("sendBus", () => {
	describe("createBusConfig", () => {
		it("creates config with defaults", () => {
			const cfg = createBusConfig();
			expect(cfg.id).toMatch(/^bus-/);
			expect(cfg.name).toMatch(/^Bus /);
			expect(cfg.color).toBeTruthy();
			expect(cfg.effects).toEqual([]);
			expect(cfg.returnLevel).toBe(0.7);
		});

		it("accepts custom name and color", () => {
			const cfg = createBusConfig("Reverb Bus", "#ff0000");
			expect(cfg.name).toBe("Reverb Bus");
			expect(cfg.color).toBe("#ff0000");
		});
	});

	describe("createSendBus", () => {
		let ctx: AudioContext;
		let destination: any;

		beforeEach(() => {
			ctx = mockAudioContext();
			destination = { connect: () => {} };
		});

		it("creates bus with input and return gain nodes", () => {
			const config = createBusConfig("Test Bus");
			const bus = createSendBus(ctx, config, destination);
			expect(bus.input).toBeTruthy();
			expect(bus.returnGain).toBeTruthy();
			expect(bus.returnGain.gain.value).toBe(0.7);
			expect(bus.effectInstances).toHaveLength(0);
		});

		it("creates bus with effects", () => {
			const config: SendBusConfig = {
				id: "bus-test",
				name: "FX Bus",
				color: "#abc",
				returnLevel: 0.5,
				effects: [
					{ type: "filter", enabled: true, params: { frequency: 1000, resonance: 1, type: 0 } },
				],
			};
			const bus = createSendBus(ctx, config, destination);
			expect(bus.effectInstances).toHaveLength(1);
			expect(bus.returnGain.gain.value).toBe(0.5);
		});

		it("skips disabled effects", () => {
			const config: SendBusConfig = {
				id: "bus-test-2",
				name: "FX Bus",
				color: "#abc",
				returnLevel: 0.7,
				effects: [
					{ type: "filter", enabled: false, params: { frequency: 1000, resonance: 1, type: 0 } },
				],
			};
			const bus = createSendBus(ctx, config, destination);
			expect(bus.effectInstances).toHaveLength(0);
		});
	});

	describe("rebuildBusEffects", () => {
		it("rebuilds effect chain preserving config", () => {
			const ctx = mockAudioContext();
			const destination = { connect: () => {} };
			const config: SendBusConfig = {
				id: "bus-rebuild",
				name: "Rebuild Bus",
				color: "#abc",
				returnLevel: 0.8,
				effects: [],
			};
			const bus = createSendBus(ctx, config, destination as any);
			bus.config.effects.push({ type: "filter", enabled: true, params: { frequency: 500, resonance: 2, type: 0 } });
			rebuildBusEffects(ctx, bus, destination as any);
			expect(bus.effectInstances).toHaveLength(1);
		});
	});

	describe("disposeSendBus", () => {
		it("disposes without errors", () => {
			const ctx = mockAudioContext();
			const destination = { connect: () => {} };
			const config = createBusConfig("Dispose Bus");
			const bus = createSendBus(ctx, config, destination as any);
			expect(() => disposeSendBus(bus)).not.toThrow();
		});
	});
});
