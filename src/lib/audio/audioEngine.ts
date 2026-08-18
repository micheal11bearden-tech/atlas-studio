import { SamplePlayer } from "./samplePlayer";
import { Sampler } from "./sampler";
import type { TrackConfig } from "./trackConfig";
import { type SendBus, type SendBusConfig, createSendBus, rebuildBusEffects, disposeSendBus } from "./sendBus";
import type { EffectType } from "./effects";
import { defaultParams } from "./effects";

// ── TrackChannel ───────────────────────────────────────────

export interface TrackSend {
	busId: string;
	level: number;
	sendGain: GainNode;
}

export interface TrackChannel {
	id: string;
	gain: GainNode;
	pan: StereoPannerNode;
	analyser: AnalyserNode;
	volume: number;
	muted: boolean;
	synth: any | null;
	samplePlayer: SamplePlayer | null;
	sampler: Sampler | null;
	sfChannel: number | null;
	sends: TrackSend[];
}

export interface MeterLevels {
	peak: number;
	rms: number;
}

// ── AudioEngine ────────────────────────────────────────────

export class AudioEngine {
	private ctx: AudioContext;
	private master: GainNode;
	private masterAnalyser: AnalyserNode;
	private channels: Map<string, TrackChannel> = new Map();
	private buses: Map<string, SendBus> = new Map();
	private _meterBuffer: Float32Array;

	constructor(ctx: AudioContext, masterVolume: number = 0.8) {
		this.ctx = ctx;
		this.master = ctx.createGain();
		this.master.gain.value = masterVolume;

		this.masterAnalyser = ctx.createAnalyser();
		this.masterAnalyser.fftSize = 256;
		this.masterAnalyser.smoothingTimeConstant = 0.3;
		this._meterBuffer = new Float32Array(this.masterAnalyser.fftSize);

		if (ctx.destination) {
			this.master.connect(this.masterAnalyser);
			this.masterAnalyser.connect(ctx.destination);
		}
	}

	get context(): AudioContext {
		return this.ctx;
	}

	get masterGain(): GainNode {
		return this.master;
	}

	get channelCount(): number {
		return this.channels.size;
	}

	addChannel(config: TrackConfig): TrackChannel {
		const gain = this.ctx.createGain();
		const pan = this.ctx.createStereoPanner();
		const analyser = this.ctx.createAnalyser();
		analyser.fftSize = 256;
		analyser.smoothingTimeConstant = 0.3;
		gain.connect(pan).connect(this.master);
		pan.connect(analyser);

		let samplePlayer: SamplePlayer | null = null;
		if (config.source === "sample") {
			samplePlayer = new SamplePlayer(config.sampleRef?.buffer ?? null);
		}

		const sfChannel = config.source === "soundfont"
			? config.soundfontConfig?.channel ?? null
			: null;

		let sampler: Sampler | null = null;
		if (config.source === "sample") {
			sampler = new Sampler(config.samplerConfig);
			if (config.sampleRef?.buffer) {
				sampler.setBuffer(config.sampleRef.buffer);
			}
		}

		const channel: TrackChannel = {
			id: config.id,
			gain,
			pan,
			analyser,
			volume: 1,
			muted: false,
			synth: null,
			samplePlayer,
			sampler,
			sfChannel,
			sends: [],
		};

		this.channels.set(config.id, channel);
		return channel;
	}

	removeChannel(trackId: string): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		try { ch.gain.disconnect(); } catch { /* already disconnected */ }
		try { ch.pan.disconnect(); } catch { /* already disconnected */ }
		if (ch.synth && ch.synth.dispose) ch.synth.dispose();
		this.channels.delete(trackId);
	}

	getChannel(trackId: string): TrackChannel | undefined {
		return this.channels.get(trackId);
	}

	getChannelDest(trackId: string): AudioNode {
		return this.channels.get(trackId)?.gain ?? this.master;
	}

	setChannelVolume(trackId: string, volume: number): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		ch.volume = volume;
		if (!ch.muted) ch.gain.gain.value = volume;
	}

	setChannelPan(trackId: string, pan: number): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		ch.pan.pan.value = Math.max(-1, Math.min(1, pan));
	}

	setChannelMuted(trackId: string, muted: boolean): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		ch.muted = muted;
		ch.gain.gain.value = muted ? 0 : ch.volume;
	}

	setMasterVolume(volume: number): void {
		this.master.gain.value = Math.max(0, Math.min(1, volume));
	}

	updateChannelSource(trackId: string, config: TrackConfig): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;

		if (config.source === "sample") {
			if (!ch.samplePlayer) {
				ch.samplePlayer = new SamplePlayer(config.sampleRef?.buffer ?? null);
			} else {
				ch.samplePlayer.setBuffer(config.sampleRef?.buffer ?? null);
			}
		}
		if (config.source === "soundfont") {
			ch.sfChannel = config.soundfontConfig?.channel ?? null;
		}
	}

	// ── Send Bus Management ──────────────────────────────────

	addBus(config: SendBusConfig): SendBus {
		const bus = createSendBus(this.ctx, config, this.master);
		this.buses.set(config.id, bus);
		return bus;
	}

	removeBus(busId: string): void {
		const bus = this.buses.get(busId);
		if (!bus) return;

		for (const ch of this.channels.values()) {
			this.disconnectSend(ch, busId);
		}

		disposeSendBus(bus);
		this.buses.delete(busId);
	}

	getBus(busId: string): SendBus | undefined {
		return this.buses.get(busId);
	}

	getBuses(): SendBus[] {
		return [...this.buses.values()];
	}

	setBusReturnLevel(busId: string, level: number): void {
		const bus = this.buses.get(busId);
		if (!bus) return;
		bus.config.returnLevel = Math.max(0, Math.min(1, level));
		bus.returnGain.gain.value = bus.config.returnLevel;
	}

	addBusEffect(busId: string, type: EffectType): void {
		const bus = this.buses.get(busId);
		if (!bus) return;
		bus.config.effects.push({ type, enabled: true, params: defaultParams(type) });
		rebuildBusEffects(this.ctx, bus, this.master);
	}

	removeBusEffect(busId: string, index: number): void {
		const bus = this.buses.get(busId);
		if (!bus) return;
		bus.config.effects.splice(index, 1);
		rebuildBusEffects(this.ctx, bus, this.master);
	}

	toggleBusEffect(busId: string, index: number): void {
		const bus = this.buses.get(busId);
		if (!bus) return;
		const fx = bus.config.effects[index];
		if (fx) fx.enabled = !fx.enabled;
		rebuildBusEffects(this.ctx, bus, this.master);
	}

	setBusEffectParam(busId: string, index: number, param: string, value: number): void {
		const bus = this.buses.get(busId);
		if (!bus) return;
		const fx = bus.config.effects[index];
		if (!fx) return;
		fx.params[param] = value;
		const inst = bus.effectInstances[index];
		if (inst) inst.update(fx.params);
	}

	// ── Per-Track Send Controls ──────────────────────────────

	setSendLevel(trackId: string, busId: string, level: number): void {
		const ch = this.channels.get(trackId);
		const bus = this.buses.get(busId);
		if (!ch || !bus) return;

		const clamped = Math.max(0, Math.min(1, level));
		const existing = ch.sends.find((s) => s.busId === busId);

		if (existing) {
			existing.level = clamped;
			existing.sendGain.gain.value = clamped;
			return;
		}

		// Create new send connection: track pan → sendGain → bus input
		const sendGain = this.ctx.createGain();
		sendGain.gain.value = clamped;
		ch.pan.connect(sendGain);
		sendGain.connect(bus.input);
		ch.sends.push({ busId, level: clamped, sendGain });
	}

	getSendLevel(trackId: string, busId: string): number {
		const ch = this.channels.get(trackId);
		if (!ch) return 0;
		return ch.sends.find((s) => s.busId === busId)?.level ?? 0;
	}

	private disconnectSend(ch: TrackChannel, busId: string): void {
		const idx = ch.sends.findIndex((s) => s.busId === busId);
		if (idx === -1) return;
		const send = ch.sends[idx];
		try { send.sendGain.disconnect(); } catch { /* ok */ }
		ch.sends.splice(idx, 1);
	}

	// ── Metering ─────────────────────────────────────────────

	getChannelMeter(trackId: string): MeterLevels {
		const ch = this.channels.get(trackId);
		if (!ch) return { peak: 0, rms: 0 };
		return this.readAnalyser(ch.analyser);
	}

	getMasterMeter(): MeterLevels {
		return this.readAnalyser(this.masterAnalyser);
	}

	getAllMeters(): Map<string, MeterLevels> {
		const result = new Map<string, MeterLevels>();
		for (const [id, ch] of this.channels) {
			result.set(id, this.readAnalyser(ch.analyser));
		}
		return result;
	}

	private readAnalyser(analyser: AnalyserNode): MeterLevels {
		const buf = this._meterBuffer;
		analyser.getFloatTimeDomainData(buf);
		let peak = 0;
		let sumSq = 0;
		for (let i = 0; i < buf.length; i++) {
			const abs = Math.abs(buf[i]);
			if (abs > peak) peak = abs;
			sumSq += buf[i] * buf[i];
		}
		const rms = Math.sqrt(sumSq / buf.length);
		return { peak, rms };
	}

	dispose(): void {
		for (const [id] of this.channels) {
			this.removeChannel(id);
		}
		for (const [id] of this.buses) {
			this.removeBus(id);
		}
		try { this.master.disconnect(); } catch { /* ignore */ }
	}
}
