export type MediaItemId = string;
export type SegmentKey = string;

export interface ClipTrim {
	inPoint: number;
	outPoint: number;
}

export interface ClipEffects {
	brightness: number;
	contrast: number;
	saturation: number;
	speed: number;
}

export const DEFAULT_EFFECTS: ClipEffects = {
	brightness: 1.0,
	contrast: 1.0,
	saturation: 1.0,
	speed: 1.0,
};

export const DEFAULT_IMAGE_DURATION = 5;

export interface EncoderConfig {
	codec: string;
	width: number;
	height: number;
	bitrate: number;
	framerate: number;
	crf: number;
	preset: string;
}

export const DEFAULT_CONFIG: EncoderConfig = {
	codec: "libx264",
	width: 1920,
	height: 1080,
	bitrate: 8_000_000,
	framerate: 30,
	crf: 18,
	preset: "fast",
};

export type TransitionType =
	| "none"
	// Basic
	| "crossfade"
	| "dissolve"
	| "fade_black"
	| "fade_white"
	| "fade_fast"
	| "fade_slow"
	| "fade_grays"
	// Wipes
	| "wipe_left"
	| "wipe_right"
	| "wipe_up"
	| "wipe_down"
	| "wipe_tl"
	| "wipe_tr"
	| "wipe_bl"
	| "wipe_br"
	// Slides
	| "slide_left"
	| "slide_right"
	| "slide_up"
	| "slide_down"
	// Cover
	| "cover_left"
	| "cover_right"
	| "cover_up"
	| "cover_down"
	// Reveal
	| "reveal_left"
	| "reveal_right"
	| "reveal_up"
	| "reveal_down"
	// Geometric
	| "circle_crop"
	| "circle_open"
	| "circle_close"
	| "rect_crop"
	| "radial"
	| "zoom_in"
	| "squeeze_h"
	| "squeeze_v"
	// Smooth
	| "smooth_left"
	| "smooth_right"
	| "smooth_up"
	| "smooth_down"
	// Blur
	| "hblur"
	// Diagonal
	| "diag_tl"
	| "diag_tr"
	| "diag_bl"
	| "diag_br"
	// Slice
	| "h_slice"
	| "v_slice"
	| "hr_slice"
	| "vu_slice"
	// Wind
	| "hl_wind"
	| "hr_wind"
	| "vu_wind"
	| "vd_wind"
	// Stylized
	| "pixelize"
	| "vert_open"
	| "vert_close"
	| "horz_open"
	| "horz_close"
	| "distance"
	| "custom";

export interface ClipTransition {
	type: TransitionType;
	durationMs: number;
	easing?: import("../editor/easings").EasingType;
}

export const DEFAULT_TRANSITION: ClipTransition = {
	type: "none",
	durationMs: 500,
};

export interface SpeedKeyframe {
	timeMs: number;
	speed: number;
}

export interface LoopRegion {
	inPointMs: number;
	outPointMs: number;
	repeatCount: number;
}

export interface TimelineClipInstance {
	id: string;
	mediaItemId: MediaItemId;
	trim: ClipTrim;
	effects: ClipEffects;
	loopCount: number;
	loopRegions?: LoopRegion[];
	speedMap?: SpeedKeyframe[];
}

export const DEFAULT_CLIP_INSTANCE_FIELDS = {
	loopCount: 1,
} as const;

export interface EncodeParams {
	mediaItemId: MediaItemId;
	sourcePath: string;
	trim: ClipTrim;
	effects: import("../video/effects/types").EffectInstance[];
}

export type EncodeStatus = "idle" | "queued" | "probing" | "encoding" | "done" | "error" | "cancelled";

export interface EncodeProgress {
	mediaItemId: MediaItemId;
	jobId: string;
	status: EncodeStatus;
	framesEncoded: number;
	totalFrames: number;
	speed: number;
	errorMessage?: string;
}

export interface TimelineClip {
	id: string;
	clipInstanceId: string;
	mediaItemId: MediaItemId;
	trim: ClipTrim;
	effects: import("../video/effects/types").EffectInstance[];
	startOnTimeline: number;
	trackIndex?: number;
}

export interface Timeline {
	clips: TimelineClip[];
	durationSeconds: number;
}

export type ExportStatus = "idle" | "preparing" | "muxing" | "done" | "error";

export interface ExportState {
	status: ExportStatus;
	progress: number;
	outputPath?: string;
	errorMessage?: string;
}
