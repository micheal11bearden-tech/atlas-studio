#!/usr/bin/env npx tsx
// Generates built-in sample library WAV files for Atlas Studio.
// Run: npx tsx scripts/generateSamples.ts

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

import {
	SAMPLE_RATE,
	renderOsc,
	renderFreqSweep,
	renderNoise,
	applyFilter,
	applyFilterSweep,
	applyGainEnvelope,
	mixBuffers,
	mixAtOffset,
	normalize,
	expDecay,
	linAttackDecay,
	adsr,
	expRamp,
	noteToFreq,
	type WaveType,
	type FilterType,
} from "./synthMath";
import { writeWav } from "./wavEncoder";

const OUT_DIR = path.resolve(__dirname, "../assets/samples");
let totalFiles = 0;

function write(subdir: string, name: string, samples: Float32Array): void {
	const filePath = path.join(OUT_DIR, subdir, `${name}.wav`);
	writeWav(filePath, normalize(samples), SAMPLE_RATE);
	totalFiles++;
}

// ══════════════════════════════════════════════════════════
// DRUM SYNTHESIS — mirrors drumSynth.ts factory functions
// ══════════════════════════════════════════════════════════

function synthOscHit(
	wave: WaveType,
	startFreq: number,
	endFreq: number,
	freqRamp: number,
	decay: number,
	gain: number,
	vel: number,
): Float32Array {
	const dur = decay + 0.01;
	const raw = renderFreqSweep(wave, startFreq, Math.max(endFreq, 1), freqRamp, dur);
	return applyGainEnvelope(raw, (t) => expDecay(t, decay, gain * vel));
}

function synthNoiseHit(
	filterType: FilterType,
	freq: number,
	q: number,
	decay: number,
	gain: number,
	vel: number,
): Float32Array {
	const dur = decay + 0.01;
	const raw = renderNoise(dur);
	const filtered = applyFilter(raw, filterType, freq, q);
	return applyGainEnvelope(filtered, (t) => expDecay(t, decay, gain * vel));
}

function synthClaps(
	count: number,
	spacing: number,
	filterFreq: number,
	q: number,
	decay: number,
	gain: number,
	vel: number,
): Float32Array {
	const totalDur = (count - 1) * spacing + decay + 0.01;
	let out = new Float32Array(Math.ceil(totalDur * SAMPLE_RATE));
	for (let i = 0; i < count; i++) {
		const offset = Math.floor(i * spacing * SAMPLE_RATE);
		const raw = renderNoise(decay + 0.01);
		const filtered = applyFilter(raw, "bandpass", filterFreq, q);
		const env = applyGainEnvelope(filtered, (t) => expDecay(t, decay, gain * vel));
		out = mixAtOffset(out, env, offset);
	}
	return out;
}

function synthNoiseSweep(
	startFreq: number,
	endFreq: number,
	q: number,
	decay: number,
	gain: number,
	vel: number,
): Float32Array {
	const dur = decay + 0.01;
	const raw = renderNoise(dur);
	const filtered = applyFilterSweep(raw, "bandpass", startFreq, Math.max(endFreq, 1), q);
	return applyGainEnvelope(filtered, (t) => expDecay(t, decay, gain * vel));
}

function synthNoiseBurst(
	count: number,
	spacing: number,
	freq: number,
	decay: number,
	gain: number,
	gainStep: number,
	vel: number,
): Float32Array {
	const totalDur = (count - 1) * spacing + decay + 0.01;
	let out = new Float32Array(Math.ceil(totalDur * SAMPLE_RATE));
	for (let i = 0; i < count; i++) {
		const offset = Math.floor(i * spacing * SAMPLE_RATE);
		const raw = renderNoise(decay + 0.01);
		const filtered = applyFilter(raw, "bandpass", freq, 1);
		const g = (gain + i * gainStep) * vel;
		const env = applyGainEnvelope(filtered, (t) => expDecay(t, decay, g));
		out = mixAtOffset(out, env, offset);
	}
	return out;
}

function synthPitchedOsc(wave: WaveType, decay: number, gain: number, vel: number, note: number = 60): Float32Array {
	const freq = noteToFreq(note);
	const dur = decay + 0.01;
	const raw = renderOsc(wave, freq, dur);
	return applyGainEnvelope(raw, (t) => expDecay(t, decay, gain * vel));
}

function synthPitchedFiltered(
	wave: WaveType,
	filterType: FilterType,
	filterRatio: number,
	filterQ: number,
	decay: number,
	gain: number,
	vel: number,
	note: number = 60,
): Float32Array {
	const freq = noteToFreq(note);
	const dur = decay + 0.01;
	const raw = renderOsc(wave, freq, dur);
	const filterFreq = Math.max(freq * filterRatio, 20);
	const filterEnd = Math.max(freq * filterRatio * 0.3, 20);
	const filtered = applyFilterSweep(raw, filterType, filterFreq, filterEnd, filterQ);
	return applyGainEnvelope(filtered, (t) => expDecay(t, decay, gain * vel));
}

function synthPitchedPad(
	wave: WaveType,
	detuneCents: number,
	attack: number,
	decay: number,
	gain: number,
	vel: number,
	note: number = 60,
): Float32Array {
	const freq = noteToFreq(note);
	const dur = decay + 0.01;
	const detuneOffsets = [-detuneCents, 0, detuneCents];
	const oscs = detuneOffsets.map((cents) => {
		const detunedFreq = freq * Math.pow(2, cents / 1200);
		return renderOsc(wave, detunedFreq, dur);
	});
	const mixed = mixBuffers(...oscs);
	return applyGainEnvelope(mixed, (t) => linAttackDecay(t, attack, decay, gain * vel));
}

// ── Kit definitions (mirroring drumSynth.ts) ──────────────

interface DrumDef {
	name: string;
	render: (vel: number) => Float32Array;
}

interface KitDef {
	name: string;
	drums: DrumDef[];
}

function makeKitDef(kitName: string, drums: DrumDef[]): KitDef {
	return { name: kitName, drums };
}

const KITS: KitDef[] = [
	makeKitDef("808", [
		{ name: "Kick", render: (v) => synthOscHit("sine", 150, 40, 0.08, 0.4, 0.9, v) },
		{ name: "Snare", render: (v) => mixBuffers(synthNoiseHit("bandpass", 3000, 1, 0.2, 0.6, v), synthOscHit("sine", 200, 200, 0.01, 0.1, 0.5, v)) },
		{ name: "HiHat", render: (v) => synthNoiseHit("highpass", 8000, 1, 0.06, 0.3, v) },
		{ name: "Clap", render: (v) => synthClaps(3, 0.01, 2000, 0.5, 0.15, 0.4, v) },
		{ name: "Tom", render: (v) => synthOscHit("sine", 200, 80, 0.12, 0.3, 0.7, v) },
		{ name: "Crash", render: (v) => synthNoiseHit("bandpass", 5000, 0.3, 1.5, 0.4, v) },
		{ name: "Ride", render: (v) => synthNoiseHit("highpass", 6000, 1, 0.6, 0.25, v) },
		{ name: "Perc", render: (v) => synthNoiseHit("bandpass", 3500, 2, 0.04, 0.5, v) },
	]),
	makeKitDef("Trap", [
		{ name: "Kick", render: (v) => synthOscHit("sine", 80, 28, 0.12, 0.8, 1.0, v) },
		{ name: "Snare", render: (v) => mixBuffers(synthNoiseHit("bandpass", 4000, 1.5, 0.15, 0.7, v), synthOscHit("sine", 250, 250, 0.01, 0.06, 0.4, v)) },
		{ name: "HiHat", render: (v) => synthNoiseHit("highpass", 10000, 0.5, 0.04, 0.35, v) },
		{ name: "Clap", render: (v) => synthClaps(4, 0.008, 2500, 0.8, 0.12, 0.45, v) },
		{ name: "Tom", render: (v) => synthOscHit("sine", 120, 45, 0.1, 0.4, 0.8, v) },
		{ name: "Crash", render: (v) => synthNoiseHit("bandpass", 6000, 0.5, 1.8, 0.35, v) },
		{ name: "Ride", render: (v) => synthNoiseHit("highpass", 7000, 1, 0.5, 0.2, v) },
		{ name: "Perc", render: (v) => synthNoiseHit("bandpass", 4500, 3, 0.03, 0.55, v) },
	]),
	makeKitDef("LoFi", [
		{ name: "Kick", render: (v) => synthOscHit("sine", 120, 45, 0.06, 0.35, 0.7, v) },
		{ name: "Snare", render: (v) => mixBuffers(synthNoiseHit("bandpass", 2000, 0.8, 0.25, 0.4, v), synthOscHit("sine", 180, 180, 0.01, 0.12, 0.35, v)) },
		{ name: "HiHat", render: (v) => synthNoiseHit("highpass", 6000, 0.5, 0.08, 0.2, v) },
		{ name: "Clap", render: (v) => synthClaps(2, 0.015, 1500, 0.3, 0.18, 0.3, v) },
		{ name: "Tom", render: (v) => synthOscHit("sine", 180, 70, 0.1, 0.25, 0.55, v) },
		{ name: "Crash", render: (v) => synthNoiseHit("bandpass", 3000, 0.5, 1.2, 0.25, v) },
		{ name: "Ride", render: (v) => synthNoiseHit("highpass", 5000, 0.5, 0.5, 0.18, v) },
		{ name: "Perc", render: (v) => synthNoiseHit("bandpass", 2500, 1.5, 0.05, 0.35, v) },
	]),
	makeKitDef("Acoustic", [
		{ name: "Kick", render: (v) => synthOscHit("sine", 200, 55, 0.04, 0.25, 0.85, v) },
		{ name: "Snare", render: (v) => mixBuffers(synthNoiseHit("bandpass", 3500, 1.2, 0.18, 0.55, v), synthOscHit("sine", 220, 220, 0.01, 0.08, 0.45, v)) },
		{ name: "HiHat", render: (v) => synthNoiseHit("highpass", 9000, 0.8, 0.05, 0.28, v) },
		{ name: "Clap", render: (v) => synthClaps(1, 0, 2200, 0.6, 0.14, 0.5, v) },
		{ name: "Tom", render: (v) => synthOscHit("sine", 250, 100, 0.08, 0.2, 0.7, v) },
		{ name: "Crash", render: (v) => synthNoiseHit("bandpass", 4000, 0.4, 2.0, 0.35, v) },
		{ name: "Ride", render: (v) => synthNoiseHit("highpass", 7000, 0.6, 0.8, 0.22, v) },
		{ name: "Perc", render: (v) => synthNoiseHit("bandpass", 5000, 2, 0.03, 0.45, v) },
	]),
	makeKitDef("Electronic", [
		{ name: "Kick", render: (v) => synthOscHit("sine", 180, 35, 0.06, 0.3, 0.95, v) },
		{ name: "Snare", render: (v) => mixBuffers(synthNoiseHit("bandpass", 5000, 2, 0.12, 0.5, v), synthOscHit("square", 180, 180, 0.01, 0.05, 0.3, v)) },
		{ name: "HiHat", render: (v) => synthNoiseHit("highpass", 11000, 1, 0.035, 0.32, v) },
		{ name: "Clap", render: (v) => synthClaps(5, 0.006, 3000, 1, 0.1, 0.35, v) },
		{ name: "Tom", render: (v) => synthOscHit("square", 150, 60, 0.08, 0.2, 0.6, v) },
		{ name: "Crash", render: (v) => synthNoiseHit("bandpass", 7000, 0.6, 1.6, 0.3, v) },
		{ name: "Ride", render: (v) => synthNoiseHit("highpass", 8000, 1.5, 0.4, 0.2, v) },
		{ name: "Perc", render: (v) => synthNoiseHit("bandpass", 6000, 4, 0.025, 0.5, v) },
	]),
];

function generateDrumSamples(): void {
	console.log("── Generating drum samples ──");
	const velocities = [
		{ label: "soft", vel: 0.4 },
		{ label: "med", vel: 0.7 },
		{ label: "hard", vel: 1.0 },
	];

	for (const kit of KITS) {
		for (const drum of kit.drums) {
			for (const { label, vel } of velocities) {
				const filename = `${kit.name}-${drum.name}-${label}`;
				write("drums", filename, drum.render(vel));
			}
		}
	}
	console.log(`  ${KITS.length} kits × ${KITS[0].drums.length} sounds × ${velocities.length} velocities = ${KITS.length * KITS[0].drums.length * velocities.length} drum samples`);
}

// ══════════════════════════════════════════════════════════
// MELODIC ONE-SHOTS — mirrors synthPresets.ts
// ══════════════════════════════════════════════════════════

interface PresetDef {
	name: string;
	oscillators: { type: WaveType; detune: number; gain: number; octaveOffset: number }[];
	filter: { type: FilterType; frequency: number; resonance: number };
	ampEnvelope: { attack: number; decay: number; sustain: number; release: number };
	filterEnvelope: { attack: number; decay: number; sustain: number; release: number };
}

const PRESETS: PresetDef[] = [
	{ name: "Sub-Bass", oscillators: [{ type: "sine", detune: 0, gain: 0.8, octaveOffset: -1 }], filter: { type: "lowpass", frequency: 300, resonance: 1 }, ampEnvelope: { attack: 0.005, decay: 0.1, sustain: 0.9, release: 0.1 }, filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.8, release: 0.1 } },
	{ name: "Acid-Bass", oscillators: [{ type: "sawtooth", detune: 0, gain: 0.7, octaveOffset: -1 }], filter: { type: "lowpass", frequency: 800, resonance: 15 }, ampEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.6, release: 0.08 }, filterEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.1 } },
	{ name: "Reese-Bass", oscillators: [{ type: "sawtooth", detune: -12, gain: 0.5, octaveOffset: -1 }, { type: "sawtooth", detune: 12, gain: 0.5, octaveOffset: -1 }], filter: { type: "lowpass", frequency: 600, resonance: 2 }, ampEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.15 }, filterEnvelope: { attack: 0.01, decay: 0.8, sustain: 0.3, release: 0.2 } },
	{ name: "Pluck-Bass", oscillators: [{ type: "square", detune: 0, gain: 0.6, octaveOffset: -1 }], filter: { type: "lowpass", frequency: 1200, resonance: 3 }, ampEnvelope: { attack: 0.005, decay: 0.25, sustain: 0.2, release: 0.1 }, filterEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.1, release: 0.05 } },
	{ name: "Saw-Lead", oscillators: [{ type: "sawtooth", detune: 0, gain: 0.5, octaveOffset: 0 }], filter: { type: "lowpass", frequency: 4000, resonance: 2 }, ampEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.7, release: 0.2 }, filterEnvelope: { attack: 0.01, decay: 0.5, sustain: 0.4, release: 0.3 } },
	{ name: "Square-Lead", oscillators: [{ type: "square", detune: 0, gain: 0.4, octaveOffset: 0 }], filter: { type: "lowpass", frequency: 3000, resonance: 1.5 }, ampEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.15 }, filterEnvelope: { attack: 0.01, decay: 0.4, sustain: 0.5, release: 0.2 } },
	{ name: "Detuned-Lead", oscillators: [{ type: "sawtooth", detune: -15, gain: 0.4, octaveOffset: 0 }, { type: "sawtooth", detune: 15, gain: 0.4, octaveOffset: 0 }], filter: { type: "lowpass", frequency: 5000, resonance: 1 }, ampEnvelope: { attack: 0.01, decay: 0.3, sustain: 0.7, release: 0.25 }, filterEnvelope: { attack: 0.02, decay: 0.5, sustain: 0.3, release: 0.3 } },
	{ name: "Short-Pluck", oscillators: [{ type: "sawtooth", detune: 0, gain: 0.6, octaveOffset: 0 }], filter: { type: "lowpass", frequency: 5000, resonance: 2 }, ampEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.05, release: 0.1 }, filterEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.05, release: 0.05 } },
	{ name: "Bell-Pluck", oscillators: [{ type: "sine", detune: 0, gain: 0.4, octaveOffset: 0 }, { type: "sine", detune: 0, gain: 0.2, octaveOffset: 2 }], filter: { type: "lowpass", frequency: 8000, resonance: 1 }, ampEnvelope: { attack: 0.005, decay: 0.8, sustain: 0.1, release: 0.5 }, filterEnvelope: { attack: 0.005, decay: 0.6, sustain: 0.1, release: 0.3 } },
	{ name: "Guitar-Pluck", oscillators: [{ type: "sawtooth", detune: 0, gain: 0.4, octaveOffset: 0 }, { type: "square", detune: 0, gain: 0.2, octaveOffset: 0 }], filter: { type: "lowpass", frequency: 3500, resonance: 1.5 }, ampEnvelope: { attack: 0.005, decay: 0.4, sustain: 0.15, release: 0.2 }, filterEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.15 } },
	{ name: "Electric-Piano", oscillators: [{ type: "sine", detune: 0, gain: 0.5, octaveOffset: 0 }, { type: "sine", detune: 0, gain: 0.15, octaveOffset: 2 }], filter: { type: "lowpass", frequency: 4500, resonance: 0.5 }, ampEnvelope: { attack: 0.005, decay: 1.0, sustain: 0.3, release: 0.5 }, filterEnvelope: { attack: 0.005, decay: 0.8, sustain: 0.3, release: 0.4 } },
	{ name: "Organ", oscillators: [{ type: "sine", detune: 0, gain: 0.35, octaveOffset: 0 }, { type: "sine", detune: 0, gain: 0.25, octaveOffset: 1 }, { type: "sine", detune: 0, gain: 0.15, octaveOffset: -1 }], filter: { type: "lowpass", frequency: 5000, resonance: 0.3 }, ampEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.08 }, filterEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.08 } },
	{ name: "Clav", oscillators: [{ type: "square", detune: 0, gain: 0.5, octaveOffset: 0 }], filter: { type: "bandpass", frequency: 2500, resonance: 4 }, ampEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.08 }, filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.1, release: 0.05 } },
	{ name: "Warm-Pad", oscillators: [{ type: "sawtooth", detune: -8, gain: 0.3, octaveOffset: 0 }, { type: "sawtooth", detune: 8, gain: 0.3, octaveOffset: 0 }, { type: "triangle", detune: 0, gain: 0.2, octaveOffset: -1 }], filter: { type: "lowpass", frequency: 2500, resonance: 0.5 }, ampEnvelope: { attack: 0.8, decay: 1.0, sustain: 0.7, release: 1.5 }, filterEnvelope: { attack: 0.5, decay: 1.5, sustain: 0.6, release: 1.0 } },
	{ name: "String-Pad", oscillators: [{ type: "sawtooth", detune: -6, gain: 0.35, octaveOffset: 0 }, { type: "sawtooth", detune: 6, gain: 0.35, octaveOffset: 0 }], filter: { type: "lowpass", frequency: 3000, resonance: 0.7 }, ampEnvelope: { attack: 1.0, decay: 0.5, sustain: 0.8, release: 2.0 }, filterEnvelope: { attack: 0.8, decay: 1.0, sustain: 0.5, release: 1.5 } },
];

function renderPreset(preset: PresetDef, note: number, duration: number): Float32Array {
	const noteFreq = noteToFreq(note);
	const totalDur = duration + preset.ampEnvelope.release + 0.05;
	const ae = preset.ampEnvelope;

	const oscBuffers = preset.oscillators.map((osc) => {
		const freq = noteFreq * Math.pow(2, osc.octaveOffset) * Math.pow(2, osc.detune / 1200);
		const raw = renderOsc(osc.type, freq, totalDur);
		return applyGainEnvelope(raw, () => osc.gain);
	});

	let mixed = mixBuffers(...oscBuffers);

	const fe = preset.filterEnvelope;
	const baseFreq = preset.filter.frequency;
	mixed = applyFilterSweep(
		mixed,
		preset.filter.type,
		baseFreq,
		baseFreq * Math.max(fe.sustain, 0.05),
		preset.filter.resonance,
	);

	return applyGainEnvelope(mixed, (t) => adsr(t, duration, ae.attack, ae.decay, ae.sustain, ae.release));
}

function generateMelodicSamples(): void {
	console.log("── Generating melodic one-shots ──");

	const noteMap: Record<string, number[]> = {
		"Sub-Bass": [36],
		"Acid-Bass": [36, 48],
		"Reese-Bass": [36],
		"Pluck-Bass": [36, 48],
		"Saw-Lead": [60, 72],
		"Square-Lead": [60],
		"Detuned-Lead": [60, 72],
		"Short-Pluck": [60, 72],
		"Bell-Pluck": [60, 72],
		"Guitar-Pluck": [60],
		"Electric-Piano": [60, 72],
		"Organ": [60],
		"Clav": [60],
		"Warm-Pad": [60],
		"String-Pad": [60],
	};

	const noteNames: Record<number, string> = {
		36: "C2", 48: "C3", 60: "C4", 72: "C5",
	};

	let count = 0;
	for (const preset of PRESETS) {
		const notes = noteMap[preset.name] ?? [60];
		const isPad = preset.name.includes("Pad");
		const duration = isPad ? 3.0 : 1.0;

		for (const note of notes) {
			const filename = `${preset.name}-${noteNames[note] ?? `N${note}`}`;
			write("melodic", filename, renderPreset(preset, note, duration));
			count++;
		}
	}
	console.log(`  ${count} melodic one-shots`);
}

// ══════════════════════════════════════════════════════════
// SFX SAMPLES — synthesized effects
// ══════════════════════════════════════════════════════════

function generateSfxSamples(): void {
	console.log("── Generating SFX samples ──");
	let count = 0;

	// Risers (frequency sweep up)
	const risers: [string, WaveType, number, number, number][] = [
		["Riser-Saw-2s", "sawtooth", 200, 4000, 2.0],
		["Riser-Saw-4s", "sawtooth", 100, 8000, 4.0],
		["Riser-Square-2s", "square", 200, 3000, 2.0],
		["Riser-Sine-Slow", "sine", 80, 2000, 3.0],
		["Riser-Noise-2s", "sawtooth", 300, 6000, 2.0],
	];

	for (const [name, wave, startF, endF, dur] of risers) {
		const raw = renderFreqSweep(wave, startF, endF, dur, dur + 0.05);
		const env = applyGainEnvelope(raw, (t) => {
			const attack = t / dur;
			return Math.min(attack, 1) * (t < dur ? 1 : Math.max(0, 1 - (t - dur) / 0.05));
		});
		write("sfx", name, env);
		count++;
	}

	// Downers (frequency sweep down)
	const downers: [string, WaveType, number, number, number][] = [
		["Downer-Saw-2s", "sawtooth", 4000, 100, 2.0],
		["Downer-Square-2s", "square", 3000, 80, 2.0],
		["Downer-Sine-3s", "sine", 2000, 50, 3.0],
	];

	for (const [name, wave, startF, endF, dur] of downers) {
		const raw = renderFreqSweep(wave, startF, endF, dur, dur + 0.05);
		const env = applyGainEnvelope(raw, (t) => expDecay(t, dur, 0.8));
		write("sfx", name, env);
		count++;
	}

	// Impacts (short burst + noise tail)
	const impacts: [string, number, number, number][] = [
		["Impact-Low", 60, 30, 0.8],
		["Impact-Mid", 200, 60, 0.6],
		["Impact-High", 500, 100, 0.5],
		["Impact-Sub", 40, 20, 1.2],
		["Impact-Slam", 120, 35, 0.7],
	];

	for (const [name, startF, endF, decay] of impacts) {
		const osc = synthOscHit("sine", startF, endF, 0.02, decay, 0.9, 1.0);
		const noise = synthNoiseHit("lowpass", 500, 0.5, decay * 0.6, 0.3, 1.0);
		write("sfx", name, mixBuffers(osc, noise));
		count++;
	}

	// Whooshes (filtered noise sweeps)
	const whooshes: [string, number, number, number][] = [
		["Whoosh-Fast", 200, 8000, 0.4],
		["Whoosh-Slow", 200, 6000, 1.2],
		["Whoosh-Reverse", 8000, 200, 0.6],
		["Whoosh-Wide", 100, 12000, 0.8],
	];

	for (const [name, startF, endF, dur] of whooshes) {
		write("sfx", name, synthNoiseSweep(startF, endF, 3, dur, 0.7, 1.0));
		count++;
	}

	// UI sounds
	write("sfx", "UI-Click", synthOscHit("sine", 1200, 800, 0.005, 0.04, 0.5, 1.0));
	write("sfx", "UI-Blip", synthOscHit("sine", 880, 1200, 0.01, 0.06, 0.4, 1.0));
	write("sfx", "UI-Error", (() => {
		const a = synthOscHit("square", 400, 300, 0.02, 0.1, 0.3, 1.0);
		const b = synthOscHit("square", 300, 200, 0.02, 0.1, 0.3, 1.0);
		return mixAtOffset(a, b, Math.floor(0.12 * SAMPLE_RATE));
	})());
	write("sfx", "UI-Success", (() => {
		const a = synthOscHit("sine", 523, 523, 0.01, 0.1, 0.4, 1.0);
		const b = synthOscHit("sine", 659, 659, 0.01, 0.1, 0.4, 1.0);
		const c = synthOscHit("sine", 784, 784, 0.01, 0.15, 0.4, 1.0);
		return mixAtOffset(mixAtOffset(a, b, Math.floor(0.08 * SAMPLE_RATE)), c, Math.floor(0.16 * SAMPLE_RATE));
	})());
	write("sfx", "UI-Notification", synthOscHit("sine", 1046, 1046, 0.01, 0.12, 0.35, 1.0));
	count += 5;

	// Transition sounds
	write("sfx", "Trans-Sweep-Up", (() => {
		const raw = renderNoise(1.0);
		return applyFilterSweep(applyGainEnvelope(raw, (t) => linAttackDecay(t, 0.8, 1.0, 0.6)), "bandpass", 200, 10000, 5);
	})());
	write("sfx", "Trans-Sweep-Down", (() => {
		const raw = renderNoise(1.0);
		return applyFilterSweep(applyGainEnvelope(raw, (t) => expDecay(t, 1.0, 0.6)), "bandpass", 10000, 200, 5);
	})());
	write("sfx", "Trans-Static-Burst", (() => {
		const raw = renderNoise(0.3);
		return applyFilter(applyGainEnvelope(raw, (t) => expDecay(t, 0.3, 0.7)), "bandpass", 3000, 2);
	})());
	write("sfx", "Trans-Tape-Stop", (() => {
		const raw = renderFreqSweep("sawtooth", 440, 20, 0.8, 0.8);
		return applyGainEnvelope(raw, (t) => expDecay(t, 0.8, 0.5));
	})());
	count += 4;

	// Ambient textures
	write("sfx", "Ambient-Hum-Low", (() => {
		const raw = renderOsc("sine", 60, 2.0);
		const harmonic = renderOsc("sine", 120, 2.0);
		return applyGainEnvelope(
			applyFilter(mixBuffers(applyGainEnvelope(raw, () => 0.5), applyGainEnvelope(harmonic, () => 0.2)), "lowpass", 200, 1),
			(t) => linAttackDecay(t, 0.3, 2.0, 0.6),
		);
	})());
	write("sfx", "Ambient-Wind", (() => {
		const raw = renderNoise(3.0);
		return applyFilter(applyGainEnvelope(raw, (t) => linAttackDecay(t, 0.5, 3.0, 0.3)), "bandpass", 800, 0.5);
	})());
	write("sfx", "Ambient-Drone", (() => {
		const a = renderOsc("sawtooth", 55, 3.0);
		const b = renderOsc("sawtooth", 55.5, 3.0);
		return applyFilter(
			applyGainEnvelope(mixBuffers(applyGainEnvelope(a, () => 0.3), applyGainEnvelope(b, () => 0.3)), (t) => linAttackDecay(t, 1.0, 3.0, 0.5)),
			"lowpass", 400, 2,
		);
	})());
	count += 3;

	// Foley-style
	write("sfx", "Foley-Snap", synthNoiseBurst(1, 0, 5000, 0.02, 0.8, 0, 1.0));
	write("sfx", "Foley-Crackle", synthNoiseBurst(12, 0.015, 4000, 0.01, 0.15, 0.02, 1.0));
	write("sfx", "Foley-Pop", synthOscHit("sine", 400, 80, 0.005, 0.03, 0.7, 1.0));
	write("sfx", "Foley-Thud", (() => {
		const osc = synthOscHit("sine", 80, 30, 0.01, 0.15, 0.8, 1.0);
		const noise = synthNoiseHit("lowpass", 200, 1, 0.08, 0.3, 1.0);
		return mixBuffers(osc, noise);
	})());
	write("sfx", "Foley-Scratch", (() => {
		const raw = renderNoise(0.15);
		return applyFilter(applyGainEnvelope(raw, (t) => expDecay(t, 0.15, 0.5)), "highpass", 3000, 2);
	})());
	count += 5;

	// Cinematic
	write("sfx", "Cinema-Boom", (() => {
		const sub = synthOscHit("sine", 40, 20, 0.05, 2.0, 0.9, 1.0);
		const crack = synthNoiseHit("bandpass", 800, 0.5, 0.5, 0.4, 1.0);
		return mixBuffers(sub, crack);
	})());
	write("sfx", "Cinema-Tension", (() => {
		const a = renderOsc("sawtooth", 110, 3.0);
		const b = renderOsc("sawtooth", 116.5, 3.0);
		return applyFilter(
			applyGainEnvelope(mixBuffers(applyGainEnvelope(a, () => 0.25), applyGainEnvelope(b, () => 0.25)), (t) => linAttackDecay(t, 2.0, 3.0, 0.5)),
			"lowpass", 600, 3,
		);
	})());
	write("sfx", "Cinema-Hit", (() => {
		const slam = synthOscHit("sine", 100, 25, 0.01, 0.6, 0.9, 1.0);
		const burst = synthNoiseHit("lowpass", 1000, 1, 0.3, 0.5, 1.0);
		return mixBuffers(slam, burst);
	})());
	count += 3;

	// Glitch
	write("sfx", "Glitch-Zap", synthOscHit("square", 2000, 100, 0.01, 0.05, 0.5, 1.0));
	write("sfx", "Glitch-Stutter", (() => {
		const base = synthOscHit("square", 440, 440, 0.01, 0.02, 0.4, 1.0);
		let out = new Float32Array(Math.ceil(0.3 * SAMPLE_RATE));
		for (let i = 0; i < 8; i++) {
			out = mixAtOffset(out, base, Math.floor(i * 0.035 * SAMPLE_RATE));
		}
		return out;
	})());
	write("sfx", "Glitch-Bit-Crush", (() => {
		const raw = renderOsc("sawtooth", 220, 0.5);
		const crushed = new Float32Array(raw.length);
		const bits = 4;
		const steps = Math.pow(2, bits);
		for (let i = 0; i < raw.length; i++) {
			crushed[i] = Math.round(raw[i] * steps) / steps;
		}
		return applyGainEnvelope(crushed, (t) => expDecay(t, 0.5, 0.5));
	})());
	write("sfx", "Glitch-Digital-Noise", (() => {
		const len = Math.ceil(0.4 * SAMPLE_RATE);
		const out = new Float32Array(len);
		for (let i = 0; i < len; i++) {
			out[i] = (Math.random() > 0.5 ? 1 : -1) * 0.3;
			if (i % 100 < 50) out[i] *= 0.1;
		}
		return applyGainEnvelope(out, (t) => expDecay(t, 0.4, 0.6));
	})());
	count += 4;

	console.log(`  ${count} SFX samples`);
}

// ══════════════════════════════════════════════════════════
// MANIFEST — JSON index of all generated samples
// ══════════════════════════════════════════════════════════

interface ManifestEntry {
	file: string;
	name: string;
	category: string;
	packName: string;
	tags: string[];
}

function generateManifest(): void {
	console.log("── Generating manifest ──");
	const manifest: ManifestEntry[] = [];

	const drumCategories: Record<string, string> = {
		Kick: "kick", Snare: "snare", HiHat: "hihat", Clap: "clap",
		Tom: "perc", Crash: "perc", Ride: "perc", Perc: "perc",
	};

	for (const kit of KITS) {
		for (const drum of kit.drums) {
			for (const vel of ["soft", "med", "hard"]) {
				const filename = `${kit.name}-${drum.name}-${vel}.wav`;
				manifest.push({
					file: `drums/${filename}`,
					name: `${kit.name} ${drum.name} (${vel})`,
					category: drumCategories[drum.name] ?? "perc",
					packName: `${kit.name} Kit`,
					tags: [kit.name.toLowerCase(), drum.name.toLowerCase(), vel],
				});
			}
		}
	}

	const melodicCategories: Record<string, string> = {
		"Sub-Bass": "bass", "Acid-Bass": "bass", "Reese-Bass": "bass", "Pluck-Bass": "bass",
		"Saw-Lead": "synth", "Square-Lead": "synth", "Detuned-Lead": "synth",
		"Short-Pluck": "one-shot", "Bell-Pluck": "one-shot", "Guitar-Pluck": "one-shot",
		"Electric-Piano": "one-shot", "Organ": "one-shot", "Clav": "one-shot",
		"Warm-Pad": "pad", "String-Pad": "pad",
	};

	const noteNames: Record<number, string> = { 36: "C2", 48: "C3", 60: "C4", 72: "C5" };
	const noteMap: Record<string, number[]> = {
		"Sub-Bass": [36], "Acid-Bass": [36, 48], "Reese-Bass": [36], "Pluck-Bass": [36, 48],
		"Saw-Lead": [60, 72], "Square-Lead": [60], "Detuned-Lead": [60, 72],
		"Short-Pluck": [60, 72], "Bell-Pluck": [60, 72], "Guitar-Pluck": [60],
		"Electric-Piano": [60, 72], "Organ": [60], "Clav": [60],
		"Warm-Pad": [60], "String-Pad": [60],
	};

	for (const preset of PRESETS) {
		const notes = noteMap[preset.name] ?? [60];
		for (const note of notes) {
			const noteName = noteNames[note] ?? `N${note}`;
			const filename = `${preset.name}-${noteName}.wav`;
			manifest.push({
				file: `melodic/${filename}`,
				name: `${preset.name.replace(/-/g, " ")} ${noteName}`,
				category: melodicCategories[preset.name] ?? "one-shot",
				packName: "Factory Synths",
				tags: [preset.name.toLowerCase().replace(/-/g, " "), noteName.toLowerCase()],
			});
		}
	}

	const sfxCategories: Record<string, string> = {};
	const sfxFiles = [
		"Riser-Saw-2s", "Riser-Saw-4s", "Riser-Square-2s", "Riser-Sine-Slow", "Riser-Noise-2s",
		"Downer-Saw-2s", "Downer-Square-2s", "Downer-Sine-3s",
		"Impact-Low", "Impact-Mid", "Impact-High", "Impact-Sub", "Impact-Slam",
		"Whoosh-Fast", "Whoosh-Slow", "Whoosh-Reverse", "Whoosh-Wide",
		"UI-Click", "UI-Blip", "UI-Error", "UI-Success", "UI-Notification",
		"Trans-Sweep-Up", "Trans-Sweep-Down", "Trans-Static-Burst", "Trans-Tape-Stop",
		"Ambient-Hum-Low", "Ambient-Wind", "Ambient-Drone",
		"Foley-Snap", "Foley-Crackle", "Foley-Pop", "Foley-Thud", "Foley-Scratch",
		"Cinema-Boom", "Cinema-Tension", "Cinema-Hit",
		"Glitch-Zap", "Glitch-Stutter", "Glitch-Bit-Crush", "Glitch-Digital-Noise",
	];

	for (const name of sfxFiles) {
		const tag = name.split("-")[0].toLowerCase();
		manifest.push({
			file: `sfx/${name}.wav`,
			name: name.replace(/-/g, " "),
			category: "fx",
			packName: "Factory SFX",
			tags: [tag, "sfx"],
		});
	}

	const manifestPath = path.join(OUT_DIR, "manifest.json");
	fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, "\t"), "utf-8");
	console.log(`  ${manifest.length} entries in manifest.json`);
}

// ══════════════════════════════════════════════════════════
// MAIN
// ══════════════════════════════════════════════════════════

console.log("Atlas Studio — Sample Generator");
console.log(`Output: ${OUT_DIR}\n`);

generateDrumSamples();
generateMelodicSamples();
generateSfxSamples();
generateManifest();

console.log(`\nDone! ${totalFiles} WAV files generated.`);
