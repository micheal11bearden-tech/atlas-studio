// ── Beat Sync ─────────────────────────────────────────────
// Pure utility library for syncing video cuts to musical beats.
// All functions work with typed arrays and plain numbers — no DOM required.
//
// Time unit conventions:
//   - generateBeatGrid, detectBeats, estimateBpm   → seconds (s)
//   - snapCutsToBeats, suggestCutPoints            → milliseconds (ms)

// ── Types ─────────────────────────────────────────────────

export interface BeatDetectOptions {
	/** Number of samples per analysis window. Default: 1024 */
	windowSize?: number;
	/** Number of samples to advance per step. Default: 512 */
	hopSize?: number;
	/** Energy multiplier over running average to trigger an onset. Default: 1.5 */
	threshold?: number;
	/** Minimum gap between detected beats in seconds. Default: 0.15 */
	minIntervalSec?: number;
	/** Running average decay factor per hop. Default: 0.99 */
	decayFactor?: number;
}

export interface BeatSyncResult {
	/** Beat times in seconds */
	beats: number[];
	/** Estimated BPM */
	bpm: number;
	/** Detection confidence in range [0, 1] */
	confidence: number;
}

// ── generateBeatGrid ──────────────────────────────────────

/**
 * Generate an array of beat timestamps (in seconds) at the given BPM.
 *
 * @param bpm          Beats per minute. Must be > 0.
 * @param durationSec  Total duration to generate beats for.
 * @param offsetSec    Start offset in seconds. Default: 0.
 * @returns            Array of beat timestamps in seconds.
 */
export function generateBeatGrid(
	bpm: number,
	durationSec: number,
	offsetSec = 0,
): number[] {
	if (bpm <= 0 || durationSec <= 0) return [];

	const interval = 60 / bpm;
	const beats: number[] = [];

	for (let t = offsetSec; t <= durationSec + 1e-9; t += interval) {
		const rounded = Math.round(t * 1e6) / 1e6; // avoid floating-point drift
		beats.push(rounded);
	}

	return beats;
}

// ── detectBeats ───────────────────────────────────────────

/**
 * Detect beat onsets in raw audio data using RMS energy analysis.
 *
 * @param audioData   Mono audio samples as Float32Array.
 * @param sampleRate  Sample rate in Hz (e.g. 44100).
 * @param options     Optional tuning parameters.
 * @returns           Array of beat timestamps in seconds.
 */
export function detectBeats(
	audioData: Float32Array,
	sampleRate: number,
	options?: BeatDetectOptions,
): number[] {
	const windowSize = options?.windowSize ?? 1024;
	const hopSize = options?.hopSize ?? 512;
	const threshold = options?.threshold ?? 1.5;
	const minIntervalSec = options?.minIntervalSec ?? 0.15;
	const decayFactor = options?.decayFactor ?? 0.99;

	if (audioData.length === 0 || sampleRate <= 0) return [];

	const minIntervalSamples = minIntervalSec * sampleRate;
	const beats: number[] = [];
	let runningAvg = 0;
	let lastBeatSample = -Infinity;

	for (let start = 0; start + windowSize <= audioData.length; start += hopSize) {
		// Compute RMS energy for this window
		let sumSq = 0;
		for (let i = start; i < start + windowSize; i++) {
			sumSq += audioData[i] * audioData[i];
		}
		const rms = Math.sqrt(sumSq / windowSize);

		// Bootstrap the running average on the first window
		if (runningAvg === 0) {
			runningAvg = rms;
		}

		// Onset detection: energy spike above threshold * running average
		const centerSample = start + windowSize / 2;
		if (
			rms > threshold * runningAvg &&
			rms > 0 &&
			centerSample - lastBeatSample >= minIntervalSamples
		) {
			beats.push(centerSample / sampleRate);
			lastBeatSample = centerSample;
		}

		// Decay running average toward current RMS
		runningAvg = decayFactor * runningAvg + (1 - decayFactor) * rms;
	}

	return beats;
}

// ── snapCutsToBeats ───────────────────────────────────────

/**
 * Snap cut points to the nearest beat within a maximum tolerance.
 *
 * @param cutTimesMs   Cut timestamps in milliseconds.
 * @param beatTimesMs  Beat timestamps in milliseconds.
 * @param maxSnapMs    Maximum distance allowed for snapping. Default: 200ms.
 * @returns            Snapped cut timestamps in milliseconds.
 */
export function snapCutsToBeats(
	cutTimesMs: number[],
	beatTimesMs: number[],
	maxSnapMs = 200,
): number[] {
	if (cutTimesMs.length === 0 || beatTimesMs.length === 0) return [...cutTimesMs];

	return cutTimesMs.map((cut) => {
		let nearestBeat = beatTimesMs[0];
		let nearestDist = Math.abs(cut - beatTimesMs[0]);

		for (let i = 1; i < beatTimesMs.length; i++) {
			const dist = Math.abs(cut - beatTimesMs[i]);
			if (dist < nearestDist) {
				nearestDist = dist;
				nearestBeat = beatTimesMs[i];
			}
		}

		return nearestDist <= maxSnapMs ? nearestBeat : cut;
	});
}

// ── suggestCutPoints ──────────────────────────────────────

/**
 * Suggest cut points by sub-sampling a beat grid.
 *
 * @param beatTimesMs    Beat timestamps in milliseconds.
 * @param clipDurationMs Maximum duration — cuts beyond this are excluded.
 * @param cutsPerBar     How many cuts per 4-beat bar. Default: 1 (every 4 beats).
 *                       1 → every bar, 2 → every 2 beats, 4 → every beat.
 * @returns              Suggested cut timestamps in milliseconds.
 */
export function suggestCutPoints(
	beatTimesMs: number[],
	clipDurationMs: number,
	cutsPerBar = 1,
): number[] {
	if (beatTimesMs.length === 0 || clipDurationMs <= 0) return [];

	// Stride = how many beats to skip between cuts
	// cutsPerBar=1 → every 4 beats, cutsPerBar=2 → every 2 beats, cutsPerBar=4 → every beat
	const stride = Math.max(1, Math.round(4 / cutsPerBar));
	const cuts: number[] = [];

	for (let i = 0; i < beatTimesMs.length; i += stride) {
		const t = beatTimesMs[i];
		if (t <= clipDurationMs) {
			cuts.push(t);
		}
	}

	return cuts;
}

// ── estimateBpm ───────────────────────────────────────────

/**
 * Estimate BPM and detection confidence from an array of beat timestamps.
 *
 * @param beatTimes  Beat timestamps in seconds.
 * @returns          Estimated BPM and a confidence score in [0, 1].
 */
export function estimateBpm(beatTimes: number[]): { bpm: number; confidence: number } {
	if (beatTimes.length < 2) return { bpm: 0, confidence: 0 };

	// Compute inter-beat intervals
	const intervals: number[] = [];
	for (let i = 1; i < beatTimes.length; i++) {
		const interval = beatTimes[i] - beatTimes[i - 1];
		if (interval > 0) intervals.push(interval);
	}

	if (intervals.length === 0) return { bpm: 0, confidence: 0 };

	// Median interval
	const sorted = [...intervals].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	const median = sorted.length % 2 === 0
		? (sorted[mid - 1] + sorted[mid]) / 2
		: sorted[mid];

	if (median <= 0) return { bpm: 0, confidence: 0 };

	const bpm = 60 / median;

	// Confidence: 1 - coefficient_of_variation (std dev / mean), clamped [0, 1]
	const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
	const variance = intervals.reduce((sum, x) => sum + (x - mean) ** 2, 0) / intervals.length;
	const stddev = Math.sqrt(variance);
	const cv = mean > 0 ? stddev / mean : 1;
	const confidence = Math.max(0, Math.min(1, 1 - cv));

	return { bpm, confidence };
}
