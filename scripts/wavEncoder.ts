// WAV file encoder — writes 16-bit PCM mono WAV files

import fs from "node:fs";
import path from "node:path";

export function encodeWav(samples: Float32Array, sampleRate: number = 44100): Buffer {
	const numChannels = 1;
	const bitsPerSample = 16;
	const bytesPerSample = bitsPerSample / 8;
	const blockAlign = numChannels * bytesPerSample;
	const byteRate = sampleRate * blockAlign;
	const dataSize = samples.length * blockAlign;
	const headerSize = 44;

	const buf = Buffer.alloc(headerSize + dataSize);

	buf.write("RIFF", 0);
	buf.writeUInt32LE(36 + dataSize, 4);
	buf.write("WAVE", 8);
	buf.write("fmt ", 12);
	buf.writeUInt32LE(16, 16);
	buf.writeUInt16LE(1, 20);
	buf.writeUInt16LE(numChannels, 22);
	buf.writeUInt32LE(sampleRate, 24);
	buf.writeUInt32LE(byteRate, 28);
	buf.writeUInt16LE(blockAlign, 30);
	buf.writeUInt16LE(bitsPerSample, 32);
	buf.write("data", 36);
	buf.writeUInt32LE(dataSize, 40);

	for (let i = 0; i < samples.length; i++) {
		const clamped = Math.max(-1, Math.min(1, samples[i]));
		const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF;
		buf.writeInt16LE(Math.round(int16), headerSize + i * 2);
	}

	return buf;
}

export function writeWav(
	filePath: string,
	samples: Float32Array,
	sampleRate: number = 44100,
): void {
	fs.mkdirSync(path.dirname(filePath), { recursive: true });
	fs.writeFileSync(filePath, encodeWav(samples, sampleRate));
}
