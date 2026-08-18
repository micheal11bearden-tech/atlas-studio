import { nanoid } from "nanoid";
import type { LegacyEditorStateV1 } from "../../editor/types";
import type { TimelineClipInstance, ClipEffects } from "../../encoding/types";
import { DEFAULT_EFFECTS } from "../../encoding/types";
import type { VideoClipInstance } from "./types";
import { createVideoTrack } from "./types";
import type { EffectInstance } from "../effects/types";
import type { EditorStateV2 } from "./editorStateV2";

function legacyEffectsToChain(fx: ClipEffects): EffectInstance[] {
	const chain: EffectInstance[] = [];
	if (fx.brightness !== DEFAULT_EFFECTS.brightness) {
		chain.push({ id: nanoid(8), type: "brightness", params: { amount: fx.brightness }, enabled: true });
	}
	if (fx.contrast !== DEFAULT_EFFECTS.contrast) {
		chain.push({ id: nanoid(8), type: "contrast", params: { amount: fx.contrast }, enabled: true });
	}
	if (fx.saturation !== DEFAULT_EFFECTS.saturation) {
		chain.push({ id: nanoid(8), type: "saturation", params: { amount: fx.saturation }, enabled: true });
	}
	if (fx.speed !== DEFAULT_EFFECTS.speed) {
		chain.push({ id: nanoid(8), type: "speed", params: { amount: fx.speed }, enabled: true });
	}
	return chain;
}

function legacyClipToVideoClip(clip: TimelineClipInstance): VideoClipInstance {
	return {
		id: clip.id,
		mediaItemId: clip.mediaItemId,
		trim: { ...clip.trim },
		effects: legacyEffectsToChain(clip.effects),
		loopCount: clip.loopCount,
		loopRegions: clip.loopRegions?.map((r) => ({ ...r })),
		speedMap: clip.speedMap?.map((k) => ({ ...k })),
		startMs: 0,
	};
}

export function migrateV1toV2(legacy: LegacyEditorStateV1): EditorStateV2 {
	const track = createVideoTrack("Video 1");
	track.clips = legacy.timelineClips.map(legacyClipToVideoClip);

	return {
		version: 2,
		mediaItems: legacy.mediaItems,
		tracks: [track],
		selectedClipId: legacy.selectedClipId,
		selectedTrackId: track.id,
		clipTransitions: legacy.clipTransitions,
		clipDurations: legacy.clipDurations,
		clipFps: legacy.clipFps,
		customTransitions: {},
	};
}
