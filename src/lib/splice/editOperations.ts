import type { AudioClip, AudioTrack, TimeSelection, ClipboardEntry, SpliceProject } from "./types";
import { clipDuration, clipEndSec } from "./types";
import { getBuffer } from "./bufferCache";

export function splitClipAtPosition(
	track: AudioTrack,
	clipId: string,
	positionSec: number,
): AudioTrack {
	const idx = track.clips.findIndex((c) => c.id === clipId);
	if (idx === -1) return track;

	const clip = track.clips[idx];
	const relPos = positionSec - clip.offsetSec;
	const dur = clipDuration(clip);
	if (relPos <= 0 || relPos >= dur) return track;

	const splitPoint = clip.trimStartSec + relPos * clip.playbackRate;

	const left: AudioClip = {
		...clip,
		id: crypto.randomUUID(),
		trimEndSec: splitPoint,
		fadeOutSec: 0,
	};

	const right: AudioClip = {
		...clip,
		id: crypto.randomUUID(),
		offsetSec: positionSec,
		trimStartSec: splitPoint,
		fadeInSec: 0,
	};

	const newClips = [...track.clips];
	newClips.splice(idx, 1, left, right);
	return { ...track, clips: newClips };
}

export function trimClipStart(clip: AudioClip, newStartSec: number): AudioClip {
	const delta = newStartSec - clip.offsetSec;
	const newTrimStart = clip.trimStartSec + delta * clip.playbackRate;
	return {
		...clip,
		offsetSec: newStartSec,
		trimStartSec: Math.max(0, newTrimStart),
	};
}

export function trimClipEnd(clip: AudioClip, newEndSec: number): AudioClip {
	const newDuration = newEndSec - clip.offsetSec;
	const newTrimEnd = clip.trimStartSec + newDuration * clip.playbackRate;
	return {
		...clip,
		trimEndSec: newTrimEnd,
	};
}

export function addFadeIn(clip: AudioClip, durationSec: number): AudioClip {
	return { ...clip, fadeInSec: Math.min(durationSec, clipDuration(clip)) };
}

export function addFadeOut(clip: AudioClip, durationSec: number): AudioClip {
	return { ...clip, fadeOutSec: Math.min(durationSec, clipDuration(clip)) };
}

export function reverseClip(clip: AudioClip): AudioClip {
	return { ...clip, reversed: !clip.reversed };
}

export function timeStretchClip(clip: AudioClip, newRate: number): AudioClip {
	return { ...clip, playbackRate: Math.max(0.25, Math.min(4, newRate)) };
}

export function pitchShiftClip(clip: AudioClip, cents: number): AudioClip {
	return { ...clip, pitchShiftCents: cents };
}

export function deleteSelection(
	project: SpliceProject,
	selection: TimeSelection,
): SpliceProject {
	const tracks = project.tracks.map((track) => {
		if (selection.trackId != null && selection.trackId !== track.id) return track;

		const newClips: AudioClip[] = [];
		for (const clip of track.clips) {
			const cEnd = clipEndSec(clip);
			if (clip.offsetSec >= selection.endSec || cEnd <= selection.startSec) {
				newClips.push(clip);
			} else if (clip.offsetSec >= selection.startSec && cEnd <= selection.endSec) {
				continue;
			} else if (clip.offsetSec < selection.startSec && cEnd > selection.endSec) {
				const result = splitClipAtPosition(
					{ ...track, clips: [clip] },
					clip.id,
					selection.startSec,
				);
				const secondClip = result.clips[1];
				if (secondClip) {
					const result2 = splitClipAtPosition(
						{ ...track, clips: [secondClip] },
						secondClip.id,
						selection.endSec,
					);
					newClips.push(result.clips[0]);
					if (result2.clips[1]) newClips.push(result2.clips[1]);
				} else {
					newClips.push(result.clips[0]);
				}
			} else if (clip.offsetSec < selection.startSec) {
				newClips.push(trimClipEnd(clip, selection.startSec));
			} else {
				const trimmed = trimClipStart(clip, selection.endSec);
				newClips.push(trimmed);
			}
		}
		return { ...track, clips: newClips };
	});

	return { ...project, tracks };
}

export function cutSelection(
	project: SpliceProject,
	selection: TimeSelection,
): { project: SpliceProject; clipboard: ClipboardEntry[] } {
	const clipboard = copySelection(project, selection);
	const updated = deleteSelection(project, selection);
	return { project: updated, clipboard };
}

export function copySelection(
	project: SpliceProject,
	selection: TimeSelection,
): ClipboardEntry[] {
	const entries: ClipboardEntry[] = [];

	for (const track of project.tracks) {
		if (selection.trackId != null && selection.trackId !== track.id) continue;

		for (const clip of track.clips) {
			const cEnd = clipEndSec(clip);
			if (clip.offsetSec >= selection.endSec || cEnd <= selection.startSec) continue;

			const copyClip = { ...clip };
			if (clip.offsetSec < selection.startSec) {
				const delta = selection.startSec - clip.offsetSec;
				copyClip.trimStartSec = clip.trimStartSec + delta * clip.playbackRate;
				copyClip.offsetSec = 0;
			} else {
				copyClip.offsetSec = clip.offsetSec - selection.startSec;
			}
			if (cEnd > selection.endSec) {
				const delta = cEnd - selection.endSec;
				copyClip.trimEndSec = clip.trimEndSec - delta * clip.playbackRate;
			}
			copyClip.id = crypto.randomUUID();
			entries.push({ clip: copyClip, sourceId: clip.sourceId });
		}
	}

	return entries;
}

export function pasteClipboard(
	project: SpliceProject,
	clipboard: ClipboardEntry[],
	targetTrackId: string,
	positionSec: number,
): SpliceProject {
	const tracks = project.tracks.map((track) => {
		if (track.id !== targetTrackId) return track;

		const newClips = [...track.clips];
		for (const entry of clipboard) {
			newClips.push({
				...entry.clip,
				id: crypto.randomUUID(),
				trackId: targetTrackId,
				offsetSec: positionSec + entry.clip.offsetSec,
			});
		}
		return { ...track, clips: newClips };
	});

	return { ...project, tracks };
}

export function normalizeClip(clip: AudioClip): AudioClip {
	const buffer = getBuffer(clip.sourceId);
	if (!buffer) return clip;

	let peak = 0;
	for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
		const data = buffer.getChannelData(ch);
		const startSample = Math.floor(clip.trimStartSec * buffer.sampleRate);
		const endSample = Math.floor(clip.trimEndSec * buffer.sampleRate);
		for (let i = startSample; i < endSample && i < data.length; i++) {
			const abs = Math.abs(data[i]);
			if (abs > peak) peak = abs;
		}
	}

	if (peak === 0 || peak >= 0.99) return clip;
	return { ...clip, playbackRate: clip.playbackRate };
}
