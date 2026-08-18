import type { PianoNote, TrackPatternData } from "./trackConfig";
import { DEFAULT_TRACK_NOTES } from "./notes";
import { ticksPerStep, PPQ, patternTicks } from "./ticks";

// ── Types ──────────────────────────────────────────────────

export interface MidiExportOptions {
	bpm: number;
	steps: 16 | 32 | 64;
	pattern: number[][];       // step grid velocities (16 tracks × N steps)
	notePattern: number[][];   // step grid note overrides
	pianoNotes: PianoNote[][];  // piano roll notes (16 tracks)
	bars: number;              // number of pattern repetitions
	trackNames?: string[];     // optional track names
}

// ── Binary Helpers ─────────────────────────────────────────

/** Encode an integer as a MIDI variable-length quantity (VLQ). */
export function writeVlq(value: number): number[] {
	if (value < 0) throw new RangeError("VLQ value must be non-negative");
	if (value === 0) return [0x00];

	const bytes: number[] = [];
	let v = value;
	// Build from least-significant 7-bit group upward
	bytes.unshift(v & 0x7f);
	v >>= 7;
	while (v > 0) {
		bytes.unshift((v & 0x7f) | 0x80);
		v >>= 7;
	}
	return bytes;
}

function writeBigEndian16(value: number): number[] {
	return [(value >> 8) & 0xff, value & 0xff];
}

function writeBigEndian32(value: number): number[] {
	return [
		(value >> 24) & 0xff,
		(value >> 16) & 0xff,
		(value >> 8) & 0xff,
		value & 0xff,
	];
}

function textToBytes(text: string): number[] {
	const bytes: number[] = [];
	for (let i = 0; i < text.length; i++) {
		bytes.push(text.charCodeAt(i) & 0x7f);
	}
	return bytes;
}

// ── Channel Assignment ─────────────────────────────────────

/**
 * Map Beat Lab track index to MIDI channel.
 * Drum tracks (0-7) → channel 9 (GM drums, displayed as ch 10).
 * Melodic tracks (8-15) → channels 0-7.
 */
function trackToChannel(track: number): number {
	if (track < 8) return 9; // drums
	return track - 8;        // melodic: 0-7
}

// ── Event Types ────────────────────────────────────────────

interface NoteEvent {
	absoluteTick: number;
	type: "note-on" | "note-off";
	channel: number;
	pitch: number;
	velocity: number;
}

// ── Track Builder ──────────────────────────────────────────

function buildTrackData(
	trackIndex: number,
	options: MidiExportOptions,
	isFirstTrack: boolean,
): number[] {
	const {
		bpm,
		steps,
		pattern,
		notePattern,
		pianoNotes,
		bars,
		trackNames,
	} = options;

	const channel = trackToChannel(trackIndex);
	const tps = ticksPerStep(steps as 16 | 32 | 64);
	const ptnTicks = patternTicks(steps as 16 | 32 | 64);
	const events: NoteEvent[] = [];

	// For melodic tracks with piano roll data, skip the step grid to avoid duplicates
	const pianoTrack = pianoNotes[trackIndex];
	const hasPianoData = pianoTrack && pianoTrack.length > 0;
	const isMelodicTrack = trackIndex >= 8;

	// ── Collect note events from step grid (skip for melodic tracks with piano roll data) ──
	if (!isMelodicTrack || !hasPianoData) {
		const trackRow = pattern[trackIndex];
		const noteRow = notePattern[trackIndex];
		if (trackRow) {
			for (let bar = 0; bar < bars; bar++) {
				const barOffset = bar * ptnTicks;
				for (let step = 0; step < trackRow.length; step++) {
					const vel = trackRow[step];
					if (vel <= 0) continue;
					const pitch = (noteRow && noteRow[step] > 0)
						? noteRow[step]
						: (DEFAULT_TRACK_NOTES[trackIndex] ?? 60);
					const startTick = barOffset + step * tps;
					events.push({
						absoluteTick: startTick,
						type: "note-on",
						channel,
						pitch,
						velocity: Math.min(127, Math.max(1, vel)),
					});
					events.push({
						absoluteTick: startTick + tps,
						type: "note-off",
						channel,
						pitch,
						velocity: 0,
					});
				}
			}
		}
	}

	// ── Collect note events from piano roll ──
	if (pianoTrack) {
		for (let bar = 0; bar < bars; bar++) {
			const barOffset = bar * ptnTicks;
			for (const note of pianoTrack) {
				const startTick = barOffset + note.start;
				const endTick = startTick + note.duration;
				events.push({
					absoluteTick: startTick,
					type: "note-on",
					channel,
					pitch: note.pitch,
					velocity: Math.min(127, Math.max(1, note.velocity)),
				});
				events.push({
					absoluteTick: endTick,
					type: "note-off",
					channel,
					pitch: note.pitch,
					velocity: 0,
				});
			}
		}
	}

	// ── Sort events by absolute time, note-off before note-on at same tick ──
	events.sort((a, b) => {
		if (a.absoluteTick !== b.absoluteTick) return a.absoluteTick - b.absoluteTick;
		// note-off before note-on at same tick to avoid overlapping notes
		if (a.type === "note-off" && b.type === "note-on") return -1;
		if (a.type === "note-on" && b.type === "note-off") return 1;
		return 0;
	});

	// ── Build track data bytes ──
	const data: number[] = [];

	// Tempo meta event (first track only)
	if (isFirstTrack) {
		const microsecondsPerBeat = Math.round(60_000_000 / bpm);
		data.push(0x00); // delta time = 0
		data.push(0xff, 0x51, 0x03); // meta tempo
		data.push(
			(microsecondsPerBeat >> 16) & 0xff,
			(microsecondsPerBeat >> 8) & 0xff,
			microsecondsPerBeat & 0xff,
		);
	}

	// Track name meta event
	const name = (trackNames && trackNames[trackIndex])
		? trackNames[trackIndex]
		: `Track ${trackIndex + 1}`;
	const nameBytes = textToBytes(name);
	data.push(0x00); // delta time = 0
	data.push(0xff, 0x03); // meta track name
	data.push(...writeVlq(nameBytes.length));
	data.push(...nameBytes);

	// ── Write note events with delta times ──
	let prevTick = 0;
	for (const evt of events) {
		const delta = evt.absoluteTick - prevTick;
		data.push(...writeVlq(delta));
		prevTick = evt.absoluteTick;

		if (evt.type === "note-on") {
			data.push(0x90 | evt.channel);
		} else {
			data.push(0x80 | evt.channel);
		}
		data.push(evt.pitch & 0x7f);
		data.push(evt.velocity & 0x7f);
	}

	// End of track meta event
	data.push(0x00); // delta time = 0
	data.push(0xff, 0x2f, 0x00);

	return data;
}

// ── Public API ─────────────────────────────────────────────

/**
 * Export Beat Lab pattern data to a Standard MIDI File (format 1).
 * Returns the complete .mid file as a Uint8Array.
 */
export function exportMidi(options: MidiExportOptions): Uint8Array {
	const numTracks = 16;

	// Build all track chunks
	const trackChunks: number[][] = [];
	for (let t = 0; t < numTracks; t++) {
		const trackData = buildTrackData(t, options, t === 0);
		const chunk: number[] = [];
		// "MTrk" magic
		chunk.push(0x4d, 0x54, 0x72, 0x6b);
		// Track data length
		chunk.push(...writeBigEndian32(trackData.length));
		// Track data
		chunk.push(...trackData);
		trackChunks.push(chunk);
	}

	// Build file header
	const header: number[] = [];
	// "MThd" magic
	header.push(0x4d, 0x54, 0x68, 0x64);
	// Header length = 6
	header.push(...writeBigEndian32(6));
	// Format type 1 (multi-track)
	header.push(...writeBigEndian16(1));
	// Number of tracks
	header.push(...writeBigEndian16(numTracks));
	// PPQ
	header.push(...writeBigEndian16(PPQ));

	// Combine header + all track chunks
	let totalLength = header.length;
	for (const chunk of trackChunks) {
		totalLength += chunk.length;
	}

	const result = new Uint8Array(totalLength);
	let offset = 0;
	for (const byte of header) {
		result[offset++] = byte;
	}
	for (const chunk of trackChunks) {
		for (const byte of chunk) {
			result[offset++] = byte;
		}
	}

	return result;
}

// ── V2: Unified Track Model ──────────────────────────────

export interface MidiTrackInput {
	name: string;
	mode: "rhythm" | "melody";
	pattern: TrackPatternData;
}

export interface MidiExportOptionsV2 {
	bpm: number;
	steps: 16 | 32 | 64;
	tracks: MidiTrackInput[];
	bars: number;
}

function buildTrackDataV2(
	track: MidiTrackInput,
	channel: number,
	bpm: number,
	steps: 16 | 32 | 64,
	bars: number,
	isFirstTrack: boolean,
): number[] {
	const tps = ticksPerStep(steps);
	const ptnTicks = patternTicks(steps);
	const events: NoteEvent[] = [];

	const hasPianoData = track.pattern.pianoNotes.length > 0;
	const isMelodic = track.mode === "melody";

	if (!isMelodic || !hasPianoData) {
		const grid = track.pattern.grid;
		const noteGrid = track.pattern.noteGrid;
		for (let bar = 0; bar < bars; bar++) {
			const barOffset = bar * ptnTicks;
			for (let step = 0; step < grid.length; step++) {
				const vel = grid[step];
				if (vel <= 0) continue;
				const pitch = noteGrid[step] > 0 ? noteGrid[step] : 60;
				const startTick = barOffset + step * tps;
				events.push({ absoluteTick: startTick, type: "note-on", channel, pitch, velocity: Math.min(127, Math.max(1, vel)) });
				events.push({ absoluteTick: startTick + tps, type: "note-off", channel, pitch, velocity: 0 });
			}
		}
	}

	for (let bar = 0; bar < bars; bar++) {
		const barOffset = bar * ptnTicks;
		for (const note of track.pattern.pianoNotes) {
			const startTick = barOffset + note.start;
			const endTick = startTick + note.duration;
			events.push({ absoluteTick: startTick, type: "note-on", channel, pitch: note.pitch, velocity: Math.min(127, Math.max(1, note.velocity)) });
			events.push({ absoluteTick: endTick, type: "note-off", channel, pitch: note.pitch, velocity: 0 });
		}
	}

	events.sort((a, b) => {
		if (a.absoluteTick !== b.absoluteTick) return a.absoluteTick - b.absoluteTick;
		if (a.type === "note-off" && b.type === "note-on") return -1;
		if (a.type === "note-on" && b.type === "note-off") return 1;
		return 0;
	});

	const data: number[] = [];

	if (isFirstTrack) {
		const microsecondsPerBeat = Math.round(60_000_000 / bpm);
		data.push(0x00);
		data.push(0xff, 0x51, 0x03);
		data.push((microsecondsPerBeat >> 16) & 0xff, (microsecondsPerBeat >> 8) & 0xff, microsecondsPerBeat & 0xff);
	}

	const nameBytes = textToBytes(track.name);
	data.push(0x00);
	data.push(0xff, 0x03);
	data.push(...writeVlq(nameBytes.length));
	data.push(...nameBytes);

	let prevTick = 0;
	for (const evt of events) {
		const delta = evt.absoluteTick - prevTick;
		data.push(...writeVlq(delta));
		prevTick = evt.absoluteTick;
		data.push(evt.type === "note-on" ? 0x90 | evt.channel : 0x80 | evt.channel);
		data.push(evt.pitch & 0x7f);
		data.push(evt.velocity & 0x7f);
	}

	data.push(0x00, 0xff, 0x2f, 0x00);
	return data;
}

export function exportMidiV2(options: MidiExportOptionsV2): Uint8Array {
	const { bpm, steps, tracks, bars } = options;

	let melodyChannel = 0;
	const channels = tracks.map((t) => {
		if (t.mode === "rhythm") return 9;
		const ch = melodyChannel >= 9 ? melodyChannel + 1 : melodyChannel;
		melodyChannel = ch + 1;
		return ch;
	});

	const trackChunks: number[][] = [];
	for (let i = 0; i < tracks.length; i++) {
		const trackData = buildTrackDataV2(tracks[i], channels[i], bpm, steps, bars, i === 0);
		const chunk: number[] = [0x4d, 0x54, 0x72, 0x6b, ...writeBigEndian32(trackData.length), ...trackData];
		trackChunks.push(chunk);
	}

	const header: number[] = [
		0x4d, 0x54, 0x68, 0x64,
		...writeBigEndian32(6),
		...writeBigEndian16(1),
		...writeBigEndian16(tracks.length),
		...writeBigEndian16(PPQ),
	];

	let totalLength = header.length;
	for (const chunk of trackChunks) totalLength += chunk.length;

	const result = new Uint8Array(totalLength);
	let offset = 0;
	for (const byte of header) result[offset++] = byte;
	for (const chunk of trackChunks) {
		for (const byte of chunk) result[offset++] = byte;
	}

	return result;
}
