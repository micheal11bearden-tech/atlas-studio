type SoundFn = (ctx: AudioContext, dest: AudioNode, time: number, vel: number, note?: number) => void;

export interface DrumPreset {
	id: string;
	name: string;
	kit: string;
	category: string;
	synthRecipe: SoundFn;
}

export const KIT_NAMES = ["808", "Trap", "Lo-Fi", "Acoustic", "Electronic"] as const;
export type KitName = (typeof KIT_NAMES)[number];

// ── Shared utilities ───────────────────────────────────────

let noiseBuffer: AudioBuffer | null = null;

function noise(ctx: AudioContext): AudioBufferSourceNode {
	if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
		const len = ctx.sampleRate * 2;
		noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
		const d = noiseBuffer.getChannelData(0);
		for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
	}
	const src = ctx.createBufferSource();
	src.buffer = noiseBuffer;
	return src;
}

function oscHit(wave: OscillatorType, startFreq: number, endFreq: number, freqRamp: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.setValueAtTime(startFreq, time);
		osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), time + freqRamp);
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

function noiseHit(filterType: BiquadFilterType, freq: number, q: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const n = noise(ctx);
		const f = ctx.createBiquadFilter();
		f.type = filterType;
		f.frequency.value = freq;
		f.Q.value = q;
		const g = ctx.createGain();
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		n.connect(f).connect(g).connect(dest);
		n.start(time);
		n.stop(time + decay + 0.01);
	};
}

function layered(a: SoundFn, b: SoundFn): SoundFn {
	return (ctx, dest, time, vel) => { a(ctx, dest, time, vel); b(ctx, dest, time, vel); };
}

function claps(count: number, spacing: number, filterFreq: number, q: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		for (let i = 0; i < count; i++) {
			const t = time + i * spacing;
			const n = noise(ctx);
			const f = ctx.createBiquadFilter();
			f.type = "bandpass";
			f.frequency.value = filterFreq;
			f.Q.value = q;
			const g = ctx.createGain();
			g.gain.setValueAtTime(baseGain * vel, t);
			g.gain.exponentialRampToValueAtTime(0.001, t + decay);
			n.connect(f).connect(g).connect(dest);
			n.start(t);
			n.stop(t + decay + 0.01);
		}
	};
}

// ── Kit definitions ────────────────────────────────────────

const CATEGORIES = ["kick", "snare", "hihat", "clap", "tom", "crash", "ride", "perc"];

function buildKit(kitName: string, sounds: SoundFn[]): DrumPreset[] {
	return sounds.slice(0, 8).map((recipe, i) => ({
		id: `${kitName.toLowerCase().replace(/\s+/g, "-")}-${CATEGORIES[i]}`,
		name: `${kitName} ${CATEGORIES[i].charAt(0).toUpperCase() + CATEGORIES[i].slice(1)}`,
		kit: kitName,
		category: CATEGORIES[i],
		synthRecipe: recipe,
	}));
}

const kit808Sounds: SoundFn[] = [
	oscHit("sine", 150, 40, 0.08, 0.4, 0.9),
	layered(noiseHit("bandpass", 3000, 1, 0.2, 0.6), oscHit("sine", 200, 200, 0.01, 0.1, 0.5)),
	noiseHit("highpass", 8000, 1, 0.06, 0.3),
	claps(3, 0.01, 2000, 0.5, 0.15, 0.4),
	oscHit("sine", 200, 80, 0.12, 0.3, 0.7),
	noiseHit("bandpass", 5000, 0.3, 1.5, 0.4),
	noiseHit("highpass", 6000, 1, 0.6, 0.25),
	noiseHit("bandpass", 3500, 2, 0.04, 0.5),
];

const kitTrapSounds: SoundFn[] = [
	oscHit("sine", 80, 28, 0.12, 0.8, 1.0),
	layered(noiseHit("bandpass", 4000, 1.5, 0.15, 0.7), oscHit("sine", 250, 250, 0.01, 0.06, 0.4)),
	noiseHit("highpass", 10000, 0.5, 0.04, 0.35),
	claps(4, 0.008, 2500, 0.8, 0.12, 0.45),
	oscHit("sine", 120, 45, 0.1, 0.4, 0.8),
	noiseHit("bandpass", 6000, 0.5, 1.8, 0.35),
	noiseHit("highpass", 7000, 1, 0.5, 0.2),
	noiseHit("bandpass", 4500, 3, 0.03, 0.55),
];

const kitLoFiSounds: SoundFn[] = [
	oscHit("sine", 120, 45, 0.06, 0.35, 0.7),
	layered(noiseHit("bandpass", 2000, 0.8, 0.25, 0.4), oscHit("sine", 180, 180, 0.01, 0.12, 0.35)),
	noiseHit("highpass", 6000, 0.5, 0.08, 0.2),
	claps(2, 0.015, 1500, 0.3, 0.18, 0.3),
	oscHit("sine", 180, 70, 0.1, 0.25, 0.55),
	noiseHit("bandpass", 3000, 0.5, 1.2, 0.25),
	noiseHit("highpass", 5000, 0.5, 0.5, 0.18),
	noiseHit("bandpass", 2500, 1.5, 0.05, 0.35),
];

const kitAcousticSounds: SoundFn[] = [
	oscHit("sine", 200, 55, 0.04, 0.25, 0.85),
	layered(noiseHit("bandpass", 3500, 1.2, 0.18, 0.55), oscHit("sine", 220, 220, 0.01, 0.08, 0.45)),
	noiseHit("highpass", 9000, 0.8, 0.05, 0.28),
	claps(1, 0, 2200, 0.6, 0.14, 0.5),
	oscHit("sine", 250, 100, 0.08, 0.2, 0.7),
	noiseHit("bandpass", 4000, 0.4, 2.0, 0.35),
	noiseHit("highpass", 7000, 0.6, 0.8, 0.22),
	noiseHit("bandpass", 5000, 2, 0.03, 0.45),
];

const kitElectronicSounds: SoundFn[] = [
	oscHit("sine", 180, 35, 0.06, 0.3, 0.95),
	layered(noiseHit("bandpass", 5000, 2, 0.12, 0.5), oscHit("square", 180, 180, 0.01, 0.05, 0.3)),
	noiseHit("highpass", 11000, 1, 0.035, 0.32),
	claps(5, 0.006, 3000, 1, 0.1, 0.35),
	oscHit("square", 150, 60, 0.08, 0.2, 0.6),
	noiseHit("bandpass", 7000, 0.6, 1.6, 0.3),
	noiseHit("highpass", 8000, 1.5, 0.4, 0.2),
	noiseHit("bandpass", 6000, 4, 0.025, 0.5),
];

// ── Public API ─────────────────────────────────────────────

export const DRUM_PRESETS: DrumPreset[] = [
	...buildKit("808", kit808Sounds),
	...buildKit("Trap", kitTrapSounds),
	...buildKit("Lo-Fi", kitLoFiSounds),
	...buildKit("Acoustic", kitAcousticSounds),
	...buildKit("Electronic", kitElectronicSounds),
];

export function getPresetsByKit(kit: string): DrumPreset[] {
	return DRUM_PRESETS.filter((p) => p.kit === kit);
}

export function getPresetByName(name: string): DrumPreset | undefined {
	return DRUM_PRESETS.find((p) => p.name === name);
}

export function getPresetsByCategory(category: string): DrumPreset[] {
	return DRUM_PRESETS.filter((p) => p.category === category);
}
