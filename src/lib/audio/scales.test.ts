import { describe, it, expect } from "vitest";
import {
	SCALES,
	getScaleNotes,
	isInScale,
	getDiatonicChords,
	nearestInScale,
	nextInScale,
	prevInScale,
} from "./scales";

describe("scales", () => {
	it("has 15 scale definitions", () => {
		expect(Object.keys(SCALES).length).toBe(15);
	});

	it("getScaleNotes returns correct notes for C Major", () => {
		const notes = getScaleNotes(0, "Major");
		expect(notes).toEqual([0, 2, 4, 5, 7, 9, 11]);
	});

	it("getScaleNotes returns correct notes for A Minor", () => {
		const notes = getScaleNotes(9, "Natural Minor");
		expect(notes).toEqual([9, 11, 0, 2, 4, 5, 7]);
	});

	it("isInScale checks correctly", () => {
		expect(isInScale(60, 0, "Major")).toBe(true);
		expect(isInScale(62, 0, "Major")).toBe(true);
		expect(isInScale(61, 0, "Major")).toBe(false);
	});

	it("nearestInScale snaps to closest in-key note", () => {
		const result = nearestInScale(61, 0, "Major");
		expect(result === 60 || result === 62).toBe(true);
	});

	it("getDiatonicChords returns 7 chords", () => {
		const chords = getDiatonicChords(0, "Major");
		expect(chords).toHaveLength(7);
		expect(chords[0].numeral).toBe("I");
		expect(chords[0].name).toBe("C");
		expect(chords[0].pitches).toEqual([0, 4, 7]);
	});

	it("getDiatonicChords labels minor chords lowercase", () => {
		const chords = getDiatonicChords(0, "Major");
		expect(chords[1].numeral).toBe("ii");
		expect(chords[1].name).toBe("Dm");
	});

	it("Chromatic scale contains all 12 notes", () => {
		const notes = getScaleNotes(0, "Chromatic");
		expect(notes).toHaveLength(12);
	});
});

describe("nextInScale", () => {
	it("returns next scale degree above given MIDI note", () => {
		// C Natural Minor = C D Eb F G Ab Bb
		// Starting at C4 (60), next should be D4 (62)
		expect(nextInScale(60, 0, "Natural Minor")).toBe(62);
	});

	it("wraps to next octave from last scale degree", () => {
		// Bb4 (70) → C5 (72) in C Natural Minor
		expect(nextInScale(70, 0, "Natural Minor")).toBe(72);
	});

	it("from out-of-scale note, finds next in-scale note above", () => {
		// C#4 (61) → D4 (62) in C Natural Minor
		expect(nextInScale(61, 0, "Natural Minor")).toBe(62);
	});

	it("clamps at MIDI 127", () => {
		expect(nextInScale(127, 0, "Natural Minor")).toBe(127);
	});
});

describe("prevInScale", () => {
	it("returns previous scale degree below given MIDI note", () => {
		// D4 (62) → C4 (60) in C Natural Minor
		expect(prevInScale(62, 0, "Natural Minor")).toBe(60);
	});

	it("wraps to previous octave from first scale degree", () => {
		// C4 (60) → Bb3 (58) in C Natural Minor
		expect(prevInScale(60, 0, "Natural Minor")).toBe(58);
	});

	it("from out-of-scale note, finds previous in-scale note below", () => {
		// C#4 (61) → C4 (60) in C Natural Minor
		expect(prevInScale(61, 0, "Natural Minor")).toBe(60);
	});

	it("clamps at MIDI 0", () => {
		expect(prevInScale(0, 0, "Natural Minor")).toBe(0);
	});
});
