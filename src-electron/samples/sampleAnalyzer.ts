import fsp from "node:fs/promises";
import type { SampleAnalysis } from "./sampleStore";

export async function analyzeSample(filePath: string): Promise<SampleAnalysis> {
	const stat = await fsp.stat(filePath);
	const fileSize = stat.size;

	let durationMs = 0;
	try {
		const { probeAudioDuration } = await import("../encoding/ffmpeg");
		const durationSec = await probeAudioDuration(filePath);
		durationMs = Math.round(durationSec * 1000);
	} catch {
		// fallback: estimate from file size (assume 44.1kHz 16-bit stereo WAV)
		const headerSize = 44;
		const bytesPerSample = 4; // 16-bit stereo
		const sampleRate = 44100;
		durationMs = Math.round(((fileSize - headerSize) / bytesPerSample / sampleRate) * 1000);
	}

	return {
		durationMs: Math.max(1, durationMs),
		fileSize,
		bpm: null,
		key: null,
	};
}
