import { createTrackPatternData, type TrackPatternData } from "../audio/trackConfig";

// ── Types ──────────────────────────────────────────────────

export interface Scene {
	id: string;
	name: string;
	steps: 16 | 32 | 64;
	trackData: Record<string, TrackPatternData>;
	trackMutes: Record<string, boolean>;
	color: string;
}

// ── Scene colors ───────────────────────────────────────────

const SCENE_COLORS = [
	"#3498db", "#2ecc71", "#e74c3c", "#f39c12",
	"#9b59b6", "#1abc9c", "#e91e8c", "#00bcd4",
];

let sceneCounter = 0;

// ── Factory functions ──────────────────────────────────────

export function createScene(name: string, steps: 16 | 32 | 64 = 16): Scene {
	const idx = sceneCounter++;
	return {
		id: `scn-${Date.now()}-${idx}`,
		name,
		steps,
		trackData: {},
		trackMutes: {},
		color: SCENE_COLORS[idx % SCENE_COLORS.length],
	};
}

export function addTrackToScene(scene: Scene, trackId: string): Scene {
	return {
		...scene,
		trackData: { ...scene.trackData, [trackId]: createTrackPatternData(scene.steps) },
	};
}

export function removeTrackFromScene(scene: Scene, trackId: string): Scene {
	const { [trackId]: _d, ...newData } = scene.trackData;
	const { [trackId]: _m, ...newMutes } = scene.trackMutes;
	return { ...scene, trackData: newData, trackMutes: newMutes };
}

export function duplicateScene(scene: Scene, newName?: string): Scene {
	const newData: Record<string, TrackPatternData> = {};
	for (const [id, data] of Object.entries(scene.trackData)) {
		newData[id] = {
			grid: [...data.grid],
			noteGrid: [...data.noteGrid],
			pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
		};
	}
	return {
		id: `scn-${Date.now()}-${sceneCounter++}`,
		name: newName ?? `${scene.name} (copy)`,
		steps: scene.steps,
		trackData: newData,
		trackMutes: { ...scene.trackMutes },
		color: scene.color,
	};
}

export function getTrackData(scene: Scene, trackId: string): TrackPatternData {
	return scene.trackData[trackId] ?? createTrackPatternData(scene.steps);
}
