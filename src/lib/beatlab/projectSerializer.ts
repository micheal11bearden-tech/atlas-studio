import type { TrackState, TrackConfig, TrackControl, TrackPatternData, PianoNote } from "../audio/trackConfig";
import type { Scene } from "./scenes";
import type { AutomationLane } from "../audio/automation";
import type { ArrangementBlock } from "../../hooks/useArrangement";

// ── Serialized Types ──────────────────────────────────────

export interface SerializedProject {
	version: 1;
	name: string;
	tracks: SerializedTrack[];
	scenes: SerializedScene[];
	activeSceneIndex: number;
	transport: {
		bpm: number;
		swing: number;
		masterVolume: number;
		autoAdvance: boolean;
		chainMode: boolean;
	};
	buses: SerializedBus[];
	automationLanes: AutomationLane[];
	arrangement: ArrangementBlock[];
}

export interface SerializedTrack {
	config: Omit<TrackConfig, "sampleRef"> & {
		sampleRefId?: string;
		sampleRefName?: string;
		sampleRefCategory?: string;
	};
	control: TrackControl;
}

export interface SerializedScene {
	id: string;
	name: string;
	steps: 16 | 32 | 64;
	trackData: Record<string, { grid: number[]; noteGrid: number[]; pianoNotes: PianoNote[] }>;
	trackMutes: Record<string, boolean>;
	color: string;
}

export type SerializedBus = {
	id: string;
	name: string;
	color: string;
	effects: Array<{ type: string; enabled: boolean; params: Record<string, number> }>;
	returnLevel: number;
};

// ── Serialize ──────────────────────────────��──────────────

export function serializeProject(
	name: string,
	tracks: TrackState[],
	scenes: Scene[],
	activeSceneIndex: number,
	transport: SerializedProject["transport"],
	buses: SerializedBus[],
	automationLanes: AutomationLane[],
	arrangement: ArrangementBlock[],
): SerializedProject {
	return {
		version: 1,
		name,
		tracks: tracks.map(serializeTrack),
		scenes: scenes.map(serializeScene),
		activeSceneIndex,
		transport,
		buses,
		automationLanes,
		arrangement,
	};
}

function serializeTrack(track: TrackState): SerializedTrack {
	const { sampleRef, ...configRest } = track.config;
	return {
		config: {
			...configRest,
			sampleRefId: sampleRef?.id,
			sampleRefName: sampleRef?.name,
			sampleRefCategory: sampleRef?.category,
		},
		control: { ...track.control },
	};
}

function serializeScene(scene: Scene): SerializedScene {
	const trackData: Record<string, { grid: number[]; noteGrid: number[]; pianoNotes: PianoNote[] }> = {};
	for (const [id, data] of Object.entries(scene.trackData)) {
		trackData[id] = {
			grid: [...data.grid],
			noteGrid: [...data.noteGrid],
			pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
		};
	}

	return {
		id: scene.id,
		name: scene.name,
		steps: scene.steps,
		trackData,
		trackMutes: { ...scene.trackMutes },
		color: scene.color,
	};
}

// ── Deserialize ───────────────────────────────��───────────

export function deserializeTracks(serialized: SerializedTrack[]): TrackState[] {
	return serialized.map((st) => {
		const { sampleRefId, sampleRefName, sampleRefCategory, ...configRest } = st.config;
		const config: TrackConfig = {
			...configRest,
			sampleRef: sampleRefId
				? { id: sampleRefId, name: sampleRefName ?? "", buffer: null, category: sampleRefCategory }
				: undefined,
		};
		return { config, control: { ...st.control } };
	});
}

export function deserializeScenes(serialized: SerializedScene[]): Scene[] {
	return serialized.map((ss) => {
		const trackData: Record<string, TrackPatternData> = {};
		for (const [id, data] of Object.entries(ss.trackData)) {
			trackData[id] = {
				grid: [...data.grid],
				noteGrid: [...data.noteGrid],
				pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
			};
		}

		return {
			id: ss.id,
			name: ss.name,
			steps: ss.steps,
			trackData,
			trackMutes: { ...ss.trackMutes },
			color: ss.color,
		};
	});
}
