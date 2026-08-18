import type { AiRequest } from "../ai/types";
import { AI_CREDIT_COSTS } from "../ai/types";
import type { PianoNote, BeatPattern } from "../../hooks/useBeatLab";
import type { ArrangementBlock } from "../../hooks/useArrangement";
import { ticksPerStep } from "../audio/ticks";

// ── Context Shapes ────────────────────────────────────────

export interface BeatLabAiContext {
	bpm: number;
	swing: number;
	kitIndex: number;
	stepCount: 16 | 32 | 64;
	currentGrid: number[][];
	noteGrid: number[][];
	scale?: { root: number; name: string };
	genre?: string;
}

// ── Response Schemas (validated on main process) ──────────

export interface PatternResponse {
	grid: number[][];
	description: string;
}

export interface MelodyResponse {
	trackIndex: number;
	notes: { pitch: number; start: number; duration: number; velocity: number }[];
	description: string;
}

export interface ChordResponse {
	chords: { name: string; numeral: string; pitches: number[]; bar: number }[];
	progression: string;
	description: string;
}

export interface ArrangementResponse {
	sections: {
		name: string;
		type: "intro" | "verse" | "chorus" | "bridge" | "drop" | "outro" | "break";
		patternName: string;
		bars: number;
	}[];
	description: string;
}

export interface RemixResponse {
	grid: number[][];
	noteGrid: number[][];
	description: string;
}

// ── Request Builders ──────────────────────────────────────

const KIT_NAMES = ["808", "Trap", "Lo-Fi", "Acoustic", "Electronic"];
const TRACK_NAMES = [
	"Kick", "Snare", "Hi-Hat", "Clap",
	"Perc 1", "Perc 2", "Perc 3", "Perc 4",
	"Bass", "Lead", "Pad", "FX",
	"Vocal", "Stab", "Arp", "Fill",
];

function formatContext(ctx: BeatLabAiContext): string {
	const lines = [
		`BPM: ${ctx.bpm}`,
		`Swing: ${ctx.swing}%`,
		`Kit: ${KIT_NAMES[ctx.kitIndex] ?? "808"}`,
		`Steps: ${ctx.stepCount}`,
	];
	if (ctx.scale) {
		lines.push(`Key: ${ctx.scale.root} ${ctx.scale.name}`);
	}
	if (ctx.genre) {
		lines.push(`Genre: ${ctx.genre}`);
	}
	return lines.join("\n");
}

function formatActiveTracksSnapshot(grid: number[][], stepCount: number): string {
	const active: string[] = [];
	for (let t = 0; t < grid.length; t++) {
		const row = grid[t];
		if (!row || !row.some((v) => v > 0)) continue;
		const hits = row.slice(0, stepCount).map((v, s) => v > 0 ? s : -1).filter((s) => s >= 0);
		active.push(`  ${TRACK_NAMES[t]}: steps [${hits.join(",")}]`);
	}
	return active.length > 0 ? `Active tracks:\n${active.join("\n")}` : "Pattern is empty.";
}

export function buildGeneratePatternRequest(
	ctx: BeatLabAiContext,
	prompt: string,
): AiRequest {
	const systemContext = [
		"You are a drum pattern generator for a step sequencer.",
		`The sequencer has ${ctx.stepCount} steps across 16 tracks.`,
		"Tracks 0-7 are drums: Kick, Snare, Hi-Hat, Clap, Perc1, Perc2, Perc3, Perc4.",
		"Tracks 8-15 are melodic: Bass, Lead, Pad, FX, Vocal, Stab, Arp, Fill.",
		"Each cell is a velocity value 0-127 (0 = off, 60-127 = typical hit range).",
		"",
		formatContext(ctx),
		"",
		formatActiveTracksSnapshot(ctx.currentGrid, ctx.stepCount),
	].join("\n");

	return {
		module: "beat-lab",
		action: "generate_pattern",
		context: {
			systemPrompt: systemContext,
			stepCount: ctx.stepCount,
			trackCount: 16,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["beat-lab:generate_pattern"],
	};
}

export function buildGenerateMelodyRequest(
	ctx: BeatLabAiContext,
	prompt: string,
	targetTrack: number,
): AiRequest {
	const tps = ticksPerStep(ctx.stepCount);
	const totalTicks = ctx.stepCount * tps;

	const systemContext = [
		"You are a melody generator for a music production DAW.",
		`Generate MIDI notes for track ${targetTrack} (${TRACK_NAMES[targetTrack]}).`,
		`Time resolution: ${tps} ticks per step, ${ctx.stepCount} steps total = ${totalTicks} total ticks.`,
		"Notes must have pitch (MIDI 0-127), start (tick position), duration (ticks), velocity (0-127).",
		`Typical range for ${TRACK_NAMES[targetTrack]}: ${getTrackRange(targetTrack)}.`,
		"",
		formatContext(ctx),
		"",
		formatActiveTracksSnapshot(ctx.currentGrid, ctx.stepCount),
	].join("\n");

	return {
		module: "beat-lab",
		action: "generate_melody",
		context: {
			systemPrompt: systemContext,
			targetTrack,
			ticksPerStep: tps,
			totalTicks,
			stepCount: ctx.stepCount,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["beat-lab:generate_melody"],
	};
}

export function buildSuggestChordsRequest(
	ctx: BeatLabAiContext,
	prompt: string,
): AiRequest {
	const systemContext = [
		"You are a chord progression generator for a music production DAW.",
		"Suggest a chord progression that fits the current beat.",
		"Return chords with name, roman numeral, MIDI pitches (as pitch classes 0-11), and bar placement.",
		"Assume 4 bars of progression by default unless specified otherwise.",
		"",
		formatContext(ctx),
		"",
		formatActiveTracksSnapshot(ctx.currentGrid, ctx.stepCount),
	].join("\n");

	return {
		module: "beat-lab",
		action: "suggest_chords",
		context: { systemPrompt: systemContext },
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["beat-lab:suggest_chords"],
	};
}

export function buildGenerateArrangementRequest(
	ctx: BeatLabAiContext,
	prompt: string,
	patterns: BeatPattern[],
): AiRequest {
	const patternNames = patterns.map((p) => p.name);

	const systemContext = [
		"You are a song arrangement generator for a music production DAW.",
		"Create a section-based arrangement using the available patterns.",
		`Available patterns: ${patternNames.map((n, i) => `"${n}" (index ${i})`).join(", ")}`,
		"Section types: intro, verse, chorus, bridge, drop, outro, break.",
		"Each section references a pattern name and has a bar count (1-16 typical).",
		"A full arrangement is usually 16-64 bars total.",
		"",
		formatContext(ctx),
	].join("\n");

	return {
		module: "beat-lab",
		action: "generate_arrangement",
		context: {
			systemPrompt: systemContext,
			patternNames,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["beat-lab:generate_arrangement"],
	};
}

export function buildRemixSectionRequest(
	ctx: BeatLabAiContext,
	prompt: string,
): AiRequest {
	const systemContext = [
		"You are a beat remixer for a step sequencer.",
		"Take the current pattern and remix it based on the user's instruction.",
		`The sequencer has ${ctx.stepCount} steps across 16 tracks.`,
		"Return a modified grid (velocity array) and noteGrid (MIDI note array).",
		"Preserve the overall feel but apply the requested transformation.",
		"",
		formatContext(ctx),
		"",
		formatActiveTracksSnapshot(ctx.currentGrid, ctx.stepCount),
	].join("\n");

	return {
		module: "beat-lab",
		action: "remix_section",
		context: {
			systemPrompt: systemContext,
			currentGrid: ctx.currentGrid,
			noteGrid: ctx.noteGrid,
			stepCount: ctx.stepCount,
		},
		prompt,
		estimatedCredits: AI_CREDIT_COSTS["beat-lab:remix_section"],
	};
}

// ── Response Parsers ──────────────────────────────────────

export function parsePatternResponse(data: unknown): PatternResponse | null {
	if (!data || typeof data !== "object") return null;
	const d = data as Record<string, unknown>;
	if (!Array.isArray(d.grid)) return null;

	const grid = d.grid as number[][];
	if (grid.length !== 16) return null;
	for (const row of grid) {
		if (!Array.isArray(row)) return null;
		for (let i = 0; i < row.length; i++) {
			row[i] = clampVelocity(row[i]);
		}
	}

	return {
		grid,
		description: typeof d.description === "string" ? d.description : "",
	};
}

export function parseMelodyResponse(data: unknown, stepCount: 16 | 32 | 64): MelodyResponse | null {
	if (!data || typeof data !== "object") return null;
	const d = data as Record<string, unknown>;

	const trackIndex = typeof d.trackIndex === "number" ? d.trackIndex : 9;
	const rawNotes = Array.isArray(d.notes) ? d.notes : [];
	const tps = ticksPerStep(stepCount);
	const maxTick = stepCount * tps;

	const notes: MelodyResponse["notes"] = [];
	for (const n of rawNotes) {
		if (!n || typeof n !== "object") continue;
		const note = n as Record<string, unknown>;
		const pitch = clampMidi(Number(note.pitch) || 60);
		const start = Math.max(0, Math.min(maxTick - tps, Math.round(Number(note.start) || 0)));
		const duration = Math.max(tps / 4, Math.min(maxTick - start, Math.round(Number(note.duration) || tps)));
		const velocity = clampVelocity(Number(note.velocity) || 80);
		notes.push({ pitch, start, duration, velocity });
	}

	return {
		trackIndex,
		notes,
		description: typeof d.description === "string" ? d.description : "",
	};
}

export function parseChordResponse(data: unknown): ChordResponse | null {
	if (!data || typeof data !== "object") return null;
	const d = data as Record<string, unknown>;
	if (!Array.isArray(d.chords)) return null;

	const chords: ChordResponse["chords"] = [];
	for (const c of d.chords) {
		if (!c || typeof c !== "object") continue;
		const chord = c as Record<string, unknown>;
		chords.push({
			name: String(chord.name ?? ""),
			numeral: String(chord.numeral ?? ""),
			pitches: Array.isArray(chord.pitches) ? (chord.pitches as number[]).map((p) => Math.abs(p) % 12) : [],
			bar: typeof chord.bar === "number" ? chord.bar : 0,
		});
	}

	return {
		chords,
		progression: typeof d.progression === "string" ? d.progression : chords.map((c) => c.name).join(" → "),
		description: typeof d.description === "string" ? d.description : "",
	};
}

export function parseArrangementResponse(data: unknown): ArrangementResponse | null {
	if (!data || typeof data !== "object") return null;
	const d = data as Record<string, unknown>;
	if (!Array.isArray(d.sections)) return null;

	const validTypes = new Set(["intro", "verse", "chorus", "bridge", "drop", "outro", "break"]);
	const sections: ArrangementResponse["sections"] = [];

	for (const s of d.sections) {
		if (!s || typeof s !== "object") continue;
		const sec = s as Record<string, unknown>;
		const type = String(sec.type ?? "verse");
		sections.push({
			name: String(sec.name ?? type),
			type: validTypes.has(type) ? type as ArrangementResponse["sections"][number]["type"] : "verse",
			patternName: String(sec.patternName ?? "Pattern 1"),
			bars: Math.max(1, Math.min(64, Math.round(Number(sec.bars) || 4))),
		});
	}

	return {
		sections,
		description: typeof d.description === "string" ? d.description : "",
	};
}

export function parseRemixResponse(data: unknown, stepCount: number): RemixResponse | null {
	if (!data || typeof data !== "object") return null;
	const d = data as Record<string, unknown>;
	if (!Array.isArray(d.grid)) return null;

	const grid = (d.grid as number[][]).map((row) => {
		if (!Array.isArray(row)) return new Array(stepCount).fill(0);
		return row.slice(0, stepCount).map((v) => clampVelocity(v));
	});
	while (grid.length < 16) grid.push(new Array(stepCount).fill(0));

	const noteGrid = Array.isArray(d.noteGrid)
		? (d.noteGrid as number[][]).map((row) => {
			if (!Array.isArray(row)) return new Array(stepCount).fill(60);
			return row.slice(0, stepCount).map((v) => clampMidi(v));
		})
		: grid.map(() => new Array(stepCount).fill(60));
	while (noteGrid.length < 16) noteGrid.push(new Array(stepCount).fill(60));

	return {
		grid: grid.slice(0, 16),
		noteGrid: noteGrid.slice(0, 16),
		description: typeof d.description === "string" ? d.description : "",
	};
}

// ── Helpers ───────────────────────────────────────────────

function clampVelocity(v: unknown): number {
	const n = Number(v) || 0;
	return Math.max(0, Math.min(127, Math.round(n)));
}

function clampMidi(v: unknown): number {
	const n = Number(v) || 60;
	return Math.max(0, Math.min(127, Math.round(n)));
}

function getTrackRange(track: number): string {
	const ranges: Record<number, string> = {
		8: "C1-C3 (MIDI 24-48, bass)",
		9: "C3-C6 (MIDI 48-84, lead)",
		10: "C2-C5 (MIDI 36-72, pad)",
		11: "C2-C6 (MIDI 36-84, FX)",
		12: "C3-C5 (MIDI 48-72, vocal)",
		13: "C3-C5 (MIDI 48-72, stab)",
		14: "C4-C6 (MIDI 60-84, arp)",
		15: "C2-C5 (MIDI 36-72, fill)",
	};
	return ranges[track] ?? "C3-C5 (MIDI 48-72)";
}

// ── Melody → PianoNote converter ──────────────────────────

export function melodyToPianoNotes(melody: MelodyResponse): PianoNote[] {
	return melody.notes.map((n) => ({
		id: crypto.randomUUID(),
		pitch: n.pitch,
		start: n.start,
		duration: n.duration,
		velocity: n.velocity,
	}));
}

// ── Arrangement → Blocks converter ────────────────────────

export function arrangementToBlocks(
	arrangement: ArrangementResponse,
	patterns: BeatPattern[],
): ArrangementBlock[] {
	return arrangement.sections.map((sec) => {
		const pattern = patterns.find((p) => p.name === sec.patternName) ?? patterns[0];
		return {
			id: `blk-ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
			patternId: pattern?.id ?? "",
			patternName: sec.patternName,
			bars: sec.bars,
			section: sec.name,
			sectionType: sec.type,
		};
	});
}
