import type { SynthPatch } from "./synth";

// ── Bass (4) ───────────────────────────────────────────────

const subBass: SynthPatch = {
	name: "Sub Bass",
	oscillators: [
		{ type: "sine", detune: 0, gain: 0.8, octaveOffset: -1 },
	],
	filter: {
		type: "lowpass",
		frequency: 300,
		resonance: 1,
	},
	ampEnvelope: { attack: 0.005, decay: 0.1, sustain: 0.9, release: 0.1 },
	filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.8, release: 0.1 },
	lfo: { type: "sine", rate: 0.5, depth: 0, target: "filter" },
};

const acidBass: SynthPatch = {
	name: "Acid Bass",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.7, octaveOffset: -1 },
	],
	filter: {
		type: "lowpass",
		frequency: 800,
		resonance: 15,
	},
	ampEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.6, release: 0.08 },
	filterEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.1 },
	lfo: { type: "sine", rate: 0.1, depth: 0, target: "filter" },
};

const reeseBass: SynthPatch = {
	name: "Reese Bass",
	oscillators: [
		{ type: "sawtooth", detune: -12, gain: 0.5, octaveOffset: -1 },
		{ type: "sawtooth", detune: 12, gain: 0.5, octaveOffset: -1 },
	],
	filter: {
		type: "lowpass",
		frequency: 600,
		resonance: 2,
	},
	ampEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.15 },
	filterEnvelope: { attack: 0.01, decay: 0.8, sustain: 0.3, release: 0.2 },
	lfo: { type: "sine", rate: 0.3, depth: 0.15, target: "filter" },
};

const pluckBass: SynthPatch = {
	name: "Pluck Bass",
	oscillators: [
		{ type: "square", detune: 0, gain: 0.6, octaveOffset: -1 },
	],
	filter: {
		type: "lowpass",
		frequency: 1200,
		resonance: 3,
	},
	ampEnvelope: { attack: 0.005, decay: 0.25, sustain: 0.2, release: 0.1 },
	filterEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.1, release: 0.05 },
	lfo: { type: "sine", rate: 1, depth: 0, target: "filter" },
};

// ── Lead (4) ───────────────────────────────────────────────

const sawLead: SynthPatch = {
	name: "Saw Lead",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.5, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 4000,
		resonance: 2,
	},
	ampEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.7, release: 0.2 },
	filterEnvelope: { attack: 0.01, decay: 0.5, sustain: 0.4, release: 0.3 },
	lfo: { type: "sine", rate: 5, depth: 0.1, target: "pitch" },
};

const squareLead: SynthPatch = {
	name: "Square Lead",
	oscillators: [
		{ type: "square", detune: 0, gain: 0.4, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 3000,
		resonance: 1.5,
	},
	ampEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.15 },
	filterEnvelope: { attack: 0.01, decay: 0.4, sustain: 0.5, release: 0.2 },
	lfo: { type: "sine", rate: 6, depth: 0.08, target: "pitch" },
};

const detunedLead: SynthPatch = {
	name: "Detuned Lead",
	oscillators: [
		{ type: "sawtooth", detune: -15, gain: 0.4, octaveOffset: 0 },
		{ type: "sawtooth", detune: 15, gain: 0.4, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 5000,
		resonance: 1,
	},
	ampEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.7, release: 0.25 },
	filterEnvelope: { attack: 0.02, decay: 0.5, sustain: 0.3, release: 0.3 },
	lfo: { type: "sine", rate: 4, depth: 0.05, target: "pitch" },
};

const syncLead: SynthPatch = {
	name: "Sync Lead",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.5, octaveOffset: 0 },
		{ type: "square", detune: 5, gain: 0.3, octaveOffset: 1 },
	],
	filter: {
		type: "lowpass",
		frequency: 6000,
		resonance: 3,
	},
	ampEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.6, release: 0.15 },
	filterEnvelope: { attack: 0.005, decay: 0.4, sustain: 0.2, release: 0.2 },
	lfo: { type: "sine", rate: 0.5, depth: 0.2, target: "filter" },
};

// ── Pad (4) ────────────────────────────────────────────────

const warmPad: SynthPatch = {
	name: "Warm Pad",
	oscillators: [
		{ type: "sawtooth", detune: -8, gain: 0.3, octaveOffset: 0 },
		{ type: "sawtooth", detune: 8, gain: 0.3, octaveOffset: 0 },
		{ type: "triangle", detune: 0, gain: 0.2, octaveOffset: -1 },
	],
	filter: {
		type: "lowpass",
		frequency: 2500,
		resonance: 0.5,
	},
	ampEnvelope: { attack: 0.8, decay: 1.0, sustain: 0.7, release: 1.5 },
	filterEnvelope: { attack: 0.5, decay: 1.5, sustain: 0.6, release: 1.0 },
	lfo: { type: "sine", rate: 0.3, depth: 0.1, target: "filter" },
};

const stringPad: SynthPatch = {
	name: "String Pad",
	oscillators: [
		{ type: "sawtooth", detune: -6, gain: 0.35, octaveOffset: 0 },
		{ type: "sawtooth", detune: 6, gain: 0.35, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 3000,
		resonance: 0.7,
	},
	ampEnvelope: { attack: 1.0, decay: 0.5, sustain: 0.8, release: 2.0 },
	filterEnvelope: { attack: 0.8, decay: 1.0, sustain: 0.5, release: 1.5 },
	lfo: { type: "sine", rate: 5, depth: 0.03, target: "pitch" },
};

const ambientPad: SynthPatch = {
	name: "Ambient Pad",
	oscillators: [
		{ type: "sine", detune: -5, gain: 0.3, octaveOffset: 0 },
		{ type: "triangle", detune: 5, gain: 0.3, octaveOffset: 1 },
	],
	filter: {
		type: "lowpass",
		frequency: 1800,
		resonance: 1,
	},
	ampEnvelope: { attack: 2.0, decay: 1.0, sustain: 0.6, release: 3.0 },
	filterEnvelope: { attack: 1.5, decay: 2.0, sustain: 0.4, release: 2.0 },
	lfo: { type: "sine", rate: 0.15, depth: 0.2, target: "filter" },
};

const choirPad: SynthPatch = {
	name: "Choir Pad",
	oscillators: [
		{ type: "sawtooth", detune: -10, gain: 0.25, octaveOffset: 0 },
		{ type: "sawtooth", detune: 10, gain: 0.25, octaveOffset: 0 },
		{ type: "sine", detune: 0, gain: 0.2, octaveOffset: 1 },
	],
	filter: {
		type: "bandpass",
		frequency: 2000,
		resonance: 3,
	},
	ampEnvelope: { attack: 1.5, decay: 0.8, sustain: 0.7, release: 2.5 },
	filterEnvelope: { attack: 1.0, decay: 1.5, sustain: 0.5, release: 1.5 },
	lfo: { type: "sine", rate: 4, depth: 0.04, target: "pitch" },
};

// ── Pluck (3) ──────────────────────────────────────────────

const shortPluck: SynthPatch = {
	name: "Short Pluck",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.6, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 5000,
		resonance: 2,
	},
	ampEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.05, release: 0.1 },
	filterEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.05, release: 0.05 },
	lfo: { type: "sine", rate: 1, depth: 0, target: "filter" },
};

const bellPluck: SynthPatch = {
	name: "Bell Pluck",
	oscillators: [
		{ type: "sine", detune: 0, gain: 0.4, octaveOffset: 0 },
		{ type: "sine", detune: 0, gain: 0.2, octaveOffset: 2 },
	],
	filter: {
		type: "lowpass",
		frequency: 8000,
		resonance: 1,
	},
	ampEnvelope: { attack: 0.005, decay: 0.8, sustain: 0.1, release: 0.5 },
	filterEnvelope: { attack: 0.005, decay: 0.6, sustain: 0.1, release: 0.3 },
	lfo: { type: "sine", rate: 1, depth: 0, target: "filter" },
};

const guitarPluck: SynthPatch = {
	name: "Guitar Pluck",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.4, octaveOffset: 0 },
		{ type: "square", detune: 0, gain: 0.2, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 3500,
		resonance: 1.5,
	},
	ampEnvelope: { attack: 0.005, decay: 0.4, sustain: 0.15, release: 0.2 },
	filterEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.15 },
	lfo: { type: "sine", rate: 1, depth: 0, target: "filter" },
};

// ── Keys (3) ───────────────────────────────────────────────

const electricPiano: SynthPatch = {
	name: "Electric Piano",
	oscillators: [
		{ type: "sine", detune: 0, gain: 0.5, octaveOffset: 0 },
		{ type: "sine", detune: 0, gain: 0.15, octaveOffset: 2 },
	],
	filter: {
		type: "lowpass",
		frequency: 4500,
		resonance: 0.5,
	},
	ampEnvelope: { attack: 0.005, decay: 1.0, sustain: 0.3, release: 0.5 },
	filterEnvelope: { attack: 0.005, decay: 0.8, sustain: 0.3, release: 0.4 },
	lfo: { type: "sine", rate: 4, depth: 0.02, target: "pitch" },
};

const organ: SynthPatch = {
	name: "Organ",
	oscillators: [
		{ type: "sine", detune: 0, gain: 0.35, octaveOffset: 0 },
		{ type: "sine", detune: 0, gain: 0.25, octaveOffset: 1 },
		{ type: "sine", detune: 0, gain: 0.15, octaveOffset: -1 },
	],
	filter: {
		type: "lowpass",
		frequency: 5000,
		resonance: 0.3,
	},
	ampEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.08 },
	filterEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.08 },
	lfo: { type: "sine", rate: 6, depth: 0.03, target: "pitch" },
};

const clav: SynthPatch = {
	name: "Clav",
	oscillators: [
		{ type: "square", detune: 0, gain: 0.5, octaveOffset: 0 },
	],
	filter: {
		type: "bandpass",
		frequency: 2500,
		resonance: 4,
	},
	ampEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.08 },
	filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.1, release: 0.05 },
	lfo: { type: "sine", rate: 1, depth: 0, target: "filter" },
};

// ── FX (2) ─────────────────────────────────────────────────

const riser: SynthPatch = {
	name: "Riser",
	oscillators: [
		{ type: "sawtooth", detune: -20, gain: 0.3, octaveOffset: 0 },
		{ type: "sawtooth", detune: 20, gain: 0.3, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 8000,
		resonance: 5,
	},
	ampEnvelope: { attack: 3.0, decay: 0.5, sustain: 0.8, release: 0.5 },
	filterEnvelope: { attack: 3.0, decay: 0.5, sustain: 0.8, release: 0.3 },
	lfo: { type: "sawtooth", rate: 0.2, depth: 0.4, target: "filter" },
};

const sweep: SynthPatch = {
	name: "Sweep",
	oscillators: [
		{ type: "sawtooth", detune: 0, gain: 0.4, octaveOffset: 0 },
	],
	filter: {
		type: "lowpass",
		frequency: 10000,
		resonance: 8,
	},
	ampEnvelope: { attack: 0.5, decay: 2.0, sustain: 0.3, release: 1.0 },
	filterEnvelope: { attack: 0.01, decay: 3.0, sustain: 0.05, release: 0.5 },
	lfo: { type: "sine", rate: 0.1, depth: 0.5, target: "filter" },
};

// ── Export ──────────────────────────────────────────────────

export const SYNTH_PRESETS: SynthPatch[] = [
	subBass,
	acidBass,
	reeseBass,
	pluckBass,
	sawLead,
	squareLead,
	detunedLead,
	syncLead,
	warmPad,
	stringPad,
	ambientPad,
	choirPad,
	shortPluck,
	bellPluck,
	guitarPluck,
	electricPiano,
	organ,
	clav,
	riser,
	sweep,
];

export const PRESET_CATEGORIES: Record<string, string[]> = {
	Bass: ["Sub Bass", "Acid Bass", "Reese Bass", "Pluck Bass"],
	Lead: ["Saw Lead", "Square Lead", "Detuned Lead", "Sync Lead"],
	Pad: ["Warm Pad", "String Pad", "Ambient Pad", "Choir Pad"],
	Pluck: ["Short Pluck", "Bell Pluck", "Guitar Pluck"],
	Keys: ["Electric Piano", "Organ", "Clav"],
	FX: ["Riser", "Sweep"],
};

export function getPresetByName(name: string): SynthPatch | undefined {
	return SYNTH_PRESETS.find((p) => p.name === name);
}
