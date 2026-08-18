// ── Note Utility Module ────────────────────────────────────

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

/**
 * Convert a MIDI note number to frequency in Hz.
 * A4 (MIDI 69) = 440 Hz
 */
export function noteToFreq(note: number): number {
	return 440 * Math.pow(2, (note - 69) / 12);
}

/**
 * Convert a frequency in Hz to the nearest MIDI note number.
 */
export function freqToNote(freq: number): number {
	return Math.round(12 * Math.log2(freq / 440) + 69);
}

/**
 * Return the human-readable name for a MIDI note, e.g. "C4", "A#3".
 */
export function noteName(note: number): string {
	const name = NOTE_NAMES[note % 12];
	const octave = Math.floor(note / 12) - 1;
	return `${name}${octave}`;
}

/**
 * Default MIDI notes for each of the 16 tracks.
 * Tracks 0-7 are percussion (middle C area, not melodically used).
 * Tracks 8-15 are melodic and default to notes in the C3 range.
 */
export const DEFAULT_TRACK_NOTES: number[] = [
	// Tracks 0-7: percussion (unused for pitch but need a value)
	60, 60, 60, 60, 60, 60, 60, 60,
	// Track 8: Bass — C2 (36)
	36,
	// Track 9: Lead — A3 (57)
	57,
	// Track 10: Pad — E3 (52)
	52,
	// Track 11: FX — C3 (48, unpitched but needs default)
	48,
	// Track 12: Vocal — G3 (55)
	55,
	// Track 13: Stab — C4 (60)
	60,
	// Track 14: Arp — E4 (64)
	64,
	// Track 15: Fill — C3 (48, unpitched but needs default)
	48,
];
