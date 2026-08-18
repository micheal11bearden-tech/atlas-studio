import type { MediaItem } from "../../../components/MediaPool";
import type { ClipTransition } from "../../encoding/types";
import type { Track } from "./types";
import type { TransitionScene } from "../transitions/types";

export interface EditorStateV2 {
	version: 2;
	mediaItems: MediaItem[];
	tracks: Track[];
	selectedClipId: string | null;
	selectedTrackId: string | null;
	clipTransitions: Record<string, ClipTransition>;
	clipDurations: Record<string, number>;
	clipFps: Record<string, number>;
	customTransitions: Record<string, TransitionScene>;
}

export const INITIAL_EDITOR_STATE_V2: EditorStateV2 = {
	version: 2,
	mediaItems: [],
	tracks: [],
	selectedClipId: null,
	selectedTrackId: null,
	clipTransitions: {},
	clipDurations: {},
	clipFps: {},
	customTransitions: {},
};
