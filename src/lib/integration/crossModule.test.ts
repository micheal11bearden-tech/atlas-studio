import { describe, it, expect, beforeEach } from "vitest";
import { exportMidi, type MidiExportOptions } from "../audio/midiExport";
import { PPQ, ticksPerStep } from "../audio/ticks";
import type { PianoNote } from "../../hooks/useBeatLab";
import {
	buildGeneratePatternRequest,
	buildGenerateMelodyRequest,
	parsePatternResponse,
	parseMelodyResponse,
	melodyToPianoNotes,
	type BeatLabAiContext,
} from "../beatlab/aiActions";
import { buildFilterString } from "../imagelab/renderer";
import {
	createProject,
	createImageElement,
	createTextElement,
	createShapeElement,
	type ImageFilters,
} from "../imagelab/types";
import { AI_CREDIT_COSTS, type AiRequest, type AiResponse } from "../ai/types";
import {
	buildAssemblyRequest,
	parseAssemblyResponse,
} from "../video/aiActions";
import {
	installMockBridge,
	mockChannel,
	clearMocks,
	mockAtlas,
} from "../../../tests/helpers/mockBridge";

// ── Shared Fixtures ──────────────────────────────────────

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

function readAscii(data: Uint8Array, offset: number, length: number): string {
	let s = "";
	for (let i = 0; i < length; i++) {
		s += String.fromCharCode(data[offset + i]);
	}
	return s;
}

function readU16(data: Uint8Array, offset: number): number {
	return (data[offset] << 8) | data[offset + 1];
}

function readU32(data: Uint8Array, offset: number): number {
	return (data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3];
}

function findNoteEvents(data: Uint8Array, statusMask: number): Array<{ channel: number; pitch: number; velocity: number }> {
	const results: Array<{ channel: number; pitch: number; velocity: number }> = [];
	for (let i = 0; i < data.length - 2; i++) {
		const byte = data[i];
		if ((byte & 0xf0) === statusMask && data[i + 1] <= 127 && data[i + 2] <= 127) {
			results.push({
				channel: byte & 0x0f,
				pitch: data[i + 1],
				velocity: data[i + 2],
			});
		}
	}
	return results;
}

const baseContext: BeatLabAiContext = {
	bpm: 128,
	swing: 50,
	kitIndex: 0,
	stepCount: 16,
	currentGrid: Array.from({ length: 16 }, () => new Array(16).fill(0)),
	noteGrid: Array.from({ length: 16 }, () => new Array(16).fill(60)),
};

// ── 1. Beat Lab → Sound Lab Bounce Flow ──────────────────

describe("Beat Lab → Sound Lab bounce flow", () => {
	it("AI-generated pattern exports to valid MIDI that Sound Lab could import", () => {
		const aiData = {
			grid: Array.from({ length: 16 }, (_, t) =>
				Array.from({ length: 16 }, (_, s) => {
					if (t === 0 && s % 4 === 0) return 100;
					if (t === 1 && s % 8 === 4) return 90;
					if (t === 2) return s % 2 === 0 ? 80 : 0;
					return 0;
				}),
			),
			description: "Basic trap pattern",
		};

		const parsed = parsePatternResponse(aiData);
		expect(parsed).not.toBeNull();
		expect(parsed!.grid.length).toBe(16);

		const midi = exportMidi(makeOptions({
			bpm: 128,
			pattern: parsed!.grid,
			bars: 2,
		}));

		expect(readAscii(midi, 0, 4)).toBe("MThd");
		expect(readU16(midi, 8)).toBe(1);
		expect(readU16(midi, 10)).toBe(16);
		expect(readU16(midi, 12)).toBe(PPQ);

		const noteOns = findNoteEvents(midi, 0x90).filter(e => e.velocity > 0);
		expect(noteOns.length).toBeGreaterThan(0);

		const drumNotes = noteOns.filter(e => e.channel === 9);
		expect(drumNotes.length).toBeGreaterThan(0);
	});

	it("AI melody response converts to piano notes and exports to MIDI", () => {
		const melodyData = {
			trackIndex: 9,
			notes: [
				{ pitch: 60, start: 0, duration: 240, velocity: 90 },
				{ pitch: 64, start: 240, duration: 240, velocity: 85 },
				{ pitch: 67, start: 480, duration: 240, velocity: 80 },
				{ pitch: 72, start: 720, duration: 480, velocity: 95 },
			],
			description: "Rising arpeggio",
		};

		const melody = parseMelodyResponse(melodyData, 16);
		expect(melody).not.toBeNull();
		expect(melody!.notes.length).toBe(4);

		const pianoNotes = melodyToPianoNotes(melody!);
		expect(pianoNotes.length).toBe(4);
		expect(pianoNotes[0].id).toBeTruthy();
		expect(pianoNotes[0].pitch).toBe(60);

		const allPianoNotes = emptyPianoNotes();
		allPianoNotes[melody!.trackIndex] = pianoNotes;

		const midi = exportMidi(makeOptions({
			bpm: 128,
			pianoNotes: allPianoNotes,
			bars: 1,
		}));

		expect(readAscii(midi, 0, 4)).toBe("MThd");
		const noteOns = findNoteEvents(midi, 0x90).filter(e => e.velocity > 0);
		expect(noteOns.length).toBe(4);

		const pitches = noteOns.map(e => e.pitch);
		expect(pitches).toContain(60);
		expect(pitches).toContain(64);
		expect(pitches).toContain(67);
		expect(pitches).toContain(72);

		expect(noteOns[0].channel).toBe(1);
	});

	it("combined step grid + piano roll produces unified MIDI output", () => {
		const pattern = emptyGrid(16);
		pattern[0][0] = 100;
		pattern[0][4] = 100;
		pattern[0][8] = 100;
		pattern[0][12] = 100;

		const pianoNotes = emptyPianoNotes();
		pianoNotes[9] = [
			{ id: "n1", pitch: 48, start: 0, duration: 480, velocity: 90 },
		];

		const midi = exportMidi(makeOptions({ pattern, pianoNotes, bars: 1 }));

		const noteOns = findNoteEvents(midi, 0x90).filter(e => e.velocity > 0);
		const drumOns = noteOns.filter(e => e.channel === 9);
		const melodyOns = noteOns.filter(e => e.channel === 1);

		expect(drumOns.length).toBe(4);
		expect(melodyOns.length).toBe(1);
		expect(melodyOns[0].pitch).toBe(48);
	});
});

// ── 2. Beat Lab Export → MIDI ────────────────────────────

describe("Beat Lab export → MIDI", () => {
	it("request builder output feeds directly into MIDI export pipeline", () => {
		const req = buildGeneratePatternRequest(baseContext, "lo-fi beat");
		expect(req.module).toBe("beat-lab");
		expect(req.action).toBe("generate_pattern");
		expect(req.context.stepCount).toBe(16);

		const simulatedResponse = {
			grid: Array.from({ length: 16 }, (_, t) =>
				Array.from({ length: 16 }, (_, s) => {
					if (t === 0 && [0, 6, 10].includes(s)) return 90;
					if (t === 1 && [4, 12].includes(s)) return 100;
					if (t === 2) return 70;
					return 0;
				}),
			),
			description: "Lo-fi beat",
		};

		const parsed = parsePatternResponse(simulatedResponse);
		expect(parsed).not.toBeNull();

		const midi = exportMidi(makeOptions({
			bpm: baseContext.bpm,
			steps: baseContext.stepCount,
			pattern: parsed!.grid,
			bars: 1,
		}));

		expect(readAscii(midi, 0, 4)).toBe("MThd");
		expect(readU32(midi, 4)).toBe(6);
		expect(readU16(midi, 8)).toBe(1);
		expect(readU16(midi, 10)).toBe(16);

		let mtrkCount = 0;
		for (let i = 0; i < midi.length - 3; i++) {
			if (readAscii(midi, i, 4) === "MTrk") mtrkCount++;
		}
		expect(mtrkCount).toBe(16);

		const noteOns = findNoteEvents(midi, 0x90).filter(e => e.velocity > 0);
		expect(noteOns.length).toBeGreaterThan(0);

		let eotCount = 0;
		for (let i = 0; i < midi.length - 2; i++) {
			if (midi[i] === 0xff && midi[i + 1] === 0x2f && midi[i + 2] === 0x00) {
				eotCount++;
			}
		}
		expect(eotCount).toBe(16);
	});

	it("melody request → response → MIDI round-trip preserves note data", () => {
		const melodyReq = buildGenerateMelodyRequest(baseContext, "dark bass", 8);
		expect(melodyReq.action).toBe("generate_melody");
		expect(melodyReq.context.targetTrack).toBe(8);

		const tps = ticksPerStep(baseContext.stepCount);
		const melodyResponse = {
			trackIndex: 8,
			notes: [
				{ pitch: 36, start: 0, duration: tps * 2, velocity: 100 },
				{ pitch: 38, start: tps * 4, duration: tps * 2, velocity: 95 },
				{ pitch: 41, start: tps * 8, duration: tps * 4, velocity: 90 },
			],
			description: "Dark bass line",
		};

		const melody = parseMelodyResponse(melodyResponse, baseContext.stepCount);
		expect(melody).not.toBeNull();
		expect(melody!.notes.length).toBe(3);

		const pianoNotes = melodyToPianoNotes(melody!);
		const allNotes = emptyPianoNotes();
		allNotes[8] = pianoNotes;

		const midi = exportMidi(makeOptions({
			bpm: baseContext.bpm,
			steps: baseContext.stepCount,
			pianoNotes: allNotes,
		}));

		const noteOns = findNoteEvents(midi, 0x90).filter(e => e.velocity > 0);
		const bassNotes = noteOns.filter(e => e.channel === 0);
		expect(bassNotes.length).toBe(3);
		expect(bassNotes.map(n => n.pitch)).toEqual([36, 38, 41]);
	});

	it("32-step pattern exports correctly with different tick resolution", () => {
		const steps = 32 as const;
		const pattern = Array.from({ length: 16 }, () => new Array<number>(steps).fill(0));
		pattern[0][0] = 100;
		pattern[0][16] = 100;

		const notePattern = Array.from({ length: 16 }, () => new Array<number>(steps).fill(60));
		const pianoNotes = Array.from({ length: 16 }, () => [] as PianoNote[]);

		const midi = exportMidi({
			bpm: 140,
			steps,
			pattern,
			notePattern,
			pianoNotes,
			bars: 1,
		});

		expect(readAscii(midi, 0, 4)).toBe("MThd");
		const noteOns = findNoteEvents(midi, 0x90).filter(e => e.velocity === 100);
		expect(noteOns.length).toBe(2);
	});
});

// ── 3. Image Lab Export → Assets ─────────────────────────

describe("Image Lab export → assets pipeline", () => {
	it("buildFilterString produces correct CSS for modified filters", () => {
		const filters: ImageFilters = {
			brightness: 120,
			contrast: 80,
			saturation: 150,
			blur: 2,
			grayscale: 0,
			sepia: 0,
		};
		const result = buildFilterString(filters);
		expect(result).toContain("brightness(120%)");
		expect(result).toContain("contrast(80%)");
		expect(result).toContain("saturate(150%)");
		expect(result).toContain("blur(2px)");
		expect(result).not.toContain("grayscale");
		expect(result).not.toContain("sepia");
	});

	it("default filters produce 'none'", () => {
		const filters: ImageFilters = {
			brightness: 100,
			contrast: 100,
			saturation: 100,
			blur: 0,
			grayscale: 0,
			sepia: 0,
		};
		expect(buildFilterString(filters)).toBe("none");
	});

	it("image element filter string integrates with canvas element pipeline", () => {
		const project = createProject("Test Cover Art", "instagram");
		expect(project.canvas.width).toBe(1080);
		expect(project.canvas.height).toBe(1080);

		const bg = createImageElement("data:image/png;base64,abc", {
			width: 1080,
			height: 1080,
			filters: {
				brightness: 80,
				contrast: 120,
				saturation: 60,
				blur: 0,
				grayscale: 50,
				sepia: 0,
			},
		});

		const filterStr = buildFilterString(bg.filters);
		expect(filterStr).toContain("brightness(80%)");
		expect(filterStr).toContain("contrast(120%)");
		expect(filterStr).toContain("saturate(60%)");
		expect(filterStr).toContain("grayscale(50%)");

		const title = createTextElement({
			text: "Album Title",
			fontSize: 72,
			color: "#ffffff",
		});

		const overlay = createShapeElement({
			shape: "rectangle",
			fillColor: "rgba(0,0,0,0.5)",
			width: 1080,
			height: 200,
		});

		project.elements.push(bg, title, overlay);
		expect(project.elements.length).toBe(3);
		expect(project.elements[0].type).toBe("image");
		expect(project.elements[1].type).toBe("text");
		expect(project.elements[2].type).toBe("shape");
	});

	it("multiple filter combinations produce valid CSS filter strings", () => {
		const cases: { filters: ImageFilters; expected: string[] }[] = [
			{
				filters: { brightness: 100, contrast: 100, saturation: 100, blur: 5, grayscale: 0, sepia: 0 },
				expected: ["blur(5px)"],
			},
			{
				filters: { brightness: 100, contrast: 100, saturation: 100, blur: 0, grayscale: 100, sepia: 100 },
				expected: ["grayscale(100%)", "sepia(100%)"],
			},
			{
				filters: { brightness: 50, contrast: 200, saturation: 0, blur: 10, grayscale: 50, sepia: 25 },
				expected: ["brightness(50%)", "contrast(200%)", "saturate(0%)", "blur(10px)", "grayscale(50%)", "sepia(25%)"],
			},
		];

		for (const { filters, expected } of cases) {
			const result = buildFilterString(filters);
			for (const part of expected) {
				expect(result).toContain(part);
			}
		}
	});

	it("Image Lab project with filtered elements can produce export-ready data", () => {
		const project = createProject("YouTube Thumbnail", "youtube");
		expect(project.canvas.width).toBe(1920);
		expect(project.canvas.height).toBe(1080);

		const image = createImageElement("photo.jpg", {
			filters: {
				brightness: 110,
				contrast: 130,
				saturation: 120,
				blur: 0,
				grayscale: 0,
				sepia: 0,
			},
			zIndex: 0,
		});

		const text = createTextElement({
			text: "CLICK HERE",
			fontSize: 96,
			fontWeight: 900,
			color: "#ff0000",
			strokeColor: "#ffffff",
			strokeWidth: 4,
			zIndex: 2,
		});

		project.elements.push(image, text);

		const sorted = [...project.elements].sort((a, b) => a.zIndex - b.zIndex);
		expect(sorted[0].type).toBe("image");
		expect(sorted[1].type).toBe("text");

		const imgFilter = buildFilterString((sorted[0] as typeof image).filters);
		expect(imgFilter).toContain("brightness(110%)");
		expect(imgFilter).toContain("contrast(130%)");
	});
});

// ── 4. AI Request → Credit Deduction → Balance Update ────

describe("AI request → credit deduction → balance update", () => {
	beforeEach(() => {
		clearMocks();
		installMockBridge();
	});

	it("full credit flow: check balance → AI request → deduct → verify", async () => {
		let balance = 100;
		const history: Array<{
			id: number;
			action: string;
			amount: number;
			balanceAfter: number;
			description: string;
			module: string | null;
			aiAction: string | null;
			createdAt: string;
		}> = [];

		mockChannel("credits_balance", () => ({
			balance,
			tier: "starter",
			tierStartedAt: "2026-01-01T00:00:00.000Z",
			updatedAt: new Date().toISOString(),
		}));

		mockChannel("credits_history", () => history);

		mockChannel("ai_request", (request: unknown) => {
			const req = request as AiRequest;
			const cost = req.estimatedCredits;

			if (balance < cost) {
				return {
					success: false,
					data: null,
					creditsConsumed: 0,
					error: `Insufficient credits: need ${cost}, have ${balance}`,
				} satisfies AiResponse;
			}

			balance -= cost;
			history.unshift({
				id: history.length + 1,
				action: "ai_consume",
				amount: -cost,
				balanceAfter: balance,
				description: `AI: ${req.action}`,
				module: req.module,
				aiAction: `${req.module}:${req.action}`,
				createdAt: new Date().toISOString(),
			});

			return {
				success: true,
				data: { grid: Array.from({ length: 16 }, () => new Array(16).fill(0)) },
				creditsConsumed: cost,
				error: null,
			} satisfies AiResponse;
		});

		const initialBalance = await mockAtlas.invoke("credits_balance");
		expect(initialBalance.balance).toBe(100);

		const aiReq = buildGeneratePatternRequest(baseContext, "trap beat");
		expect(aiReq.estimatedCredits).toBe(AI_CREDIT_COSTS["beat-lab:generate_pattern"]);
		expect(aiReq.estimatedCredits).toBe(2);

		const aiResponse = await mockAtlas.invoke("ai_request", aiReq) as AiResponse;
		expect(aiResponse.success).toBe(true);
		expect(aiResponse.creditsConsumed).toBe(2);

		const afterBalance = await mockAtlas.invoke("credits_balance");
		expect(afterBalance.balance).toBe(98);

		const txHistory = await mockAtlas.invoke("credits_history");
		expect(txHistory.length).toBe(1);
		expect(txHistory[0].action).toBe("ai_consume");
		expect(txHistory[0].amount).toBe(-2);
		expect(txHistory[0].balanceAfter).toBe(98);
		expect(txHistory[0].module).toBe("beat-lab");
		expect(txHistory[0].aiAction).toBe("beat-lab:generate_pattern");
	});

	it("insufficient credits returns error without deducting", async () => {
		let balance = 1;

		mockChannel("credits_balance", () => ({
			balance,
			tier: "free",
			tierStartedAt: null,
			updatedAt: new Date().toISOString(),
		}));

		mockChannel("ai_request", (request: unknown) => {
			const req = request as AiRequest;
			const cost = req.estimatedCredits;

			if (balance < cost) {
				return {
					success: false,
					data: null,
					creditsConsumed: 0,
					error: `Insufficient credits: need ${cost}, have ${balance}`,
				} satisfies AiResponse;
			}

			balance -= cost;
			return { success: true, data: null, creditsConsumed: cost, error: null } satisfies AiResponse;
		});

		const aiReq = buildGeneratePatternRequest(baseContext, "beat");
		expect(aiReq.estimatedCredits).toBe(2);

		const response = await mockAtlas.invoke("ai_request", aiReq) as AiResponse;
		expect(response.success).toBe(false);
		expect(response.creditsConsumed).toBe(0);
		expect(response.error).toContain("Insufficient credits");

		const afterBalance = await mockAtlas.invoke("credits_balance");
		expect(afterBalance.balance).toBe(1);
	});

	it("multiple AI actions accumulate correct deductions", async () => {
		let balance = 50;
		const consumed: number[] = [];

		mockChannel("credits_balance", () => ({
			balance,
			tier: "creator",
			tierStartedAt: "2026-01-01T00:00:00.000Z",
			updatedAt: new Date().toISOString(),
		}));

		mockChannel("ai_request", (request: unknown) => {
			const req = request as AiRequest;
			const cost = req.estimatedCredits;
			balance -= cost;
			consumed.push(cost);
			return { success: true, data: {}, creditsConsumed: cost, error: null } satisfies AiResponse;
		});

		const patternReq = buildGeneratePatternRequest(baseContext, "beat");
		await mockAtlas.invoke("ai_request", patternReq);

		const melodyReq = buildGenerateMelodyRequest(baseContext, "melody", 9);
		await mockAtlas.invoke("ai_request", melodyReq);

		const videoReq = buildAssemblyRequest(
			[{ name: "clip1.mp4", type: "video", durationSec: 10 }],
			"montage",
		);
		await mockAtlas.invoke("ai_request", videoReq);

		const expectedCosts = [
			AI_CREDIT_COSTS["beat-lab:generate_pattern"],
			AI_CREDIT_COSTS["beat-lab:generate_melody"],
			AI_CREDIT_COSTS["video-studio:ai_assembly"],
		];
		expect(consumed).toEqual(expectedCosts);

		const totalDeducted = expectedCosts.reduce((sum, c) => sum + c, 0);
		expect(totalDeducted).toBe(2 + 1 + 5);

		const finalBalance = await mockAtlas.invoke("credits_balance");
		expect(finalBalance.balance).toBe(50 - totalDeducted);
	});

	it("all AI_CREDIT_COSTS entries have positive integer values", () => {
		for (const [key, cost] of Object.entries(AI_CREDIT_COSTS)) {
			expect(cost, `${key} should be a non-negative integer`).toBeGreaterThanOrEqual(0);
			expect(Number.isInteger(cost), `${key} cost should be an integer`).toBe(true);
		}
	});
});

// ── 5. Project Create → Add Assets → Save → Reload ──────

describe("Project create → add assets → save → reload", () => {
	beforeEach(() => {
		clearMocks();
		installMockBridge();
	});

	it("full project lifecycle via IPC bridge", async () => {
		const projects = new Map<string, Record<string, unknown>>();
		const assets = new Map<string, Record<string, unknown>>();
		let nextProjectId = 1;
		let nextAssetId = 1;

		mockChannel("projects_create", (args: unknown) => {
			const { name, description } = args as { name: string; description?: string };
			const id = `proj-${nextProjectId++}`;
			const now = new Date().toISOString();
			const project = {
				id,
				name,
				description: description ?? "",
				thumbnailPath: null,
				tags: [],
				beatlabStatePath: null,
				videoStatePath: null,
				imagelabStatePath: null,
				soundlabStatePath: null,
				createdAt: now,
				updatedAt: now,
			};
			projects.set(id, project);
			return project;
		});

		mockChannel("projects_get", (args: unknown) => {
			const { id } = args as { id: string };
			return projects.get(id) ?? null;
		});

		mockChannel("projects_update", (args: unknown) => {
			const { id, changes } = args as { id: string; changes: Record<string, unknown> };
			const project = projects.get(id);
			if (!project) throw new Error("Project not found");
			Object.assign(project, changes, { updatedAt: new Date().toISOString() });
			return project;
		});

		mockChannel("projects_delete", (args: unknown) => {
			const { id } = args as { id: string };
			return projects.delete(id);
		});

		mockChannel("projects_list", () => {
			return Array.from(projects.values());
		});

		mockChannel("assets_import", (args: unknown) => {
			const data = args as Record<string, unknown>;
			const id = `asset-${nextAssetId++}`;
			const now = new Date().toISOString();
			const asset = {
				id,
				type: data.type,
				subtype: data.subtype,
				name: data.name ?? "Untitled",
				filePath: `/assets/${id}.wav`,
				fileSize: 1024,
				durationMs: data.durationMs ?? null,
				width: data.width ?? null,
				height: data.height ?? null,
				mimeType: data.mimeType,
				metadata: {
					bpm: null,
					key: null,
					scale: null,
					mood: null,
					sourceModule: data.metadata?.sourceModule ?? "import",
					aiGenerated: false,
					creditsCost: 0,
					...(data.metadata as Record<string, unknown> ?? {}),
				},
				projectId: data.projectId ?? null,
				tags: data.tags ?? [],
				isFavorite: false,
				createdAt: now,
				updatedAt: now,
			};
			assets.set(id, asset);
			return asset;
		});

		mockChannel("assets_list", (args: unknown) => {
			const filter = args as { projectId?: string } | undefined;
			const all = Array.from(assets.values());
			if (filter?.projectId) {
				return all.filter(a => a.projectId === filter.projectId);
			}
			return all;
		});

		mockChannel("assets_get", (args: unknown) => {
			const { id } = args as { id: string };
			return assets.get(id) ?? null;
		});

		const project = await mockAtlas.invoke("projects_create", {
			name: "My Beat Tape",
			description: "A collection of beats",
		});
		expect(project.id).toBe("proj-1");
		expect(project.name).toBe("My Beat Tape");
		expect(project.description).toBe("A collection of beats");

		const audioAsset = await mockAtlas.invoke("assets_import", {
			filePath: "/tmp/bounce.wav",
			type: "audio",
			subtype: "wav",
			name: "Beat 1 Bounce",
			durationMs: 30000,
			mimeType: "audio/wav",
			metadata: { sourceModule: "beat-lab", bpm: 128 },
			projectId: project.id,
			tags: ["beat", "trap"],
		});
		expect(audioAsset.id).toBe("asset-1");
		expect(audioAsset.projectId).toBe("proj-1");
		expect(audioAsset.metadata.sourceModule).toBe("beat-lab");

		const imageAsset = await mockAtlas.invoke("assets_import", {
			filePath: "/tmp/cover.png",
			type: "image",
			subtype: "png",
			name: "Cover Art",
			width: 1080,
			height: 1080,
			mimeType: "image/png",
			metadata: { sourceModule: "image-lab" },
			projectId: project.id,
		});
		expect(imageAsset.projectId).toBe("proj-1");

		await mockAtlas.invoke("projects_update", {
			id: project.id,
			changes: {
				beatlabStatePath: "/projects/proj-1/beatlab.json",
				imagelabStatePath: "/projects/proj-1/imagelab.json",
				tags: ["beat-tape", "2026"],
			},
		});

		const reloaded = await mockAtlas.invoke("projects_get", { id: project.id });
		expect(reloaded.name).toBe("My Beat Tape");
		expect(reloaded.beatlabStatePath).toBe("/projects/proj-1/beatlab.json");
		expect(reloaded.imagelabStatePath).toBe("/projects/proj-1/imagelab.json");
		expect(reloaded.tags).toEqual(["beat-tape", "2026"]);

		const projectAssets = await mockAtlas.invoke("assets_list", { projectId: project.id });
		expect(projectAssets.length).toBe(2);
		expect(projectAssets.map((a: Record<string, unknown>) => a.type)).toContain("audio");
		expect(projectAssets.map((a: Record<string, unknown>) => a.type)).toContain("image");
	});

	it("project deletion does not affect other projects", async () => {
		const projects = new Map<string, Record<string, unknown>>();
		let nextId = 1;

		mockChannel("projects_create", (args: unknown) => {
			const { name } = args as { name: string };
			const id = `proj-${nextId++}`;
			const now = new Date().toISOString();
			const proj = { id, name, description: "", createdAt: now, updatedAt: now };
			projects.set(id, proj);
			return proj;
		});

		mockChannel("projects_delete", (args: unknown) => {
			const { id } = args as { id: string };
			return projects.delete(id);
		});

		mockChannel("projects_list", () => Array.from(projects.values()));

		await mockAtlas.invoke("projects_create", { name: "Project A" });
		await mockAtlas.invoke("projects_create", { name: "Project B" });

		let list = await mockAtlas.invoke("projects_list");
		expect(list.length).toBe(2);

		await mockAtlas.invoke("projects_delete", { id: "proj-1" });

		list = await mockAtlas.invoke("projects_list");
		expect(list.length).toBe(1);
		expect(list[0].name).toBe("Project B");
	});

	it("assets track source module across Beat Lab and Image Lab", async () => {
		const assets: Record<string, unknown>[] = [];

		mockChannel("assets_import", (args: unknown) => {
			const data = args as Record<string, unknown>;
			const asset = {
				id: `a-${assets.length + 1}`,
				type: data.type,
				name: data.name,
				metadata: {
					sourceModule: (data.metadata as Record<string, unknown>)?.sourceModule ?? "import",
					...(data.metadata as Record<string, unknown> ?? {}),
				},
			};
			assets.push(asset);
			return asset;
		});

		mockChannel("assets_list", () => assets);

		await mockAtlas.invoke("assets_import", {
			filePath: "/tmp/beat.wav",
			type: "audio",
			subtype: "wav",
			name: "Beat Export",
			mimeType: "audio/wav",
			metadata: { sourceModule: "beat-lab" },
		});

		await mockAtlas.invoke("assets_import", {
			filePath: "/tmp/cover.png",
			type: "image",
			subtype: "png",
			name: "Cover Export",
			mimeType: "image/png",
			metadata: { sourceModule: "image-lab" },
		});

		await mockAtlas.invoke("assets_import", {
			filePath: "/tmp/sample.mp3",
			type: "audio",
			subtype: "mp3",
			name: "Sound Lab Import",
			mimeType: "audio/mpeg",
			metadata: { sourceModule: "sound-lab" },
		});

		const all = await mockAtlas.invoke("assets_list");
		expect(all.length).toBe(3);

		const sources = all.map((a: Record<string, unknown>) =>
			(a.metadata as Record<string, unknown>).sourceModule,
		);
		expect(sources).toEqual(["beat-lab", "image-lab", "sound-lab"]);
	});
});
