import {
	createTrackConfig,
	type TrackConfig,
	type TrackPatternData,
} from "../audio/trackConfig";
import { createScene, addTrackToScene, type Scene } from "./scenes";
import { getPresetByName } from "../audio/synthPresets";

// ── Interfaces ─────────────────────────────────────────────

export interface BeatStarter {
	id: string;
	name: string;
	genre: string;
	bpm: number;
	swing: number;
	description: string;
	tracks: TrackConfig[];
	pattern: Record<string, TrackPatternData>;
}

export interface LoadedStarter {
	tracks: TrackConfig[];
	scene: Scene;
	bpm: number;
	swing: number;
}

// ── Helpers ────────────────────────────────────────────────

function makeGrid(
	steps: (number | null)[],
	defaultVel = 90,
): number[] {
	return steps.map((v) => (v === null ? 0 : (v === 1 ? defaultVel : v)));
}

function makePattern(
	tracks: TrackConfig[],
	grids: number[][]
): Record<string, TrackPatternData> {
	const record: Record<string, TrackPatternData> = {};
	tracks.forEach((track, i) => {
		record[track.id] = {
			grid: grids[i] ?? new Array(16).fill(0),
			noteGrid: new Array(16).fill(60),
			pianoNotes: [],
		};
	});
	return record;
}

// ── Starters ───────────────────────────────────────────────

function buildDarkTrap(): BeatStarter {
	const kick = createTrackConfig({ name: "Kick", mode: "rhythm", source: "sample", color: "#e74c3c" });
	const snare = createTrackConfig({ name: "Snare", mode: "rhythm", source: "sample", color: "#e67e22" });
	const hihat = createTrackConfig({ name: "Hi-Hat", mode: "rhythm", source: "sample", color: "#f1c40f" });
	const openHat = createTrackConfig({ name: "Open Hat", mode: "rhythm", source: "sample", color: "#f39c12" });
	const bass = createTrackConfig({
		name: "808 Bass",
		mode: "melody",
		source: "synth",
		color: "#9b59b6",
		synthPatch: getPresetByName("Sub Bass"),
	});
	const pad = createTrackConfig({
		name: "Dark Pad",
		mode: "melody",
		source: "synth",
		color: "#3498db",
		synthPatch: getPresetByName("Ambient Pad"),
	});

	const tracks = [kick, snare, hihat, openHat, bass, pad];

	// Trap: kick on 1, 3, 7 (0-indexed: 0,4,12), snare on 5&13, 16th hi-hats
	const kickGrid    = makeGrid([100, null, null, null, 95,  null, null, null, null, null, null, null, 105, null, null, null]);
	const snareGrid   = makeGrid([null, null, null, null, null, 95, null, null, null, null, null, null, null, 100, null, null]);
	const hihatGrid   = makeGrid([80, 70, 75, 70, 80, 70, 75, 70, 80, 70, 75, 70, 80, 70, 75, 70]);
	const openHatGrid = makeGrid([null, null, null, null, null, null, null, 85, null, null, null, null, null, null, null, 90]);
	const bassGrid    = makeGrid([90, null, null, null, null, null, null, null, 85, null, null, null, null, null, null, null]);
	const padGrid     = makeGrid([70, null, null, null, null, null, null, null, 70, null, null, null, null, null, null, null]);

	return {
		id: "starter-dark-trap",
		name: "Dark Trap",
		genre: "Trap",
		bpm: 145,
		swing: 0,
		description: "Hard-hitting 808 trap with rolling hi-hats and dark atmosphere",
		tracks,
		pattern: makePattern(tracks, [kickGrid, snareGrid, hihatGrid, openHatGrid, bassGrid, padGrid]),
	};
}

function buildLoFiChill(): BeatStarter {
	const kick = createTrackConfig({ name: "Kick", mode: "rhythm", source: "sample", color: "#e74c3c" });
	const snare = createTrackConfig({ name: "Snare", mode: "rhythm", source: "sample", color: "#e67e22" });
	const hihat = createTrackConfig({ name: "Hi-Hat", mode: "rhythm", source: "sample", color: "#f1c40f" });
	const keys = createTrackConfig({
		name: "Rhodes Keys",
		mode: "melody",
		source: "synth",
		color: "#2ecc71",
		synthPatch: getPresetByName("Electric Piano"),
	});
	const bass = createTrackConfig({
		name: "Warm Bass",
		mode: "melody",
		source: "synth",
		color: "#9b59b6",
		synthPatch: getPresetByName("Pluck Bass"),
	});

	const tracks = [kick, snare, hihat, keys, bass];

	// Lo-Fi: laid-back feel, kick on 1 & slightly off beats
	const kickGrid  = makeGrid([95, null, null, null, null, null, null, null, 90, null, null, null, null, null, null, null]);
	const snareGrid = makeGrid([null, null, null, null, 90, null, null, null, null, null, null, null, 85, null, null, null]);
	const hihatGrid = makeGrid([70, null, 65, null, 70, null, 65, null, 70, null, 65, null, 70, null, 65, null]);
	const keysGrid  = makeGrid([80, null, null, null, null, null, 75, null, null, null, 80, null, null, null, null, null]);
	const bassGrid  = makeGrid([85, null, null, null, null, null, null, null, 80, null, null, null, null, null, null, null]);

	return {
		id: "starter-lofi-chill",
		name: "Lo-Fi Chill",
		genre: "Lo-Fi",
		bpm: 85,
		swing: 15,
		description: "Relaxed lo-fi hip-hop groove with warm Rhodes and dusty drums",
		tracks,
		pattern: makePattern(tracks, [kickGrid, snareGrid, hihatGrid, keysGrid, bassGrid]),
	};
}

function buildClassicHouse(): BeatStarter {
	const kick = createTrackConfig({ name: "Kick", mode: "rhythm", source: "sample", color: "#e74c3c" });
	const snare = createTrackConfig({ name: "Clap", mode: "rhythm", source: "sample", color: "#e67e22" });
	const hihat = createTrackConfig({ name: "Hi-Hat", mode: "rhythm", source: "sample", color: "#f1c40f" });
	const openHat = createTrackConfig({ name: "Open Hat", mode: "rhythm", source: "sample", color: "#f39c12" });
	const bass = createTrackConfig({
		name: "Acid Bass",
		mode: "melody",
		source: "synth",
		color: "#e91e8c",
		synthPatch: getPresetByName("Acid Bass"),
	});
	const organ = createTrackConfig({
		name: "Organ",
		mode: "melody",
		source: "synth",
		color: "#3498db",
		synthPatch: getPresetByName("Organ"),
	});

	const tracks = [kick, snare, hihat, openHat, bass, organ];

	// Classic four-on-the-floor kick, clap on 2&4
	const kickGrid    = makeGrid([100, null, null, null, 100, null, null, null, 100, null, null, null, 100, null, null, null]);
	const snareGrid   = makeGrid([null, null, null, null, 90, null, null, null, null, null, null, null, 90, null, null, null]);
	const hihatGrid   = makeGrid([75, null, 75, null, 75, null, 75, null, 75, null, 75, null, 75, null, 75, null]);
	const openHatGrid = makeGrid([null, null, null, null, null, null, null, 85, null, null, null, null, null, null, null, 85]);
	const bassGrid    = makeGrid([95, null, null, null, null, null, null, null, 90, null, null, null, null, null, null, null]);
	const organGrid   = makeGrid([80, null, null, null, null, null, null, null, 80, null, null, null, null, null, null, null]);

	return {
		id: "starter-classic-house",
		name: "Classic House",
		genre: "House",
		bpm: 128,
		swing: 0,
		description: "Four-on-the-floor house groove with acid bass and organ stabs",
		tracks,
		pattern: makePattern(tracks, [kickGrid, snareGrid, hihatGrid, openHatGrid, bassGrid, organGrid]),
	};
}

function buildBoomBap(): BeatStarter {
	const kick = createTrackConfig({ name: "Kick", mode: "rhythm", source: "sample", color: "#e74c3c" });
	const snare = createTrackConfig({ name: "Snare", mode: "rhythm", source: "sample", color: "#e67e22" });
	const hihat = createTrackConfig({ name: "Hi-Hat", mode: "rhythm", source: "sample", color: "#f1c40f" });
	const bass = createTrackConfig({
		name: "Bass",
		mode: "melody",
		source: "synth",
		color: "#9b59b6",
		synthPatch: getPresetByName("Reese Bass"),
	});
	const keys = createTrackConfig({
		name: "Chop Keys",
		mode: "melody",
		source: "synth",
		color: "#1abc9c",
		synthPatch: getPresetByName("Short Pluck"),
	});

	const tracks = [kick, snare, hihat, bass, keys];

	// Boom bap: syncopated kick, snare on 2&4, swung hi-hats
	const kickGrid  = makeGrid([100, null, null, null, null, null, 85, null, 95, null, null, null, null, null, null, null]);
	const snareGrid = makeGrid([null, null, null, null, 95, null, null, null, null, null, null, null, 95, null, null, null]);
	const hihatGrid = makeGrid([80, null, 75, null, 80, null, 75, null, 80, null, 75, null, 80, null, 75, null]);
	const bassGrid  = makeGrid([90, null, null, null, null, null, null, null, 85, null, null, null, null, null, null, null]);
	const keysGrid  = makeGrid([null, null, null, null, 75, null, null, null, null, null, null, null, 70, null, null, null]);

	return {
		id: "starter-boom-bap",
		name: "Boom Bap",
		genre: "Boom Bap",
		bpm: 90,
		swing: 20,
		description: "Classic NY hip-hop boom bap with heavy swing and chopped samples",
		tracks,
		pattern: makePattern(tracks, [kickGrid, snareGrid, hihatGrid, bassGrid, keysGrid]),
	};
}

function buildSmoothRnB(): BeatStarter {
	const kick = createTrackConfig({ name: "Kick", mode: "rhythm", source: "sample", color: "#e74c3c" });
	const snare = createTrackConfig({ name: "Snare", mode: "rhythm", source: "sample", color: "#e67e22" });
	const hihat = createTrackConfig({ name: "Hi-Hat", mode: "rhythm", source: "sample", color: "#f1c40f" });
	const pad = createTrackConfig({
		name: "String Pad",
		mode: "melody",
		source: "synth",
		color: "#3498db",
		synthPatch: getPresetByName("String Pad"),
	});
	const bass = createTrackConfig({
		name: "Bass",
		mode: "melody",
		source: "synth",
		color: "#9b59b6",
		synthPatch: getPresetByName("Sub Bass"),
	});
	const keys = createTrackConfig({
		name: "E. Piano",
		mode: "melody",
		source: "synth",
		color: "#2ecc71",
		synthPatch: getPresetByName("Electric Piano"),
	});

	const tracks = [kick, snare, hihat, pad, bass, keys];

	// Smooth R&B: ghost notes on snare, subtle kick, lush pads
	const kickGrid  = makeGrid([95, null, null, null, null, null, null, null, 85, null, null, null, null, null, 75, null]);
	const snareGrid = makeGrid([null, null, null, null, 90, null, null, 55, null, null, null, null, 90, null, null, 50]);
	const hihatGrid = makeGrid([70, null, 65, null, 70, null, 65, null, 70, null, 65, null, 70, null, 65, null]);
	const padGrid   = makeGrid([75, null, null, null, null, null, null, null, 75, null, null, null, null, null, null, null]);
	const bassGrid  = makeGrid([90, null, null, null, null, null, null, null, 85, null, null, null, null, null, null, null]);
	const keysGrid  = makeGrid([null, null, null, null, 80, null, null, null, null, null, null, null, 75, null, null, null]);

	return {
		id: "starter-smooth-rnb",
		name: "Smooth R&B",
		genre: "R&B",
		bpm: 95,
		swing: 10,
		description: "Lush neo-soul R&B groove with ghost notes and warm pads",
		tracks,
		pattern: makePattern(tracks, [kickGrid, snareGrid, hihatGrid, padGrid, bassGrid, keysGrid]),
	};
}

function buildUkDrill(): BeatStarter {
	const kick = createTrackConfig({ name: "Kick", mode: "rhythm", source: "sample", color: "#e74c3c" });
	const snare = createTrackConfig({ name: "Snare", mode: "rhythm", source: "sample", color: "#e67e22" });
	const hihat = createTrackConfig({ name: "Hi-Hat", mode: "rhythm", source: "sample", color: "#f1c40f" });
	const perc = createTrackConfig({ name: "Perc", mode: "rhythm", source: "sample", color: "#00bcd4" });
	const bass = createTrackConfig({
		name: "Dark Bass",
		mode: "melody",
		source: "synth",
		color: "#9b59b6",
		synthPatch: getPresetByName("Reese Bass"),
	});
	const lead = createTrackConfig({
		name: "Drill Lead",
		mode: "melody",
		source: "synth",
		color: "#e91e8c",
		synthPatch: getPresetByName("Saw Lead"),
	});

	const tracks = [kick, snare, hihat, perc, bass, lead];

	// UK Drill: sliding 808s, syncopated kick, sparse snare
	const kickGrid  = makeGrid([100, null, null, null, null, null, null, null, 90, null, null, null, null, null, 85, null]);
	const snareGrid = makeGrid([null, null, null, null, null, null, null, null, null, null, null, null, 95, null, null, null]);
	const hihatGrid = makeGrid([80, 70, 75, 70, 80, 70, 75, 70, 80, 70, 75, 70, 80, 70, 75, 70]);
	const percGrid  = makeGrid([null, null, null, 65, null, null, null, null, null, null, null, 65, null, null, null, null]);
	const bassGrid  = makeGrid([95, null, null, null, null, null, null, null, 90, null, null, null, null, null, null, null]);
	const leadGrid  = makeGrid([null, null, null, null, 80, null, null, null, null, null, null, null, null, null, 75, null]);

	return {
		id: "starter-uk-drill",
		name: "UK Drill",
		genre: "UK Drill",
		bpm: 140,
		swing: 0,
		description: "Dark and menacing UK drill with sliding 808s and rapid hi-hats",
		tracks,
		pattern: makePattern(tracks, [kickGrid, snareGrid, hihatGrid, percGrid, bassGrid, leadGrid]),
	};
}

// ── Exports ────────────────────────────────────────────────

export const BEAT_STARTERS: BeatStarter[] = [
	buildDarkTrap(),
	buildLoFiChill(),
	buildClassicHouse(),
	buildBoomBap(),
	buildSmoothRnB(),
	buildUkDrill(),
];

export function getStarterByGenre(genre: string): BeatStarter | undefined {
	return BEAT_STARTERS.find((s) => s.genre === genre);
}

export function loadStarter(starter: BeatStarter): LoadedStarter {
	let scene = createScene(starter.name, 16);

	for (const track of starter.tracks) {
		scene = addTrackToScene(scene, track.id);
		// Copy the starter's pattern data into the scene's trackData
		const patternData = starter.pattern[track.id];
		if (patternData) {
			scene = {
				...scene,
				trackData: {
					...scene.trackData,
					[track.id]: {
						grid: [...patternData.grid],
						noteGrid: [...patternData.noteGrid],
						pianoNotes: patternData.pianoNotes.map((n) => ({ ...n })),
					},
				},
			};
		}
	}

	return {
		tracks: starter.tracks,
		scene,
		bpm: starter.bpm,
		swing: starter.swing,
	};
}
