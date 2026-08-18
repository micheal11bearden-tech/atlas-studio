import { nanoid } from "nanoid";
import type { EffectInstance } from "../effects/types";
import type { ClipTrim, SpeedKeyframe, LoopRegion } from "../../encoding/types";

// -- Track types --

export type TrackType = "video" | "audio" | "text" | "overlay";

interface TrackBase {
	id: string;
	type: TrackType;
	name: string;
	visible: boolean;
	locked: boolean;
}

export interface VideoClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	effects: EffectInstance[];
	loopCount: number;
	loopRegions?: LoopRegion[];
	speedMap?: SpeedKeyframe[];
	startMs: number;
}

export interface VideoTrack extends TrackBase {
	type: "video";
	clips: VideoClipInstance[];
}

export interface AudioClipInstance {
	id: string;
	mediaItemId: string;
	trim: ClipTrim;
	volume: number;
	fadeInMs: number;
	fadeOutMs: number;
	startMs: number;
}

export interface AudioTrack extends TrackBase {
	type: "audio";
	clips: AudioClipInstance[];
}

export interface TextClipInstance {
	id: string;
	text: string;
	startMs: number;
	durationMs: number;
}

export interface TextTrack extends TrackBase {
	type: "text";
	clips: TextClipInstance[];
}

export interface OverlayClipInstance {
	id: string;
	mediaItemId: string;
	startMs: number;
	durationMs: number;
}

export interface OverlayTrack extends TrackBase {
	type: "overlay";
	clips: OverlayClipInstance[];
}

export type Track = VideoTrack | AudioTrack | TextTrack | OverlayTrack;

// -- Factory functions --

export function createVideoTrack(name: string): VideoTrack {
	return { id: nanoid(8), type: "video", name, visible: true, locked: false, clips: [] };
}

export function createAudioTrack(name: string): AudioTrack {
	return { id: nanoid(8), type: "audio", name, visible: true, locked: false, clips: [] };
}

export function createTextTrack(name: string): TextTrack {
	return { id: nanoid(8), type: "text", name, visible: true, locked: false, clips: [] };
}

export function createOverlayTrack(name: string): OverlayTrack {
	return { id: nanoid(8), type: "overlay", name, visible: true, locked: false, clips: [] };
}

export function createVideoClip(mediaItemId: string, durationSec: number, startMs = 0): VideoClipInstance {
	return {
		id: nanoid(8),
		mediaItemId,
		trim: { inPoint: 0, outPoint: durationSec },
		effects: [],
		loopCount: 1,
		startMs,
	};
}

// -- Type guards --

export function isVideoTrack(t: Track): t is VideoTrack { return t.type === "video"; }
export function isAudioTrack(t: Track): t is AudioTrack { return t.type === "audio"; }
export function isTextTrack(t: Track): t is TextTrack { return t.type === "text"; }
export function isOverlayTrack(t: Track): t is OverlayTrack { return t.type === "overlay"; }
