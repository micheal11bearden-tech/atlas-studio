import { type EffectConfig, type EffectInstance, createEffect } from "./effects";

export interface SendBusConfig {
	id: string;
	name: string;
	color: string;
	effects: EffectConfig[];
	returnLevel: number;
}

export interface SendBus {
	config: SendBusConfig;
	input: GainNode;
	returnGain: GainNode;
	effectInstances: EffectInstance[];
}

const BUS_COLORS = ["#9b59b6", "#3498db", "#e67e22", "#2ecc71"];
let busCounter = 0;

export function createBusConfig(name?: string, color?: string): SendBusConfig {
	const idx = busCounter++;
	return {
		id: `bus-${Date.now()}-${idx}`,
		name: name ?? `Bus ${idx + 1}`,
		color: color ?? BUS_COLORS[idx % BUS_COLORS.length],
		effects: [],
		returnLevel: 0.7,
	};
}

export function createSendBus(ctx: AudioContext, config: SendBusConfig, destination: AudioNode): SendBus {
	const input = ctx.createGain();
	const returnGain = ctx.createGain();
	returnGain.gain.value = config.returnLevel;

	let lastNode: AudioNode = input;
	const effectInstances: EffectInstance[] = [];

	for (const fx of config.effects) {
		if (!fx.enabled) continue;
		const inst = createEffect(ctx, fx);
		lastNode.connect(inst.input);
		lastNode = inst.output;
		effectInstances.push(inst);
	}

	lastNode.connect(returnGain);
	returnGain.connect(destination);

	return { config, input, returnGain, effectInstances };
}

export function rebuildBusEffects(ctx: AudioContext, bus: SendBus, destination: AudioNode): void {
	for (const inst of bus.effectInstances) {
		inst.dispose();
	}
	bus.effectInstances = [];

	try { bus.input.disconnect(); } catch { /* ok */ }
	try { bus.returnGain.disconnect(); } catch { /* ok */ }

	let lastNode: AudioNode = bus.input;

	for (const fx of bus.config.effects) {
		if (!fx.enabled) continue;
		const inst = createEffect(ctx, fx);
		lastNode.connect(inst.input);
		lastNode = inst.output;
		bus.effectInstances.push(inst);
	}

	lastNode.connect(bus.returnGain);
	bus.returnGain.connect(destination);
}

export function disposeSendBus(bus: SendBus): void {
	for (const inst of bus.effectInstances) {
		inst.dispose();
	}
	try { bus.input.disconnect(); } catch { /* ok */ }
	try { bus.returnGain.disconnect(); } catch { /* ok */ }
}
