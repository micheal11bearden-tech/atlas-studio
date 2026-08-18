// ── Scale System ─────────────────────────────────────────────
import { NOTE_NAMES } from "./notes";

export type ScaleName =
	| "Major"
	| "Natural Minor"
	| "Harmonic Minor"
	| "Melodic Minor"
	| "Dorian"
	| "Phrygian"
	| "Lydian"
	| "Mixolydian"
	| "Locrian"
	| "Major Pentatonic"
	| "Minor Pentatonic"
	| "Blues"
	| "Whole Tone"
	| "Diminished"
	| "Chromatic";

/** Interval patterns (semitones from root) for each scale. */
export const SCALES: Record<ScaleName, number[]> = {
	"Major":            [0, 2, 4, 5, 7, 9, 11],
	"Natural Minor":    [0, 2, 3, 5, 7, 8, 10],
	"Harmonic Minor":   [0, 2, 3, 5, 7, 8, 11],
	"Melodic Minor":    [0, 2, 3, 5, 7, 9, 11],
	"Dorian":           [0, 2, 3, 5, 7, 9, 10],
	"Phrygian":         [0, 1, 3, 5, 7, 8, 10],
	"Lydian":           [0, 2, 4, 6, 7, 9, 11],
	"Mixolydian":       [0, 2, 4, 5, 7, 9, 10],
	"Locrian":          [0, 1, 3, 5, 6, 8, 10],
	"Major Pentatonic": [0, 2, 4, 7, 9],
	"Minor Pentatonic": [0, 3, 5, 7, 10],
	"Blues":            [0, 3, 5, 6, 7, 10],
	"Whole Tone":       [0, 2, 4, 6, 8, 10],
	"Diminished":       [0, 1, 3, 4, 6, 7, 9, 10],
	"Chromatic":        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];

/**
 * Return the pitch classes (0–11) for the given root and scale.
 * Root is a pitch class (0 = C, 1 = C#, …, 11 = B).
 */
export function getScaleNotes(root: number, scale: ScaleName): number[] {
	return SCALES[scale].map((interval) => (root + interval) % 12);
}

/**
 * Return true if the given MIDI note belongs to the scale.
 */
export function isInScale(midi: number, root: number, scale: ScaleName): boolean {
	const pc = midi % 12;
	return getScaleNotes(root, scale).includes(pc);
}

/**
 * Snap a MIDI note to the nearest in-scale pitch.
 * Searches ±6 semitones; ties favour the lower candidate.
 */
export function nearestInScale(midi: number, root: number, scale: ScaleName): number {
	const notes = getScaleNotes(root, scale);
	let best = midi;
	let bestDist = Infinity;
	for (let offset = -6; offset <= 6; offset++) {
		const candidate = midi + offset;
		if (candidate < 0 || candidate > 127) continue;
		if (notes.includes(candidate % 12) && Math.abs(offset) < bestDist) {
			bestDist = Math.abs(offset);
			best = candidate;
		}
	}
	return best;
}

/**
 * Return the next MIDI note above `midi` that is in the given scale.
 * If midi is already at 127, returns 127.
 */
export function nextInScale(midi: number, root: number, scale: ScaleName): number {
	const notes = getScaleNotes(root, scale);
	for (let candidate = midi + 1; candidate <= 127; candidate++) {
		if (notes.includes(candidate % 12)) return candidate;
	}
	return midi;
}

/**
 * Return the previous MIDI note below `midi` that is in the given scale.
 * If midi is already at 0, returns 0.
 */
export function prevInScale(midi: number, root: number, scale: ScaleName): number {
	const notes = getScaleNotes(root, scale);
	for (let candidate = midi - 1; candidate >= 0; candidate--) {
		if (notes.includes(candidate % 12)) return candidate;
	}
	return midi;
}

// ── Diatonic chord generation ─────────────────────────────────

export interface DiatonicChord {
	numeral: string;
	name: string;
	pitches: number[];
}

const MAJOR_NUMERALS = ["I", "ii", "iii", "IV", "V", "vi", "vii°"];
const MINOR_NUMERALS = ["i", "ii°", "III", "iv", "v", "VI", "VII"];

function chordQuality(intervals: number[]): "major" | "minor" | "diminished" | "augmented" {
	const has3 = intervals.includes(3);
	const has4 = intervals.includes(4);
	const has6 = intervals.includes(6);
	const has7 = intervals.includes(7);
	const has8 = intervals.includes(8);
	if (has3 && has6) return "diminished";
	if (has4 && has8) return "augmented";
	if (has3 && has7) return "minor";
	return "major";
}

function pitchClassName(pc: number): string {
	return NOTE_NAMES[pc % 12];
}

/**
 * Build the 7 diatonic triads for the given root and scale.
 * Returns an empty array for scales with fewer than 7 notes.
 */
export function getDiatonicChords(root: number, scale: ScaleName): DiatonicChord[] {
	const scaleIntervals = SCALES[scale];
	if (!scaleIntervals || scaleIntervals.length < 7) return [];

	const isMinor =
		scale.includes("Minor") ||
		scale === "Dorian" ||
		scale === "Phrygian" ||
		scale === "Locrian";
	const numerals = isMinor ? MINOR_NUMERALS : MAJOR_NUMERALS;

	return scaleIntervals.slice(0, 7).map((interval, i) => {
		const chordRoot = (root + interval) % 12;
		const third = (root + scaleIntervals[(i + 2) % scaleIntervals.length]) % 12;
		const fifth = (root + scaleIntervals[(i + 4) % scaleIntervals.length]) % 12;

		const thirdInterval = (third - chordRoot + 12) % 12;
		const fifthInterval = (fifth - chordRoot + 12) % 12;
		const quality = chordQuality([thirdInterval, fifthInterval]);

		let name = pitchClassName(chordRoot);
		if (quality === "minor") name += "m";
		else if (quality === "diminished") name += "dim";
		else if (quality === "augmented") name += "aug";

		return {
			numeral: numerals[i] ?? `${i + 1}`,
			name,
			pitches: [chordRoot, third, fifth],
		};
	});
}
