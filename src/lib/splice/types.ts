export interface EqBand {
	type: "lowshelf" | "peaking" | "highshelf";
	frequency: number;
	gain: number;
	Q: number;
}

export interface CompressorSettings {
	threshold: number;
	knee: number;
	ratio: number;
	attack: number;
	release: number;
	enabled: boolean;
}

export interface TrackEffects {
	eq: [EqBand, EqBand, EqBand];
	gain: number;
	reverbMix: number;
	reverbEnabled: boolean;
	reverbPreset: "room" | "hall" | "plate";
	compressor: CompressorSettings;
}

export interface AudioClip {
	id: string;
	sourceId: string;
	trackId: string;
	offsetSec: number;
	trimStartSec: number;
	trimEndSec: number;
	fadeInSec: number;
	fadeOutSec: number;
	reversed: boolean;
	playbackRate: number;
	pitchShiftCents: number;
}

export interface AudioTrack {
	id: string;
	name: string;
	volume: number;
	pan: number;
	muted: boolean;
	solo: boolean;
	color: string;
	clips: AudioClip[];
	effects: TrackEffects;
}

export type TransportState = "stopped" | "playing" | "paused";

export interface Transport {
	state: TransportState;
	positionSec: number;
	loopEnabled: boolean;
	loopStartSec: number;
	loopEndSec: number;
}

export interface TimeSelection {
	trackId: string | null;
	startSec: number;
	endSec: number;
}

export interface ClipboardEntry {
	clip: AudioClip;
	sourceId: string;
}

export interface SpliceProject {
	id: string;
	name: string;
	sampleRate: number;
	tracks: AudioTrack[];
	transport: Transport;
	selection: TimeSelection | null;
	clipboard: ClipboardEntry[];
}

export interface WaveformPeaks {
	positive: Float32Array;
	negative: Float32Array;
	samplesPerBucket: number;
}

export interface SpliceProjectMeta {
	id: string;
	name: string;
	trackCount: number;
	updatedAt: number;
}

export interface SpliceProjectSaveData {
	project: Omit<SpliceProject, "clipboard">;
	sourcePaths: Record<string, string>;
}

export const TRACK_COLORS = [
	"#ef4444", "#f97316", "#eab308", "#22c55e",
	"#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899",
];

export const DEFAULT_COMPRESSOR: CompressorSettings = {
	threshold: -24,
	knee: 30,
	ratio: 4,
	attack: 0.003,
	release: 0.25,
	enabled: false,
};

export const DEFAULT_TRACK_EFFECTS: TrackEffects = {
	eq: [
		{ type: "lowshelf", frequency: 200, gain: 0, Q: 1 },
		{ type: "peaking", frequency: 1000, gain: 0, Q: 1 },
		{ type: "highshelf", frequency: 5000, gain: 0, Q: 1 },
	],
	gain: 1,
	reverbMix: 0,
	reverbEnabled: false,
	reverbPreset: "room",
	compressor: { ...DEFAULT_COMPRESSOR },
};

export function createDefaultProject(): SpliceProject {
	return {
		id: crypto.randomUUID(),
		name: "Untitled Project",
		sampleRate: 44100,
		tracks: [],
		transport: {
			state: "stopped",
			positionSec: 0,
			loopEnabled: false,
			loopStartSec: 0,
			loopEndSec: 0,
		},
		selection: null,
		clipboard: [],
	};
}

export function createTrack(name: string, colorIndex: number): AudioTrack {
	return {
		id: crypto.randomUUID(),
		name,
		volume: 1,
		pan: 0,
		muted: false,
		solo: false,
		color: TRACK_COLORS[colorIndex % TRACK_COLORS.length],
		clips: [],
		effects: {
			...DEFAULT_TRACK_EFFECTS,
			eq: [...DEFAULT_TRACK_EFFECTS.eq] as [EqBand, EqBand, EqBand],
			compressor: { ...DEFAULT_COMPRESSOR },
		},
	};
}

export function createClip(
	sourceId: string,
	trackId: string,
	offsetSec: number,
	durationSec: number,
): AudioClip {
	return {
		id: crypto.randomUUID(),
		sourceId,
		trackId,
		offsetSec,
		trimStartSec: 0,
		trimEndSec: durationSec,
		fadeInSec: 0,
		fadeOutSec: 0,
		reversed: false,
		playbackRate: 1,
		pitchShiftCents: 0,
	};
}

export function clipDuration(clip: AudioClip): number {
	return (clip.trimEndSec - clip.trimStartSec) / clip.playbackRate;
}

export function clipEndSec(clip: AudioClip): number {
	return clip.offsetSec + clipDuration(clip);
}
