import { describe, it, expect } from "vitest";
import {
	buildGeneratePatternRequest,
	buildGenerateMelodyRequest,
	buildSuggestChordsRequest,
	buildGenerateArrangementRequest,
	buildRemixSectionRequest,
	parsePatternResponse,
	parseMelodyResponse,
	parseChordResponse,
	parseArrangementResponse,
	parseRemixResponse,
	melodyToPianoNotes,
	arrangementToBlocks,
	type BeatLabAiContext,
} from "./aiActions";

const baseContext: BeatLabAiContext = {
	bpm: 128,
	swing: 50,
	kitIndex: 0,
	stepCount: 16,
	currentGrid: Array.from({ length: 16 }, () => new Array(16).fill(0)),
	noteGrid: Array.from({ length: 16 }, () => new Array(16).fill(60)),
};

// ── Request Builders ──────────────────────────────────────

describe("buildGeneratePatternRequest", () => {
	it("builds a valid AiRequest with correct module and action", () => {
		const req = buildGeneratePatternRequest(baseContext, "trap beat");
		expect(req.module).toBe("beat-lab");
		expect(req.action).toBe("generate_pattern");
		expect(req.prompt).toBe("trap beat");
		expect(req.estimatedCredits).toBe(2);
		expect(req.context.stepCount).toBe(16);
		expect(req.context.trackCount).toBe(16);
		expect(typeof req.context.systemPrompt).toBe("string");
	});

	it("includes BPM and kit in system prompt", () => {
		const req = buildGeneratePatternRequest(baseContext, "test");
		const sys = req.context.systemPrompt as string;
		expect(sys).toContain("BPM: 128");
		expect(sys).toContain("Kit: 808");
	});
});

describe("buildGenerateMelodyRequest", () => {
	it("builds melody request for specified track", () => {
		const req = buildGenerateMelodyRequest(baseContext, "dark arp", 14);
		expect(req.action).toBe("generate_melody");
		expect(req.context.targetTrack).toBe(14);
		expect(req.context.ticksPerStep).toBe(120);
		expect(req.context.totalTicks).toBe(1920);
		expect(req.estimatedCredits).toBe(1);
	});
});

describe("buildSuggestChordsRequest", () => {
	it("builds chord request", () => {
		const req = buildSuggestChordsRequest(baseContext, "emotional progression");
		expect(req.action).toBe("suggest_chords");
		expect(req.estimatedCredits).toBe(1);
	});
});

describe("buildGenerateArrangementRequest", () => {
	it("includes pattern names in context", () => {
		const patterns = [
			{ id: "p1", name: "Verse", steps: 16 as const, grid: [], noteGrid: [], pianoNotes: [] },
			{ id: "p2", name: "Drop", steps: 16 as const, grid: [], noteGrid: [], pianoNotes: [] },
		];
		const req = buildGenerateArrangementRequest(baseContext, "EDM structure", patterns);
		expect(req.action).toBe("generate_arrangement");
		expect(req.context.patternNames).toEqual(["Verse", "Drop"]);
		expect(req.estimatedCredits).toBe(3);
	});
});

describe("buildRemixSectionRequest", () => {
	it("passes current grid in context", () => {
		const req = buildRemixSectionRequest(baseContext, "syncopate");
		expect(req.action).toBe("remix_section");
		expect(req.context.currentGrid).toBe(baseContext.currentGrid);
		expect(req.estimatedCredits).toBe(2);
	});
});

// ── Response Parsers ──────────────────────────────────────

describe("parsePatternResponse", () => {
	it("parses a valid 16-track grid", () => {
		const data = {
			grid: Array.from({ length: 16 }, (_, t) =>
				Array.from({ length: 16 }, (_, s) => t === 0 && s % 4 === 0 ? 100 : 0),
			),
			description: "Four on the floor kick",
		};
		const result = parsePatternResponse(data);
		expect(result).not.toBeNull();
		expect(result!.grid.length).toBe(16);
		expect(result!.grid[0][0]).toBe(100);
		expect(result!.grid[0][1]).toBe(0);
		expect(result!.description).toBe("Four on the floor kick");
	});

	it("clamps velocities to 0-127", () => {
		const data = {
			grid: Array.from({ length: 16 }, () =>
				Array.from({ length: 16 }, () => 200),
			),
			description: "",
		};
		const result = parsePatternResponse(data);
		expect(result!.grid[0][0]).toBe(127);
	});

	it("rejects invalid grid (wrong track count)", () => {
		const data = { grid: [[100, 0]], description: "" };
		expect(parsePatternResponse(data)).toBeNull();
	});

	it("rejects null/undefined", () => {
		expect(parsePatternResponse(null)).toBeNull();
		expect(parsePatternResponse(undefined)).toBeNull();
	});
});

describe("parseMelodyResponse", () => {
	it("parses valid melody notes", () => {
		const data = {
			trackIndex: 9,
			notes: [
				{ pitch: 60, start: 0, duration: 120, velocity: 80 },
				{ pitch: 64, start: 120, duration: 60, velocity: 90 },
			],
			description: "Simple melody",
		};
		const result = parseMelodyResponse(data, 16);
		expect(result).not.toBeNull();
		expect(result!.trackIndex).toBe(9);
		expect(result!.notes.length).toBe(2);
		expect(result!.notes[0].pitch).toBe(60);
	});

	it("clamps notes within valid range", () => {
		const data = {
			trackIndex: 9,
			notes: [{ pitch: 200, start: -10, duration: 999999, velocity: 300 }],
			description: "",
		};
		const result = parseMelodyResponse(data, 16);
		expect(result!.notes[0].pitch).toBe(127);
		expect(result!.notes[0].start).toBe(0);
		expect(result!.notes[0].velocity).toBe(127);
	});
});

describe("parseChordResponse", () => {
	it("parses valid chord progression", () => {
		const data = {
			chords: [
				{ name: "Cm", numeral: "i", pitches: [0, 3, 7], bar: 0 },
				{ name: "Ab", numeral: "VI", pitches: [8, 0, 3], bar: 1 },
			],
			progression: "Cm → Ab",
			description: "Minor progression",
		};
		const result = parseChordResponse(data);
		expect(result).not.toBeNull();
		expect(result!.chords.length).toBe(2);
		expect(result!.chords[0].name).toBe("Cm");
		expect(result!.progression).toBe("Cm → Ab");
	});

	it("wraps pitch classes to 0-11", () => {
		const data = {
			chords: [{ name: "C", numeral: "I", pitches: [12, 16, 19], bar: 0 }],
			progression: "C",
			description: "",
		};
		const result = parseChordResponse(data);
		expect(result!.chords[0].pitches).toEqual([0, 4, 7]);
	});
});

describe("parseArrangementResponse", () => {
	it("parses valid arrangement sections", () => {
		const data = {
			sections: [
				{ name: "Intro", type: "intro", patternName: "Pattern 1", bars: 4 },
				{ name: "Verse A", type: "verse", patternName: "Pattern 1", bars: 8 },
				{ name: "Drop", type: "drop", patternName: "Pattern 2", bars: 8 },
			],
			description: "Basic EDM structure",
		};
		const result = parseArrangementResponse(data);
		expect(result).not.toBeNull();
		expect(result!.sections.length).toBe(3);
		expect(result!.sections[0].type).toBe("intro");
		expect(result!.sections[2].bars).toBe(8);
	});

	it("defaults invalid section type to verse", () => {
		const data = {
			sections: [{ name: "X", type: "invalid_type", patternName: "P1", bars: 4 }],
			description: "",
		};
		const result = parseArrangementResponse(data);
		expect(result!.sections[0].type).toBe("verse");
	});

	it("clamps bars to 1-64", () => {
		const data = {
			sections: [{ name: "X", type: "verse", patternName: "P1", bars: 200 }],
			description: "",
		};
		const result = parseArrangementResponse(data);
		expect(result!.sections[0].bars).toBe(64);
	});
});

describe("parseRemixResponse", () => {
	it("parses grid and noteGrid", () => {
		const grid = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => 80));
		const noteGrid = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => 48));
		const data = { grid, noteGrid, description: "Remixed" };
		const result = parseRemixResponse(data, 16);
		expect(result).not.toBeNull();
		expect(result!.grid.length).toBe(16);
		expect(result!.noteGrid.length).toBe(16);
		expect(result!.grid[0][0]).toBe(80);
		expect(result!.noteGrid[0][0]).toBe(48);
	});

	it("pads short arrays to 16 tracks", () => {
		const data = { grid: [[100, 0, 0]], noteGrid: [], description: "" };
		const result = parseRemixResponse(data, 16);
		expect(result!.grid.length).toBe(16);
		expect(result!.noteGrid.length).toBe(16);
	});
});

// ── Converters ────────────────────────────────────────────

describe("melodyToPianoNotes", () => {
	it("converts melody response to PianoNote array", () => {
		const melody = {
			trackIndex: 9,
			notes: [
				{ pitch: 60, start: 0, duration: 120, velocity: 80 },
				{ pitch: 64, start: 120, duration: 60, velocity: 90 },
			],
			description: "",
		};
		const pianoNotes = melodyToPianoNotes(melody);
		expect(pianoNotes.length).toBe(2);
		expect(pianoNotes[0].pitch).toBe(60);
		expect(pianoNotes[0].id).toBeTruthy();
		expect(pianoNotes[1].velocity).toBe(90);
	});
});

describe("arrangementToBlocks", () => {
	it("converts arrangement response to blocks", () => {
		const arrangement = {
			sections: [
				{ name: "Intro", type: "intro" as const, patternName: "Verse", bars: 4 },
				{ name: "Drop", type: "drop" as const, patternName: "Drop", bars: 8 },
			],
			description: "",
		};
		const patterns = [
			{ id: "p1", name: "Verse", steps: 16 as const, grid: [], noteGrid: [], pianoNotes: [] },
			{ id: "p2", name: "Drop", steps: 16 as const, grid: [], noteGrid: [], pianoNotes: [] },
		];
		const blocks = arrangementToBlocks(arrangement, patterns);
		expect(blocks.length).toBe(2);
		expect(blocks[0].patternId).toBe("p1");
		expect(blocks[0].section).toBe("Intro");
		expect(blocks[0].sectionType).toBe("intro");
		expect(blocks[1].patternId).toBe("p2");
		expect(blocks[1].bars).toBe(8);
	});

	it("falls back to first pattern when name not found", () => {
		const arrangement = {
			sections: [{ name: "X", type: "verse" as const, patternName: "NonExistent", bars: 4 }],
			description: "",
		};
		const patterns = [
			{ id: "p1", name: "Pattern 1", steps: 16 as const, grid: [], noteGrid: [], pianoNotes: [] },
		];
		const blocks = arrangementToBlocks(arrangement, patterns);
		expect(blocks[0].patternId).toBe("p1");
	});
});
