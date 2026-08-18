import { type ScaleName, SCALES, getScaleNotes, getDiatonicChords, type DiatonicChord } from "./scales";
import { NOTE_NAMES } from "./notes";

// ── Voicing ──────────────────────────────────────────────────

export type Inversion = 0 | 1 | 2;

export interface VoicingOptions {
	octave: number;
	inversion: Inversion;
	spread: boolean;
}

export const DEFAULT_VOICING: VoicingOptions = { octave: 4, inversion: 0, spread: false };

/**
 * Convert pitch classes [0-11] into MIDI note numbers with voicing applied.
 * Octave 4 = middle C region (MIDI 60).
 */
export function voiceChord(pitchClasses: number[], opts: VoicingOptions): number[] {
	const { octave, inversion, spread } = opts;
	const base = (octave + 1) * 12;

	let voiced = pitchClasses.map((pc) => base + pc);

	// Ensure ascending order within the octave
	for (let i = 1; i < voiced.length; i++) {
		while (voiced[i] <= voiced[i - 1]) voiced[i] += 12;
	}

	// Apply inversion: move N bottom notes up an octave
	for (let i = 0; i < inversion && i < voiced.length - 1; i++) {
		voiced[i] += 12;
	}
	voiced.sort((a, b) => a - b);

	// Spread voicing: alternate notes get shifted up an octave
	if (spread && voiced.length >= 3) {
		voiced = voiced.map((n, i) => (i % 2 === 1 ? n + 12 : n));
		voiced.sort((a, b) => a - b);
	}

	return voiced.filter((n) => n >= 0 && n <= 127);
}

// ── Chord Progressions ───────────────────────────────────────

export interface Progression {
	name: string;
	numerals: string;
	degrees: number[];
}

export const PROGRESSIONS: Progression[] = [
	{ name: "Pop (I-V-vi-IV)", numerals: "I-V-vi-IV", degrees: [0, 4, 5, 3] },
	{ name: "Classic (I-IV-V-I)", numerals: "I-IV-V-I", degrees: [0, 3, 4, 0] },
	{ name: "Jazz ii-V-I", numerals: "ii-V-I", degrees: [1, 4, 0] },
	{ name: "Sad (vi-IV-I-V)", numerals: "vi-IV-I-V", degrees: [5, 3, 0, 4] },
	{ name: "Andalusian (i-VII-VI-V)", numerals: "i-VII-VI-V", degrees: [0, 6, 5, 4] },
	{ name: "Blues (I-I-IV-I-V-IV-I-V)", numerals: "I-I-IV-I-V-IV-I-V", degrees: [0, 0, 3, 0, 4, 3, 0, 4] },
	{ name: "Canon (I-V-vi-iii-IV-I-IV-V)", numerals: "I-V-vi-iii-IV-I-IV-V", degrees: [0, 4, 5, 2, 3, 0, 3, 4] },
	{ name: "Tension (I-bVII-IV-I)", numerals: "I-bVII-IV-I", degrees: [0, 6, 3, 0] },
];

/**
 * Resolve a progression into concrete DiatonicChord objects.
 */
export function resolveProgression(
	progression: Progression,
	root: number,
	scale: ScaleName,
): DiatonicChord[] {
	const chords = getDiatonicChords(root, scale);
	if (chords.length === 0) return [];
	return progression.degrees.map((deg) => chords[deg % chords.length]);
}

// ── Scale Detection ──────────────────────────────────────────

export interface ScaleMatch {
	root: number;
	rootName: string;
	scale: ScaleName;
	score: number;
	matchedNotes: number;
	totalNotes: number;
}

/**
 * Analyze MIDI notes and return the best-matching scales ranked by score.
 * Uses weighted pitch-class frequency counting.
 */
export function detectScale(midiNotes: number[], maxResults = 5): ScaleMatch[] {
	if (midiNotes.length === 0) return [];

	// Count pitch class occurrences
	const pcCounts = new Array(12).fill(0);
	for (const midi of midiNotes) {
		pcCounts[midi % 12]++;
	}

	const totalNotes = midiNotes.length;
	const uniquePCs = pcCounts.filter((c) => c > 0).length;
	if (uniquePCs === 0) return [];

	const results: ScaleMatch[] = [];
	const scaleNames = Object.keys(SCALES) as ScaleName[];

	for (let root = 0; root < 12; root++) {
		for (const scaleName of scaleNames) {
			if (scaleName === "Chromatic") continue;
			const scaleNotes = getScaleNotes(root, scaleName);
			const scaleSet = new Set(scaleNotes);

			// Count how many of the played notes are in this scale
			let matched = 0;
			for (let pc = 0; pc < 12; pc++) {
				if (scaleSet.has(pc)) matched += pcCounts[pc];
			}

			// Penalty for scale notes that weren't used (overfitting)
			const unusedScaleNotes = scaleNotes.filter((pc) => pcCounts[pc] === 0).length;
			const coverage = 1 - (unusedScaleNotes / scaleNotes.length) * 0.3;

			const score = (matched / totalNotes) * coverage;

			results.push({
				root,
				rootName: NOTE_NAMES[root],
				scale: scaleName,
				score,
				matchedNotes: matched,
				totalNotes,
			});
		}
	}

	results.sort((a, b) => b.score - a.score);
	return results.slice(0, maxResults);
}

// ── Extended chords (7ths) ───────────────────────────────────

export interface ExtendedChord {
	name: string;
	pitches: number[];
	quality: string;
}

/**
 * Build 7th chords for each scale degree.
 */
export function getDiatonic7thChords(root: number, scale: ScaleName): ExtendedChord[] {
	const intervals = SCALES[scale];
	if (!intervals || intervals.length < 7) return [];

	return intervals.slice(0, 7).map((interval, i) => {
		const chordRoot = (root + interval) % 12;
		const third = (root + intervals[(i + 2) % intervals.length]) % 12;
		const fifth = (root + intervals[(i + 4) % intervals.length]) % 12;
		const seventh = (root + intervals[(i + 6) % intervals.length]) % 12;

		const thirdInterval = (third - chordRoot + 12) % 12;
		const fifthInterval = (fifth - chordRoot + 12) % 12;
		const seventhInterval = (seventh - chordRoot + 12) % 12;

		let quality: string;
		if (thirdInterval === 4 && fifthInterval === 7 && seventhInterval === 11) quality = "maj7";
		else if (thirdInterval === 3 && fifthInterval === 7 && seventhInterval === 10) quality = "m7";
		else if (thirdInterval === 4 && fifthInterval === 7 && seventhInterval === 10) quality = "7";
		else if (thirdInterval === 3 && fifthInterval === 6 && seventhInterval === 10) quality = "m7b5";
		else if (thirdInterval === 3 && fifthInterval === 6 && seventhInterval === 9) quality = "dim7";
		else quality = "7";

		const name = `${NOTE_NAMES[chordRoot]}${quality}`;

		return {
			name,
			pitches: [chordRoot, third, fifth, seventh],
			quality,
		};
	});
}
