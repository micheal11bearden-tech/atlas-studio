import { nanoid } from "nanoid";
import type { Track, VideoClipInstance } from "./types";

export function addClipToTrack<T extends Track>(track: T, clip: T["clips"][number]): T {
	return { ...track, clips: [...track.clips, clip] } as T;
}

export function removeClipFromTrack<T extends Track>(track: T, clipId: string): T {
	return { ...track, clips: track.clips.filter((c: { id: string }) => c.id !== clipId) } as T;
}

export function moveClipInTrack<T extends Track>(track: T, fromIndex: number, toIndex: number): T {
	if (fromIndex === toIndex) return track;
	const clips = [...track.clips];
	const [moved] = clips.splice(fromIndex, 1);
	clips.splice(toIndex, 0, moved);
	return { ...track, clips } as T;
}

export function splitVideoClip(
	clip: VideoClipInstance,
	splitAtSec: number,
): [VideoClipInstance, VideoClipInstance] {
	const clamped = Math.max(
		clip.trim.inPoint + 0.001,
		Math.min(splitAtSec, clip.trim.outPoint - 0.001),
	);
	const left: VideoClipInstance = {
		...clip,
		id: nanoid(8),
		trim: { inPoint: clip.trim.inPoint, outPoint: clamped },
	};
	const right: VideoClipInstance = {
		...clip,
		id: nanoid(8),
		trim: { inPoint: clamped, outPoint: clip.trim.outPoint },
		startMs: clip.startMs + (clamped - clip.trim.inPoint) * 1000,
	};
	return [left, right];
}

export function addTrack(tracks: Track[], track: Track): Track[] {
	return [...tracks, track];
}

export function removeTrack(tracks: Track[], trackId: string): Track[] {
	return tracks.filter((t) => t.id !== trackId);
}

export function moveTrack(tracks: Track[], fromIndex: number, toIndex: number): Track[] {
	if (fromIndex === toIndex) return tracks;
	const result = [...tracks];
	const [moved] = result.splice(fromIndex, 1);
	result.splice(toIndex, 0, moved);
	return result;
}
