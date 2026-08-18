// src/lib/beatlab/pianoRollRenderer.ts
import type { PianoNote } from "../audio/trackConfig";
import { trackColor, trackColorAlpha } from "./trackColors";
import { NOTE_NAMES } from "../audio/notes";

export interface RenderState {
	notes: PianoNote[];
	selectedIds: Set<string>;
	trackIndex: number;
	scrollX: number;
	scrollY: number;
	ticksPerPixel: number;
	pixelsPerSemitone: number;
	scaleNotes: number[] | null;
	playheadTick: number;
	patternTicks: number;
	marquee: { x1: number; y1: number; x2: number; y2: number } | null;
	scaleViewMode: "full" | "scale-only";
	pressedKey: number;
}

const PIANO_KEY_WIDTH = 40;
const TOTAL_SEMITONES = 128;
const GRID_LINE_COLOR = "rgba(255,255,255,0.08)";
const BEAT_LINE_COLOR = "rgba(255,255,255,0.15)";
const BAR_LINE_COLOR = "rgba(255,255,255,0.25)";
const OCTAVE_LINE_COLOR = "rgba(255,255,255,0.2)";
const BLACK_KEY_BG = "rgba(0,0,0,0.2)";
const SCALE_TINT = "rgba(0,120,212,0.12)";
const OUT_OF_SCALE_DIM = "rgba(0,0,0,0.25)";
const PLAYHEAD_COLOR = "rgba(255,255,255,0.6)";

function isBlackKey(midi: number): boolean {
	const pc = midi % 12;
	return [1, 3, 6, 8, 10].includes(pc);
}

/**
 * Build a flat array of all MIDI notes that belong to the scale, from 0 to 127.
 * Ordered low-to-high.
 */
export function buildScaleMidiList(scaleNotes: number[]): number[] {
	const result: number[] = [];
	for (let midi = 0; midi <= 127; midi++) {
		if (scaleNotes.includes(midi % 12)) {
			result.push(midi);
		}
	}
	return result;
}

/**
 * In scale-only mode, convert a Y pixel coordinate to the MIDI note at that row.
 * Rows are laid out top-to-bottom = high-to-low pitch.
 */
export function pixelToScaleDegree(
	py: number,
	scrollY: number,
	pixelsPerRow: number,
	scaleNotes: number[],
): number {
	const allNotes = buildScaleMidiList(scaleNotes);
	const totalRows = allNotes.length;
	const rowIndex = Math.floor((py + scrollY) / pixelsPerRow);
	// Row 0 = highest note, rowIndex increases downward
	const noteIndex = totalRows - 1 - rowIndex;
	return allNotes[Math.max(0, Math.min(allNotes.length - 1, noteIndex))];
}

/**
 * In scale-only mode, convert a MIDI note to its Y pixel position.
 * Returns the top edge of the row.
 */
export function scaleDegreeToPixel(
	midi: number,
	scrollY: number,
	pixelsPerRow: number,
	scaleNotes: number[],
): number {
	const allNotes = buildScaleMidiList(scaleNotes);
	const noteIndex = allNotes.indexOf(midi);
	if (noteIndex === -1) {
		// Out-of-scale note: find nearest in-scale note for positioning
		let closest = allNotes[0];
		for (const n of allNotes) {
			if (Math.abs(n - midi) < Math.abs(closest - midi)) closest = n;
		}
		const idx = allNotes.indexOf(closest);
		const rowFromTop = allNotes.length - 1 - idx;
		return rowFromTop * pixelsPerRow - scrollY;
	}
	const rowFromTop = allNotes.length - 1 - noteIndex;
	return rowFromTop * pixelsPerRow - scrollY;
}

export function render(ctx: CanvasRenderingContext2D, width: number, height: number, state: RenderState) {
	const {
		notes, selectedIds, trackIndex,
		scrollX, scrollY, ticksPerPixel, pixelsPerSemitone,
		scaleNotes, playheadTick, patternTicks, marquee,
	} = state;

	ctx.clearRect(0, 0, width, height);
	ctx.fillStyle = "#1a1a2e";
	ctx.fillRect(0, 0, width, height);

	const gridWidth = width - PIANO_KEY_WIDTH;
	const color = trackColor(trackIndex);

	const isScaleOnly = state.scaleViewMode === "scale-only" && scaleNotes != null && scaleNotes.length > 0;
	const scaleMidiList = isScaleOnly ? buildScaleMidiList(scaleNotes!) : null;
	const effectiveTotalSemitones = isScaleOnly ? scaleMidiList!.length : TOTAL_SEMITONES;
	const totalHeight = effectiveTotalSemitones * pixelsPerSemitone;

	// ── Row backgrounds (black keys, scale tint) ──────────
	if (isScaleOnly && scaleMidiList) {
		for (let i = 0; i < scaleMidiList.length; i++) {
			const midi = scaleMidiList[i];
			const y = totalHeight - (i + 1) * pixelsPerSemitone - scrollY;
			if (y + pixelsPerSemitone < 0 || y > height) continue;

			// Alternate row shading
			if (i % 2 === 0) {
				ctx.fillStyle = "rgba(0,0,0,0.1)";
				ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);
			}

			// Scale tint for all rows (they're all in-scale)
			ctx.fillStyle = SCALE_TINT;
			ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);

			// Octave separator (C notes)
			if (midi % 12 === 0) {
				ctx.strokeStyle = OCTAVE_LINE_COLOR;
				ctx.beginPath();
				ctx.moveTo(PIANO_KEY_WIDTH, y + pixelsPerSemitone);
				ctx.lineTo(width, y + pixelsPerSemitone);
				ctx.stroke();
			}

			// Row grid line
			ctx.strokeStyle = GRID_LINE_COLOR;
			ctx.beginPath();
			ctx.moveTo(PIANO_KEY_WIDTH, y);
			ctx.lineTo(width, y);
			ctx.stroke();
		}
	} else {
		for (let midi = 0; midi < TOTAL_SEMITONES; midi++) {
			const y = totalHeight - (midi + 1) * pixelsPerSemitone - scrollY;
			if (y + pixelsPerSemitone < 0 || y > height) continue;

			// Black key darker background
			if (isBlackKey(midi)) {
				ctx.fillStyle = BLACK_KEY_BG;
				ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);
			}

			// Scale highlighting: tint in-scale rows, dim out-of-scale rows
			if (scaleNotes) {
				if (scaleNotes.includes(midi % 12)) {
					ctx.fillStyle = SCALE_TINT;
					ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);
				} else {
					ctx.fillStyle = OUT_OF_SCALE_DIM;
					ctx.fillRect(PIANO_KEY_WIDTH, y, gridWidth, pixelsPerSemitone);
				}
			}

			// Octave separator (C notes)
			if (midi % 12 === 0) {
				ctx.strokeStyle = OCTAVE_LINE_COLOR;
				ctx.beginPath();
				ctx.moveTo(PIANO_KEY_WIDTH, y + pixelsPerSemitone);
				ctx.lineTo(width, y + pixelsPerSemitone);
				ctx.stroke();
			}

			// Row grid line
			ctx.strokeStyle = GRID_LINE_COLOR;
			ctx.beginPath();
			ctx.moveTo(PIANO_KEY_WIDTH, y);
			ctx.lineTo(width, y);
			ctx.stroke();
		}
	}

	// ── Vertical grid lines (beats, bars) ─────────────────
	const pxPerTick = 1 / ticksPerPixel;
	const tickStart = Math.floor(scrollX * ticksPerPixel);
	const tickEnd = Math.ceil((scrollX + gridWidth) * ticksPerPixel);
	const beatTicks = 480;
	const barTicks = beatTicks * 4;
	const sixteenthTicks = beatTicks / 4;

	for (let tick = Math.floor(tickStart / sixteenthTicks) * sixteenthTicks; tick <= tickEnd; tick += sixteenthTicks) {
		if (tick < 0) continue;
		const x = PIANO_KEY_WIDTH + tick * pxPerTick - scrollX;
		if (x < PIANO_KEY_WIDTH || x > width) continue;

		if (tick % barTicks === 0) {
			ctx.strokeStyle = BAR_LINE_COLOR;
		} else if (tick % beatTicks === 0) {
			ctx.strokeStyle = BEAT_LINE_COLOR;
		} else {
			ctx.strokeStyle = GRID_LINE_COLOR;
		}
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, height);
		ctx.stroke();
	}

	// ── Notes ─────────────────────────────────────────────
	for (const note of notes) {
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
		const w = note.duration * pxPerTick;
		const y = isScaleOnly
			? scaleDegreeToPixel(note.pitch, scrollY, pixelsPerSemitone, scaleNotes!)
			: totalHeight - (note.pitch + 1) * pixelsPerSemitone - scrollY;

		if (x + w < PIANO_KEY_WIDTH || x > width || y + pixelsPerSemitone < 0 || y > height) continue;

		const selected = selectedIds.has(note.id);
		const alpha = 0.5 + (note.velocity / 127) * 0.4;

		const noteEndTick = note.start + note.duration;
		const isActive = playheadTick >= 0 && playheadTick >= note.start && playheadTick < noteEndTick;

		// Note body
		if (isActive) {
			ctx.shadowColor = color;
			ctx.shadowBlur = 10;
			ctx.fillStyle = trackColorAlpha(trackIndex, 0.95);
			ctx.beginPath();
			ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
			ctx.fill();
			ctx.shadowBlur = 0;
		} else {
			ctx.fillStyle = trackColorAlpha(trackIndex, alpha);
			ctx.beginPath();
			ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
			ctx.fill();
		}

		// Selection border
		if (selected) {
			ctx.strokeStyle = "#ffffff";
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.roundRect(x, y + 1, w, pixelsPerSemitone - 2, 2);
			ctx.stroke();
			ctx.lineWidth = 1;
		}

		// Glide indicator
		if (note.glide) {
			ctx.fillStyle = "rgba(255,255,255,0.4)";
			ctx.beginPath();
			ctx.arc(x + w - 4, y + pixelsPerSemitone / 2, 2, 0, Math.PI * 2);
			ctx.fill();
		}

		// Note label (only if wide enough)
		if (w > 24) {
			ctx.fillStyle = "rgba(255,255,255,0.8)";
			ctx.font = "bold 8px system-ui";
			ctx.textBaseline = "middle";
			const label = `${NOTE_NAMES[note.pitch % 12]}${Math.floor(note.pitch / 12) - 1}`;
			ctx.fillText(label, x + 3, y + pixelsPerSemitone / 2);
		}
	}

	// ── Playhead ──────────────────────────────────────────
	if (playheadTick >= 0) {
		const px = PIANO_KEY_WIDTH + playheadTick * pxPerTick - scrollX;
		if (px >= PIANO_KEY_WIDTH && px <= width) {
			ctx.strokeStyle = PLAYHEAD_COLOR;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(px, 0);
			ctx.lineTo(px, height);
			ctx.stroke();
			ctx.lineWidth = 1;
		}
	}

	// ── Pattern boundary ──────────────────────────────────
	const patternEndX = PIANO_KEY_WIDTH + patternTicks * pxPerTick - scrollX;
	if (patternEndX >= PIANO_KEY_WIDTH && patternEndX <= width) {
		ctx.fillStyle = "rgba(0,0,0,0.3)";
		ctx.fillRect(patternEndX, 0, width - patternEndX, height);
		ctx.strokeStyle = "rgba(255,100,100,0.4)";
		ctx.beginPath();
		ctx.moveTo(patternEndX, 0);
		ctx.lineTo(patternEndX, height);
		ctx.stroke();
	}

	// ── Selection marquee ─────────────────────────────────
	if (marquee) {
		ctx.strokeStyle = "rgba(0,120,212,0.6)";
		ctx.fillStyle = "rgba(0,120,212,0.1)";
		ctx.setLineDash([4, 4]);
		const mx = Math.min(marquee.x1, marquee.x2);
		const my = Math.min(marquee.y1, marquee.y2);
		const mw = Math.abs(marquee.x2 - marquee.x1);
		const mh = Math.abs(marquee.y2 - marquee.y1);
		ctx.fillRect(mx, my, mw, mh);
		ctx.strokeRect(mx, my, mw, mh);
		ctx.setLineDash([]);
	}

	// ── Piano keys column ─────────────────────────────────
	ctx.fillStyle = "#111118";
	ctx.fillRect(0, 0, PIANO_KEY_WIDTH, height);

	if (isScaleOnly && scaleMidiList) {
		for (let i = 0; i < scaleMidiList.length; i++) {
			const midi = scaleMidiList[i];
			const y = totalHeight - (i + 1) * pixelsPerSemitone - scrollY;
			if (y + pixelsPerSemitone < 0 || y > height) continue;

			const black = isBlackKey(midi);
			const keyW = black ? PIANO_KEY_WIDTH * 0.65 : PIANO_KEY_WIDTH - 1;
			ctx.fillStyle = black ? "#444" : "#ddd";
			ctx.fillRect(0, y, keyW, pixelsPerSemitone - 1);

			// Scale-root indicator
			if (scaleNotes && midi % 12 === scaleNotes[0]) {
				ctx.fillStyle = "rgba(0,120,212,0.35)";
				ctx.fillRect(0, y, keyW, pixelsPerSemitone - 1);
			}

			// Pressed key highlight
			if (state.pressedKey === midi) {
				ctx.fillStyle = "rgba(0,120,212,0.5)";
				ctx.fillRect(0, y, keyW, pixelsPerSemitone - 1);
			}

			// Label
			if (midi % 12 === 0 || scaleMidiList.length <= 50) {
				ctx.fillStyle = black ? "#aaa" : "#333";
				ctx.font = "bold 8px system-ui";
				ctx.textBaseline = "middle";
				const label = `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
				ctx.fillText(label, 2, y + pixelsPerSemitone / 2);
			}
		}
	} else {
		for (let midi = 0; midi < TOTAL_SEMITONES; midi++) {
			const y = totalHeight - (midi + 1) * pixelsPerSemitone - scrollY;
			if (y + pixelsPerSemitone < 0 || y > height) continue;

			const black = isBlackKey(midi);
			const keyW = black ? PIANO_KEY_WIDTH * 0.65 : PIANO_KEY_WIDTH - 1;
			const inScale = scaleNotes ? scaleNotes.includes(midi % 12) : true;
			if (black) {
				ctx.fillStyle = inScale ? "#333" : "#1a1a1a";
			} else {
				ctx.fillStyle = inScale ? "#ddd" : "#888";
			}
			ctx.fillRect(0, y, keyW, pixelsPerSemitone - 1);

			// Scale-root indicator
			if (scaleNotes && midi % 12 === scaleNotes[0]) {
				ctx.fillStyle = "rgba(0,120,212,0.35)";
				ctx.fillRect(0, y, keyW, pixelsPerSemitone - 1);
			}

			// Pressed key highlight
			if (state.pressedKey === midi) {
				ctx.fillStyle = "rgba(0,120,212,0.5)";
				ctx.fillRect(0, y, keyW, pixelsPerSemitone - 1);
			}

			// Label C notes
			if (midi % 12 === 0) {
				ctx.fillStyle = black ? "#888" : "#333";
				ctx.font = "bold 8px system-ui";
				ctx.textBaseline = "middle";
				ctx.fillText(`C${Math.floor(midi / 12) - 1}`, PIANO_KEY_WIDTH - 20, y + pixelsPerSemitone / 2);
			}
		}
	}

}

// ── Hit-testing helpers ───────────────────────────────────

export function pixelToTick(px: number, scrollX: number, ticksPerPixel: number): number {
	return (px - PIANO_KEY_WIDTH + scrollX) * ticksPerPixel;
}

export function pixelToMidi(py: number, scrollY: number, pixelsPerSemitone: number): number {
	return TOTAL_SEMITONES - 1 - Math.floor((py + scrollY) / pixelsPerSemitone);
}

export function noteEdgeAt(
	px: number, py: number, notes: PianoNote[],
	scrollX: number, scrollY: number,
	ticksPerPixel: number, pixelsPerSemitone: number,
	scaleNotes?: number[] | null,
	scaleViewMode?: "full" | "scale-only",
): { note: PianoNote; edge: "left" | "right" | "body" } | null {
	const pxPerTick = 1 / ticksPerPixel;
	const isScaleOnly = scaleViewMode === "scale-only" && scaleNotes != null && scaleNotes.length > 0;
	const totalHeight = isScaleOnly
		? buildScaleMidiList(scaleNotes!).length * pixelsPerSemitone
		: TOTAL_SEMITONES * pixelsPerSemitone;

	for (let i = notes.length - 1; i >= 0; i--) {
		const note = notes[i];
		const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
		const w = note.duration * pxPerTick;
		const y = isScaleOnly
			? scaleDegreeToPixel(note.pitch, scrollY, pixelsPerSemitone, scaleNotes!)
			: totalHeight - (note.pitch + 1) * pixelsPerSemitone - scrollY;

		if (px >= x && px <= x + w && py >= y && py <= y + pixelsPerSemitone) {
			const edgeThreshold = Math.min(6, w * 0.25);
			if (px - x < edgeThreshold) return { note, edge: "left" };
			if (x + w - px < edgeThreshold) return { note, edge: "right" };
			return { note, edge: "body" };
		}
	}
	return null;
}

export { PIANO_KEY_WIDTH };
