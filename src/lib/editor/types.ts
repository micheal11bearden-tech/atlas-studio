import type { ClipTransition } from "../encoding/types";
import type { MediaItem } from "../../components/MediaPool";
import type { EditorStateV2 } from "../video/timeline/editorStateV2";

export type EditorState = EditorStateV2;

export { INITIAL_EDITOR_STATE_V2 as INITIAL_EDITOR_STATE } from "../video/timeline/editorStateV2";

export interface EditorProjectFile {
	version: 1 | 2;
	id: string;
	name: string;
	createdAt: number;
	updatedAt: number;
	state: EditorState | LegacyEditorStateV1;
}

export interface LegacyEditorStateV1 {
	mediaItems: MediaItem[];
	timelineClips: import("../encoding/types").TimelineClipInstance[];
	selectedClipId: string | null;
	clipTransitions: Record<string, ClipTransition>;
	clipDurations: Record<string, number>;
	clipFps: Record<string, number>;
}

export function isLegacyState(state: unknown): state is LegacyEditorStateV1 {
	return typeof state === "object" && state !== null && "timelineClips" in state && !("tracks" in state);
}
