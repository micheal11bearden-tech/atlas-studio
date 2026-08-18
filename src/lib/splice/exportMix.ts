import type { SpliceProject } from "./types";
import { clipDuration, clipEndSec } from "./types";
import { getBuffer } from "./bufferCache";
import { createImpulseResponse } from "./impulseResponses";

export async function renderMix(project: SpliceProject): Promise<AudioBuffer> {
	let totalDuration = 0;
	for (const track of project.tracks) {
		for (const clip of track.clips) {
			const end = clipEndSec(clip);
			if (end > totalDuration) totalDuration = end;
		}
	}
	totalDuration += 0.5;

	const sampleRate = project.sampleRate;
	const length = Math.ceil(totalDuration * sampleRate);
	const offline = new OfflineAudioContext(2, length, sampleRate);
	const master = offline.createGain();
	master.gain.value = 0.8;
	master.connect(offline.destination);

	const hasSolo = project.tracks.some((t) => t.solo);

	for (const track of project.tracks) {
		if (track.muted) continue;
		if (hasSolo && !track.solo) continue;

		const effects = track.effects;

		const eqLow = offline.createBiquadFilter();
		eqLow.type = "lowshelf";
		eqLow.frequency.value = effects.eq[0].frequency;
		eqLow.gain.value = effects.eq[0].gain;

		const eqMid = offline.createBiquadFilter();
		eqMid.type = "peaking";
		eqMid.frequency.value = effects.eq[1].frequency;
		eqMid.gain.value = effects.eq[1].gain;
		eqMid.Q.value = effects.eq[1].Q;

		const eqHigh = offline.createBiquadFilter();
		eqHigh.type = "highshelf";
		eqHigh.frequency.value = effects.eq[2].frequency;
		eqHigh.gain.value = effects.eq[2].gain;

		const dryGain = offline.createGain();
		dryGain.gain.value = 1 - effects.reverbMix;

		const convolver = offline.createConvolver();
		convolver.buffer = createImpulseResponse(offline, effects.reverbPreset);

		const wetGain = offline.createGain();
		wetGain.gain.value = effects.reverbEnabled ? effects.reverbMix : 0;

		const merger = offline.createGain();

		const compressor = offline.createDynamicsCompressor();
		if (effects.compressor.enabled) {
			compressor.threshold.value = effects.compressor.threshold;
			compressor.knee.value = effects.compressor.knee;
			compressor.ratio.value = effects.compressor.ratio;
			compressor.attack.value = effects.compressor.attack;
			compressor.release.value = effects.compressor.release;
		}

		const volumeGain = offline.createGain();
		volumeGain.gain.value = track.volume * effects.gain;

		const panner = offline.createStereoPanner();
		panner.pan.value = track.pan;

		eqLow.connect(eqMid).connect(eqHigh);
		eqHigh.connect(dryGain).connect(merger);
		eqHigh.connect(convolver).connect(wetGain).connect(merger);
		merger.connect(compressor).connect(volumeGain).connect(panner).connect(master);

		for (const clip of track.clips) {
			const buffer = getBuffer(clip.sourceId);
			if (!buffer) continue;

			const source = offline.createBufferSource();
			source.buffer = buffer;
			source.playbackRate.value = clip.playbackRate;

			const fadeGain = offline.createGain();
			source.connect(fadeGain).connect(eqLow);

			const dur = clipDuration(clip);
			const bufferOffset = clip.reversed
				? buffer.duration - clip.trimEndSec
				: clip.trimStartSec;

			source.start(clip.offsetSec, bufferOffset, dur * clip.playbackRate);

			if (clip.fadeInSec > 0) {
				fadeGain.gain.setValueAtTime(0, clip.offsetSec);
				fadeGain.gain.linearRampToValueAtTime(1, clip.offsetSec + clip.fadeInSec);
			}
			if (clip.fadeOutSec > 0) {
				const fadeStart = clip.offsetSec + dur - clip.fadeOutSec;
				fadeGain.gain.setValueAtTime(1, fadeStart);
				fadeGain.gain.linearRampToValueAtTime(0, fadeStart + clip.fadeOutSec);
			}
		}
	}

	return offline.startRendering();
}

export function encodeWav(buffer: AudioBuffer): ArrayBuffer {
	const numChannels = buffer.numberOfChannels;
	const sampleRate = buffer.sampleRate;
	const length = buffer.length;
	const bytesPerSample = 2;
	const blockAlign = numChannels * bytesPerSample;
	const dataSize = length * blockAlign;
	const headerSize = 44;

	const arrayBuffer = new ArrayBuffer(headerSize + dataSize);
	const view = new DataView(arrayBuffer);

	writeString(view, 0, "RIFF");
	view.setUint32(4, 36 + dataSize, true);
	writeString(view, 8, "WAVE");

	writeString(view, 12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, numChannels, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * blockAlign, true);
	view.setUint16(32, blockAlign, true);
	view.setUint16(34, bytesPerSample * 8, true);

	writeString(view, 36, "data");
	view.setUint32(40, dataSize, true);

	const channels: Float32Array[] = [];
	for (let ch = 0; ch < numChannels; ch++) {
		channels.push(buffer.getChannelData(ch));
	}

	let offset = 44;
	for (let i = 0; i < length; i++) {
		for (let ch = 0; ch < numChannels; ch++) {
			const sample = Math.max(-1, Math.min(1, channels[ch][i]));
			const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
			view.setInt16(offset, int16, true);
			offset += 2;
		}
	}

	return arrayBuffer;
}

function writeString(view: DataView, offset: number, str: string): void {
	for (let i = 0; i < str.length; i++) {
		view.setUint8(offset + i, str.charCodeAt(i));
	}
}
