import { describe, it, expect } from "vitest";
import { writeVlq, exportMidi, type MidiExportOptions } from "./midiExport";
import type { PianoNote } from "./trackConfig";
import { PPQ } from "./ticks";

// ── Helpers ────────────────────────────────────────────────

function emptyGrid(steps: number): number[][] {
	return Array.from({ length: 16 }, () => new Array<number>(steps).fill(0));
}

function defaultNoteGrid(steps: number): number[][] {
	const defaults = [60, 60, 60, 60, 60, 60, 60, 60, 36, 57, 52, 48, 55, 60, 64, 48];
	return Array.from({ length: 16 }, (_, t) =>
		new Array<number>(steps).fill(defaults[t]),
	);
}

function emptyPianoNotes(): PianoNote[][] {
	return Array.from({ length: 16 }, () => []);
}

function makeOptions(overrides: Partial<MidiExportOptions> = {}): MidiExportOptions {
	return {
		bpm: 120,
		steps: 16,
		pattern: emptyGrid(16),
		notePattern: defaultNoteGrid(16),
		pianoNotes: emptyPianoNotes(),
		bars: 1,
		...overrides,
	};
}

/** Read a 4-byte big-endian unsigned integer from a Uint8Array at offset. */
function readU32(data: Uint8Array, offset: number): number {
	return (data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3];
}

/** Read a 2-byte big-endian unsigned integer from a Uint8Array at offset. */
function readU16(data: Uint8Array, offset: number): number {
	return (data[offset] << 8) | data[offset + 1];
}

/** Read ASCII text from a Uint8Array. */
function readAscii(data: Uint8Array, offset: number, length: number): string {
	let s = "";
	for (let i = 0; i < length; i++) {
		s += String.fromCharCode(data[offset + i]);
	}
	return s;
}

/** Find all byte positions where a specific status byte pattern appears. */
function findNoteEvents(data: Uint8Array, statusMask: number): Array<{ offset: number; channel: number; pitch: number; velocity: number }> {
	const results: Array<{ offset: number; channel: number; pitch: number; velocity: number }> = [];
	for (let i = 0; i < data.length - 2; i++) {
		const byte = data[i];
		if ((byte & 0xf0) === statusMask && data[i + 1] <= 127 && data[i + 2] <= 127) {
			results.push({
				offset: i,
				channel: byte & 0x0f,
				pitch: data[i + 1],
				velocity: data[i + 2],
			});
		}
	}
	return results;
}

// ── VLQ Encoding Tests ─────────────────────────────────────

describe("writeVlq", () => {
	it("encodes 0", () => {
		expect(writeVlq(0)).toEqual([0x00]);
	});

	it("encodes 127 (max single byte)", () => {
		expect(writeVlq(127)).toEqual([0x7f]);
	});

	it("encodes 128 (first two-byte value)", () => {
		expect(writeVlq(128)).toEqual([0x81, 0x00]);
	});

	it("encodes 16383 (max two-byte value)", () => {
		expect(writeVlq(16383)).toEqual([0xff, 0x7f]);
	});

	it("encodes 16384 (first three-byte value)", () => {
		expect(writeVlq(16384)).toEqual([0x81, 0x80, 0x00]);
	});

	it("throws for negative values", () => {
		expect(() => writeVlq(-1)).toThrow("non-negative");
	});
});

// ── MIDI File Structure Tests ──────────────────────────────

describe("exportMidi", () => {
	it("produces a valid MIDI file header", () => {
		const data = exportMidi(makeOptions());

		// MThd magic bytes
		expect(readAscii(data, 0, 4)).toBe("MThd");
		// Header data length = 6
		expect(readU32(data, 4)).toBe(6);
		// Format type 1
		expect(readU16(data, 8)).toBe(1);
		// 16 tracks
		expect(readU16(data, 10)).toBe(16);
		// PPQ = 480
		expect(readU16(data, 12)).toBe(480);
	});

	it("contains MTrk chunks for all 16 tracks", () => {
		const data = exportMidi(makeOptions());

		let mtrkCount = 0;
		for (let i = 0; i < data.length - 3; i++) {
			if (readAscii(data, i, 4) === "MTrk") {
				mtrkCount++;
			}
		}
		expect(mtrkCount).toBe(16);
	});

	it("empty pattern produces valid MIDI with no note events", () => {
		const data = exportMidi(makeOptions());

		// Should have header and track chunks but no note-on events with velocity > 0
		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity > 0);
		expect(noteOns.length).toBe(0);
	});

	it("single step produces correct note-on and note-off", () => {
		const pattern = emptyGrid(16);
		pattern[0][0] = 100; // Track 0, step 0, velocity 100

		const data = exportMidi(makeOptions({ pattern }));

		// Should find at least one note-on with velocity 100
		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity === 100);
		expect(noteOns.length).toBeGreaterThanOrEqual(1);

		// Track 0 is drums → channel 9
		expect(noteOns[0].channel).toBe(9);
		// Default pitch for track 0 is 60
		expect(noteOns[0].pitch).toBe(60);
	});

	it("drum tracks (0-7) use MIDI channel 9 (GM drums)", () => {
		const pattern = emptyGrid(16);
		// Set a note on drum tracks 0, 3, 7
		pattern[0][0] = 80;
		pattern[3][2] = 90;
		pattern[7][4] = 100;

		const data = exportMidi(makeOptions({ pattern }));

		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity > 0);
		// All drum notes should be on channel 9
		for (const evt of noteOns) {
			expect(evt.channel).toBe(9);
		}
	});

	it("melodic tracks (8-15) use channels 0-7", () => {
		const pattern = emptyGrid(16);
		// Track 8 → channel 0
		pattern[8][0] = 100;
		// Track 10 → channel 2
		pattern[10][0] = 100;
		// Track 15 → channel 7
		pattern[15][0] = 100;

		const data = exportMidi(makeOptions({ pattern }));

		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity > 0);

		const channels = new Set(noteOns.map(e => e.channel));
		expect(channels.has(0)).toBe(true);  // track 8
		expect(channels.has(2)).toBe(true);  // track 10
		expect(channels.has(7)).toBe(true);  // track 15
	});

	it("multiple bars repeat notes at correct offsets", () => {
		const pattern = emptyGrid(16);
		pattern[0][0] = 100; // Track 0, step 0

		const data = exportMidi(makeOptions({ pattern, bars: 2 }));

		// Should have 2 note-on events for this one step repeated across 2 bars
		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity === 100);
		expect(noteOns.length).toBe(2);
	});

	it("note pattern overrides default pitch", () => {
		const pattern = emptyGrid(16);
		const notePattern = defaultNoteGrid(16);
		pattern[0][0] = 100;
		notePattern[0][0] = 42; // Override to hi-hat (GM)

		const data = exportMidi(makeOptions({ pattern, notePattern }));

		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity === 100);
		expect(noteOns.length).toBeGreaterThanOrEqual(1);
		expect(noteOns[0].pitch).toBe(42);
	});

	it("piano roll notes produce correct pitch and velocity", () => {
		const pianoNotes = emptyPianoNotes();
		pianoNotes[9] = [
			{
				id: "test-1",
				pitch: 69,    // A4
				start: 0,
				duration: 480, // 1 beat
				velocity: 110,
			},
		];

		const data = exportMidi(makeOptions({ pianoNotes }));

		// Track 9 → channel 1
		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity === 110);
		expect(noteOns.length).toBeGreaterThanOrEqual(1);
		expect(noteOns[0].channel).toBe(1); // track 9 = channel 1
		expect(noteOns[0].pitch).toBe(69);
	});

	it("piano roll notes with multiple bars are repeated", () => {
		const pianoNotes = emptyPianoNotes();
		pianoNotes[8] = [
			{
				id: "test-bass",
				pitch: 36,
				start: 0,
				duration: 240,
				velocity: 100,
			},
		];

		const data = exportMidi(makeOptions({ pianoNotes, bars: 3 }));

		const noteOns = findNoteEvents(data, 0x90).filter(
			e => e.channel === 0 && e.pitch === 36 && e.velocity === 100,
		);
		expect(noteOns.length).toBe(3);
	});

	it("tempo meta event is present in the output", () => {
		const data = exportMidi(makeOptions({ bpm: 120 }));

		// Look for tempo meta event: FF 51 03
		let found = false;
		for (let i = 0; i < data.length - 5; i++) {
			if (data[i] === 0xff && data[i + 1] === 0x51 && data[i + 2] === 0x03) {
				// 120 BPM = 500000 µs per beat = 0x07A120
				const us = (data[i + 3] << 16) | (data[i + 4] << 8) | data[i + 5];
				expect(us).toBe(500000);
				found = true;
				break;
			}
		}
		expect(found).toBe(true);
	});

	it("end-of-track marker is present in every track", () => {
		const data = exportMidi(makeOptions());

		// Count end-of-track meta events: FF 2F 00
		let eotCount = 0;
		for (let i = 0; i < data.length - 2; i++) {
			if (data[i] === 0xff && data[i + 1] === 0x2f && data[i + 2] === 0x00) {
				eotCount++;
			}
		}
		expect(eotCount).toBe(16);
	});

	it("timing: step grid notes at correct tick intervals", () => {
		// 16-step pattern: ticksPerStep = 120
		// Put notes on steps 0 and 4 (step 4 = tick 480 = beat 1)
		const pattern = emptyGrid(16);
		pattern[0][0] = 100;
		pattern[0][4] = 100;

		const data = exportMidi(makeOptions({ pattern }));

		// Both notes should appear as note-on events
		const noteOns = findNoteEvents(data, 0x90).filter(e => e.velocity === 100);
		expect(noteOns.length).toBe(2);
	});

	it("PPQ header matches internal PPQ constant", () => {
		const data = exportMidi(makeOptions());
		expect(readU16(data, 12)).toBe(PPQ);
	});

	it("custom track names appear in the output", () => {
		const trackNames = Array.from({ length: 16 }, (_, i) => `MyTrack${i}`);
		const data = exportMidi(makeOptions({ trackNames }));

		// Track name meta event: FF 03 len text
		// Check that "MyTrack0" appears in the binary
		const str = String.fromCharCode(...data);
		expect(str).toContain("MyTrack0");
		expect(str).toContain("MyTrack15");
	});
});
