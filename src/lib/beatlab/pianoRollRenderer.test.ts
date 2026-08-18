import { describe, it, expect } from "vitest";
import {
	buildScaleMidiList,
	pixelToScaleDegree,
	scaleDegreeToPixel,
	noteEdgeAt,
	PIANO_KEY_WIDTH,
} from "./pianoRollRenderer";
import type { PianoNote } from "../audio/trackConfig";

describe("buildScaleMidiList", () => {
	it("builds list of all MIDI notes in C Natural Minor", () => {
		const scaleNotes = [0, 2, 3, 5, 7, 8, 10];
		const list = buildScaleMidiList(scaleNotes);
		// 7 notes per octave, range 0-127
		// Should contain notes like 0, 2, 3, 5, 7, 8, 10, 12, 14...
		expect(list[0]).toBe(0);
		expect(list[1]).toBe(2);
		expect(list[2]).toBe(3);
		expect(list).toContain(60); // C4
		expect(list).toContain(62); // D4
		expect(list).not.toContain(61); // C#4 not in scale
		// Roughly 7 * 10.8 octaves ≈ 75 notes
		expect(list.length).toBeGreaterThan(70);
		expect(list.length).toBeLessThan(80);
	});
});

describe("pixelToScaleDegree", () => {
	const scaleNotes = [0, 2, 3, 5, 7, 8, 10]; // C Natural Minor
	const pixelsPerRow = 14;
	const scrollY = 0;

	it("maps first row to highest visible scale degree", () => {
		const midi = pixelToScaleDegree(0, scrollY, pixelsPerRow, scaleNotes);
		expect(scaleNotes).toContain(midi % 12);
		expect(midi).toBeGreaterThan(100);
	});

	it("each row down decreases by one scale degree", () => {
		const midi1 = pixelToScaleDegree(0, scrollY, pixelsPerRow, scaleNotes);
		const midi2 = pixelToScaleDegree(pixelsPerRow, scrollY, pixelsPerRow, scaleNotes);
		expect(midi1).toBeGreaterThan(midi2);
		expect(scaleNotes).toContain(midi2 % 12);
	});

	it("round-trips with scaleDegreeToPixel", () => {
		const midi = 60; // C4, which is in C Natural Minor
		const py = scaleDegreeToPixel(midi, scrollY, pixelsPerRow, scaleNotes);
		const backMidi = pixelToScaleDegree(py + pixelsPerRow / 2, scrollY, pixelsPerRow, scaleNotes);
		expect(backMidi).toBe(midi);
	});
});

describe("noteEdgeAt", () => {
	const ticksPerPixel = 2;
	const pixelsPerSemitone = 14;
	const scrollX = 0;
	const scrollY = 0;
	const pxPerTick = 1 / ticksPerPixel;

	const makeNote = (pitch: number, start: number, duration: number): PianoNote => ({
		id: "test-note-1",
		pitch,
		start,
		duration,
		velocity: 100,
	});

	it("hits note body in full mode", () => {
		const note = makeNote(60, 0, 480);
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick + 20;
		const totalHeight = 128 * pixelsPerSemitone;
		const y = totalHeight - (60 + 1) * pixelsPerSemitone + 5;
		const hit = noteEdgeAt(x, y, [note], scrollX, scrollY, ticksPerPixel, pixelsPerSemitone);
		expect(hit).not.toBeNull();
		expect(hit!.edge).toBe("body");
	});

	it("hits note body in scale-only mode", () => {
		const scaleNotes = [0, 2, 3, 5, 7, 8, 10]; // C Natural Minor
		const note = makeNote(60, 0, 480); // C4 is in scale
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick + 20;
		const y = scaleDegreeToPixel(60, scrollY, pixelsPerSemitone, scaleNotes) + 5;
		const hit = noteEdgeAt(x, y, [note], scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scaleNotes, "scale-only");
		expect(hit).not.toBeNull();
		expect(hit!.note.id).toBe("test-note-1");
		expect(hit!.edge).toBe("body");
	});

	it("detects left edge in scale-only mode", () => {
		const scaleNotes = [0, 2, 3, 5, 7, 8, 10];
		const note = makeNote(60, 0, 480);
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick + 2; // near left edge
		const y = scaleDegreeToPixel(60, scrollY, pixelsPerSemitone, scaleNotes) + 5;
		const hit = noteEdgeAt(x, y, [note], scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scaleNotes, "scale-only");
		expect(hit).not.toBeNull();
		expect(hit!.edge).toBe("left");
	});
});
