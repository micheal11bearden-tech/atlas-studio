import type { WaveformPeaks } from "./types";

export function extractPeaks(buffer: AudioBuffer, samplesPerBucket: number): WaveformPeaks {
	const channelCount = buffer.numberOfChannels;
	const length = buffer.length;
	const buckets = Math.ceil(length / samplesPerBucket);

	const positive = new Float32Array(buckets);
	const negative = new Float32Array(buckets);

	const channels: Float32Array[] = [];
	for (let c = 0; c < channelCount; c++) {
		channels.push(buffer.getChannelData(c));
	}

	for (let b = 0; b < buckets; b++) {
		const start = b * samplesPerBucket;
		const end = Math.min(start + samplesPerBucket, length);
		let max = -1;
		let min = 1;

		for (let i = start; i < end; i++) {
			for (let c = 0; c < channelCount; c++) {
				const v = channels[c][i];
				if (v > max) max = v;
				if (v < min) min = v;
			}
		}

		positive[b] = max;
		negative[b] = min;
	}

	return { positive, negative, samplesPerBucket };
}
