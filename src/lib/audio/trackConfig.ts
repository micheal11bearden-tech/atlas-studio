export type TrackMode = "rhythm" | "melody";
export type TrackSource = "sample" | "synth" | "soundfont" | "ai";

export interface PianoNote {
	id: string;
	pitch: number;
	start: number;
	duration: number;
	velocity: number;
	glide?: boolean;
}

export interface SampleRef {
	id: string;
	name: string;
	buffer: AudioBuffer | null;
	category?: string;
}

export interface SfConfig {
	bank: number;
	program: number;
	channel: number;
}

export interface AiSourceConfig {
	prompt: string;
	buffer: AudioBuffer | null;
	generatedAt?: number;
}

export interface TrackConfig {
	id: string;
	name: string;
	mode: TrackMode;
	source: TrackSource;
	color: string;
	synthPatch?: any; // Will be SynthPatch from ./synth — using any to avoid circular import for now
	sampleRef?: SampleRef;
	soundfontConfig?: SfConfig;
	aiConfig?: AiSourceConfig;
	samplerConfig?: import("./sampler").SamplerConfig;
}

export interface TrackControl {
	volume: number;
	pan: number;
	muted: boolean;
	solo: boolean;
}

export interface TrackState {
	config: TrackConfig;
	control: TrackControl;
}

export interface TrackPatternData {
	grid: number[];
	noteGrid: number[];
	pianoNotes: PianoNote[];
	timingOffsets?: number[];
}

// ── Color palette ──────────────────────────────────────────

const PALETTE = [
	"#e74c3c", "#e67e22", "#f1c40f", "#2ecc71",
	"#3498db", "#e91e8c", "#9b59b6", "#00bcd4",
	"#ff5722", "#66bb6a", "#ab47bc", "#4dd0e1",
	"#f39c12", "#1abc9c", "#ff8a65", "#78909c",
];

let colorIndex = 0;

function nextColor(): string {
	const c = PALETTE[colorIndex % PALETTE.length];
	colorIndex++;
	return c;
}

// ── Factory functions ──────────────────────────────────────

let trackCounter = 0;

export interface CreateTrackOptions {
	name: string;
	mode?: TrackMode;
	source?: TrackSource;
	color?: string;
	synthPatch?: any;
	sampleRef?: SampleRef;
	soundfontConfig?: SfConfig;
}

export function createTrackConfig(opts: CreateTrackOptions): TrackConfig {
	return {
		id: `trk-${Date.now()}-${trackCounter++}`,
		name: opts.name,
		mode: opts.mode ?? "rhythm",
		source: opts.source ?? "sample",
		color: opts.color ?? nextColor(),
		synthPatch: opts.synthPatch,
		sampleRef: opts.sampleRef,
		soundfontConfig: opts.soundfontConfig,
	};
}

export function createTrackState(opts: CreateTrackOptions): TrackState {
	return {
		config: createTrackConfig(opts),
		control: {
			volume: 0.8,
			pan: 0,
			muted: false,
			solo: false,
		},
	};
}

export function createTrackPatternData(steps: number): TrackPatternData {
	return {
		grid: new Array(steps).fill(0),
		noteGrid: new Array(steps).fill(60),
		pianoNotes: [],
	};
}

export function resetColorIndex(): void {
	colorIndex = 0;
}
