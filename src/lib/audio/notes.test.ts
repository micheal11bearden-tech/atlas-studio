import { describe, it, expect } from "vitest";
import { NOTE_NAMES, noteToFreq, freqToNote, noteName } from "./notes";

describe("NOTE_NAMES", () => {
	it("has 12 entries", () => {
		expect(NOTE_NAMES.length).toBe(12);
	});

	it("starts with C and ends with B", () => {
		expect(NOTE_NAMES[0]).toBe("C");
		expect(NOTE_NAMES[11]).toBe("B");
	});
});

describe("noteToFreq", () => {
	it("A4 (MIDI 69) = 440 Hz", () => {
		expect(noteToFreq(69)).toBeCloseTo(440, 5);
	});

	it("C4 (MIDI 60) ≈ 261.63 Hz", () => {
		expect(noteToFreq(60)).toBeCloseTo(261.626, 2);
	});

	it("each octave doubles the frequency", () => {
		const freq1 = noteToFreq(60);
		const freq2 = noteToFreq(72);
		expect(freq2).toBeCloseTo(freq1 * 2, 5);
	});

	it("each octave halves the frequency going down", () => {
		const freq1 = noteToFreq(60);
		const freq0 = noteToFreq(48);
		expect(freq0).toBeCloseTo(freq1 / 2, 5);
	});
});

describe("freqToNote", () => {
	it("440 Hz → MIDI 69", () => {
		expect(freqToNote(440)).toBe(69);
	});

	it("261.626 Hz → MIDI 60 (C4)", () => {
		expect(freqToNote(261.626)).toBe(60);
	});

	it("880 Hz → MIDI 81 (A5)", () => {
		expect(freqToNote(880)).toBe(81);
	});
});

describe("noteName", () => {
	it("MIDI 60 → 'C4'", () => {
		expect(noteName(60)).toBe("C4");
	});

	it("MIDI 69 → 'A4'", () => {
		expect(noteName(69)).toBe("A4");
	});

	it("MIDI 61 → 'C#4'", () => {
		expect(noteName(61)).toBe("C#4");
	});

	it("MIDI 48 → 'C3'", () => {
		expect(noteName(48)).toBe("C3");
	});

	it("MIDI 36 → 'C2'", () => {
		expect(noteName(36)).toBe("C2");
	});
});
