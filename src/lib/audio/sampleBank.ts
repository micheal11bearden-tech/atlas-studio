import { getContext, getTrackDest } from "./engine";

// ── Types ──────────────────────────────────────────────────

export interface LoadedSample {
	name: string;
	buffer: AudioBuffer;
	path: string;
}

// ── Storage ────────────────────────────────────────────────

const sampleMap = new Map<number, LoadedSample>();

// ── Public API ─────────────────────────────────────────────

/**
 * Load a File as an AudioBuffer and store it for the given track.
 */
export async function loadSample(track: number, file: File): Promise<LoadedSample> {
	const ctx = getContext();
	const arrayBuf = await file.arrayBuffer();
	const buffer = await ctx.decodeAudioData(arrayBuf);
	const sample: LoadedSample = {
		name: file.name,
		buffer,
		path: file.name,
	};
	sampleMap.set(track, sample);
	return sample;
}

/**
 * Get the loaded sample for a track, or undefined if none.
 */
export function getSample(track: number): LoadedSample | undefined {
	return sampleMap.get(track);
}

/**
 * Remove the loaded sample for a track.
 */
export function clearSample(track: number): void {
	sampleMap.delete(track);
}

/**
 * Returns true if a sample is loaded for the given track.
 */
export function hasSample(track: number): boolean {
	return sampleMap.has(track);
}

/**
 * Play the loaded sample for a track.
 * @param track   Track index.
 * @param time    AudioContext time to schedule playback (defaults to currentTime).
 * @param velocity Gain multiplier 0–1 (default 1).
 * @param note    MIDI note number for pitch-shift — rate relative to C4 (60).
 */
export function playSample(
	track: number,
	time?: number,
	velocity = 1,
	note?: number,
): void {
	const sample = sampleMap.get(track);
	if (!sample) return;

	const ctx = getContext();
	const dest = getTrackDest(track);
	const t = time ?? ctx.currentTime;

	const src = ctx.createBufferSource();
	src.buffer = sample.buffer;

	// Pitch shift: playbackRate = 2^((note - 60) / 12)
	if (note !== undefined && note !== 60) {
		src.playbackRate.value = Math.pow(2, (note - 60) / 12);
	}

	const gainNode = ctx.createGain();
	gainNode.gain.value = Math.max(0, Math.min(1, velocity));

	src.connect(gainNode).connect(dest);
	src.start(t);
}
