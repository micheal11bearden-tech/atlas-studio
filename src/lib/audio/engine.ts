import { createEffect, type EffectConfig, type EffectInstance } from "./effects";
import { SynthEngine, DEFAULT_PATCH, type SynthPatch } from "./synth";
import { SoundFontPlayer } from "./soundfont";
import { InstrumentBank, type TrackInstrumentConfig } from "./instrumentBank";

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;

export function getContext(): AudioContext {
	if (!ctx) {
		ctx = new AudioContext();
		masterGain = ctx.createGain();
		masterGain.gain.value = 0.8;
		masterGain.connect(ctx.destination);
	}
	if (ctx.state === "suspended") {
		void ctx.resume();
	}
	return ctx;
}

export function getMaster(): GainNode {
	getContext();
	return masterGain!;
}

// ── Per-track mixer channels ───────────────────────────────

const TRACK_COUNT = 16;

export type TrackType = "drum" | "melodic" | "sample";

interface TrackChannel {
	gain: GainNode;
	pan: StereoPannerNode;
	volume: number;
	muted: boolean;
	effects: EffectInstance[];
	effectConfigs: EffectConfig[];
	type: TrackType;
	synth: SynthEngine | null;
}

let channels: TrackChannel[] = [];

let soundFontPlayer: SoundFontPlayer | null = null;
let instrumentBank: InstrumentBank = new InstrumentBank();

function ensureChannels() {
	if (channels.length > 0) return;
	const c = getContext();
	const master = getMaster();
	for (let i = 0; i < TRACK_COUNT; i++) {
		const gain = c.createGain();
		const pan = c.createStereoPanner();
		gain.connect(pan).connect(master);
		const type: TrackType = i >= 8 ? "melodic" : "drum";
		const synth = type === "melodic" ? new SynthEngine(c, gain, { ...DEFAULT_PATCH }) : null;
		channels.push({ gain, pan, volume: 1, muted: false, effects: [], effectConfigs: [], type, synth });
	}
}

export function getTrackDest(track: number): AudioNode {
	ensureChannels();
	return channels[track]?.gain ?? getMaster();
}

export function setTrackVolume(track: number, volume: number) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	ch.volume = volume;
	if (!ch.muted) ch.gain.gain.value = volume;
}

export function setTrackPan(track: number, pan: number) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	ch.pan.pan.value = Math.max(-1, Math.min(1, pan));
}

export function setTrackMuted(track: number, muted: boolean) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	ch.muted = muted;
	ch.gain.gain.value = muted ? 0 : ch.volume;
}

export function setMasterVolume(volume: number) {
	getMaster().gain.value = Math.max(0, Math.min(1, volume));
}

// ── Effect chain management ────────────────────────────────

/**
 * Rebuild the signal chain for a track from scratch.
 * Chain: gain → [effect1.input → effect1.output → effect2.input → ...] → pan → master
 * When there are no effects the chain is simply: gain → pan → master.
 */
function rebuildChain(ch: TrackChannel) {
	const master = getMaster();

	// Disconnect existing connections from gain and pan
	try { ch.gain.disconnect(); } catch { /* already disconnected */ }
	try { ch.pan.disconnect(); } catch { /* already disconnected */ }

	const enabledEffects = ch.effects; // already filtered to enabled only

	if (enabledEffects.length === 0) {
		ch.gain.connect(ch.pan).connect(master);
		return;
	}

	// gain → first effect input
	ch.gain.connect(enabledEffects[0].input);

	// chain effects together
	for (let i = 0; i < enabledEffects.length - 1; i++) {
		enabledEffects[i].output.connect(enabledEffects[i + 1].input);
	}

	// last effect output → pan → master
	enabledEffects[enabledEffects.length - 1].output.connect(ch.pan);
	ch.pan.connect(master);
}

export function setTrackEffects(track: number, configs: EffectConfig[]) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;

	// Dispose old effect instances
	for (const fx of ch.effects) {
		try { fx.dispose(); } catch { /* ignore */ }
	}

	const c = getContext();
	const newEffects: EffectInstance[] = [];

	for (const config of configs) {
		if (config.enabled) {
			newEffects.push(createEffect(c, config));
		}
	}

	ch.effects = newEffects;
	ch.effectConfigs = configs;

	rebuildChain(ch);
}

export function updateTrackEffect(
	track: number,
	effectIndex: number,
	params: Record<string, number>,
) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;

	// effectIndex refers to the index in effectConfigs (including disabled ones).
	// We need to find the corresponding EffectInstance in ch.effects, which only
	// holds enabled effects in the same order they appeared in effectConfigs.
	let enabledCount = 0;
	for (let i = 0; i < ch.effectConfigs.length; i++) {
		if (i === effectIndex) {
			if (ch.effectConfigs[i].enabled) {
				ch.effects[enabledCount]?.update(params);
			}
			return;
		}
		if (ch.effectConfigs[i].enabled) enabledCount++;
	}
}

// ── Track type + synth management ─────────────────────────

export function getTrackType(track: number): TrackType {
	ensureChannels();
	return channels[track]?.type ?? "drum";
}

export function setTrackType(track: number, type: TrackType) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	ch.type = type;

	if (type === "melodic" && !ch.synth) {
		const c = getContext();
		ch.synth = new SynthEngine(c, ch.gain, { ...DEFAULT_PATCH });
	}
}

export function getTrackSynth(track: number): SynthEngine | null {
	ensureChannels();
	return channels[track]?.synth ?? null;
}

export function setTrackSynthPatch(track: number, patch: SynthPatch) {
	ensureChannels();
	const ch = channels[track];
	if (!ch) return;
	if (!ch.synth) {
		const c = getContext();
		ch.synth = new SynthEngine(c, ch.gain, patch);
	} else {
		ch.synth.setPatch(patch);
	}
}

// ── SoundFont + Instrument Bank ──────────────────────────────

export function getSoundFontPlayer(): SoundFontPlayer | null {
	return soundFontPlayer;
}

export async function initSoundFont(data: ArrayBuffer): Promise<void> {
	const c = getContext();
	const master = getMaster();
	soundFontPlayer = new SoundFontPlayer(c, master);
	await soundFontPlayer.load(data);
}

export function getInstrumentBank(): InstrumentBank {
	return instrumentBank;
}

export function getTrackInstrumentConfig(track: number): TrackInstrumentConfig {
	return instrumentBank.getTrackConfig(track);
}

export function setTrackInstrumentProgram(track: number, bank: number, program: number): void {
	instrumentBank.setTrackProgram(track, bank, program);
	if (soundFontPlayer) {
		const config = instrumentBank.getTrackConfig(track);
		soundFontPlayer.setProgram(config.sfChannel, bank, program);
	}
}
