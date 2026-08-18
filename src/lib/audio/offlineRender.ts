import { KITS } from "./drumSynth";
import { DEFAULT_TRACK_NOTES } from "./notes";
import { SynthEngine, type SynthPatch, DEFAULT_PATCH } from "./synth";
import { createEffect, type EffectConfig } from "./effects";
import { hasSample, getSample } from "./sampleBank";
import type { PianoNote, TrackState, TrackPatternData } from "./trackConfig";
import { tickToSeconds } from "./ticks";

// ── Types ──────────────────────────────────────────────────

export interface RenderOptions {
	bpm: number;
	swing: number;
	kitIndex: number;
	pattern: number[][];
	notePattern: number[][];
	pianoNotes?: PianoNote[][];
	steps: number;
	bars: number;
	trackVolumes?: number[];
	trackPans?: number[];
	trackMuted?: boolean[];
	trackSolo?: boolean[];
	trackEffects?: EffectConfig[][];
	trackPatches?: SynthPatch[];
	masterVolume?: number;
	sampleRate?: number;
	onProgress?: (pct: number) => void;
}

// ── WAV encoding ───────────────────────────────────────────

function encodeWav(buffer: AudioBuffer): Blob {
	const numChannels = buffer.numberOfChannels;
	const sampleRate = buffer.sampleRate;
	const numSamples = buffer.length;
	const bytesPerSample = 2;
	const dataSize = numSamples * numChannels * bytesPerSample;
	const headerSize = 44;
	const totalSize = headerSize + dataSize;

	const arrayBuf = new ArrayBuffer(totalSize);
	const view = new DataView(arrayBuf);

	function writeStr(offset: number, str: string) {
		for (let i = 0; i < str.length; i++) {
			view.setUint8(offset + i, str.charCodeAt(i));
		}
	}

	writeStr(0, "RIFF");
	view.setUint32(4, totalSize - 8, true);
	writeStr(8, "WAVE");
	writeStr(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, numChannels, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
	view.setUint16(32, numChannels * bytesPerSample, true);
	view.setUint16(34, 16, true);
	writeStr(36, "data");
	view.setUint32(40, dataSize, true);

	const channels: Float32Array[] = [];
	for (let c = 0; c < numChannels; c++) {
		channels.push(buffer.getChannelData(c));
	}

	let offset = 44;
	for (let i = 0; i < numSamples; i++) {
		for (let c = 0; c < numChannels; c++) {
			const sample = Math.max(-1, Math.min(1, channels[c][i]));
			const int16 = sample < 0 ? sample * 32768 : sample * 32767;
			view.setInt16(offset, Math.round(int16), true);
			offset += 2;
		}
	}

	return new Blob([arrayBuf], { type: "audio/wav" });
}

// ── Offline mixer channel ──────────────────────────────────

interface OfflineChannel {
	gain: GainNode;
	pan: StereoPannerNode;
	synth: SynthEngine | null;
}

function buildOfflineMixer(
	ctx: OfflineAudioContext,
	master: GainNode,
	options: RenderOptions,
): OfflineChannel[] {
	const TRACKS = 16;
	const channels: OfflineChannel[] = [];

	for (let i = 0; i < TRACKS; i++) {
		const gain = ctx.createGain();
		const pan = ctx.createStereoPanner();

		const vol = options.trackVolumes?.[i] ?? 1;
		const panVal = options.trackPans?.[i] ?? 0;
		const muted = options.trackMuted?.[i] ?? false;

		const anySolo = options.trackSolo?.some((s) => s) ?? false;
		const solo = options.trackSolo?.[i] ?? false;
		const effectiveMute = muted || (anySolo && !solo);

		gain.gain.value = effectiveMute ? 0 : vol;
		pan.pan.value = Math.max(-1, Math.min(1, panVal));

		// Build effect chain for this track
		const effectConfigs = options.trackEffects?.[i] ?? [];
		const enabledEffects = effectConfigs
			.filter((c) => c.enabled)
			.map((c) => createEffect(ctx as unknown as AudioContext, c));

		if (enabledEffects.length === 0) {
			gain.connect(pan).connect(master);
		} else {
			gain.connect(enabledEffects[0].input);
			for (let e = 0; e < enabledEffects.length - 1; e++) {
				enabledEffects[e].output.connect(enabledEffects[e + 1].input);
			}
			enabledEffects[enabledEffects.length - 1].output.connect(pan);
			pan.connect(master);
		}

		// Create synth engine for melodic tracks
		const isMelodic = i >= 8;
		const patch = options.trackPatches?.[i] ?? DEFAULT_PATCH;
		const synth = isMelodic
			? new SynthEngine(ctx as unknown as AudioContext, gain, patch)
			: null;

		channels.push({ gain, pan, synth });
	}

	return channels;
}

// ── Public API ─────────────────────────────────────────────

export async function renderToWav(options: RenderOptions): Promise<Blob> {
	const {
		bpm,
		swing,
		kitIndex,
		pattern,
		notePattern,
		pianoNotes,
		steps,
		bars,
		masterVolume = 0.8,
		sampleRate = 44100,
		onProgress,
	} = options;

	const kit = KITS[kitIndex] ?? KITS[0];
	const numTracks = pattern.length;
	const baseStep = (60 / bpm) / 4;

	// Calculate duration: bars repetitions of the pattern + tail buffer
	const patternDuration = steps * baseStep;
	const totalDuration = bars * patternDuration + 2;

	const frameCount = Math.ceil(totalDuration * sampleRate);
	const offlineCtx = new OfflineAudioContext(2, frameCount, sampleRate);

	// Build mixer
	const master = offlineCtx.createGain();
	master.gain.value = masterVolume;
	master.connect(offlineCtx.destination);

	const channels = buildOfflineMixer(offlineCtx, master, options);

	onProgress?.(5);

	// Schedule step grid events
	const totalSteps = bars * steps;
	for (let globalStep = 0; globalStep < totalSteps; globalStep++) {
		const step = globalStep % steps;

		// Compute absolute time with swing
		let t = 0;
		for (let s = 0; s < globalStep; s++) {
			const sLocal = s % steps;
			let swingOffset = 0;
			if (sLocal % 2 === 1) {
				swingOffset = (swing - 50) / 50 * baseStep * 0.5;
			}
			t += baseStep + swingOffset;
		}

		for (let track = 0; track < numTracks; track++) {
			const vel = pattern[track]?.[step] ?? 0;
			if (vel <= 0) continue;
			const velocity = vel / 127;
			const note = notePattern[track]?.[step];
			const ch = channels[track];

			if (track >= 8 && ch.synth) {
				const midiNote = (note && note > 0) ? note : (DEFAULT_TRACK_NOTES[track] ?? 60);
				ch.synth.triggerNote(midiNote, velocity, baseStep * 0.9, t);
			} else if (hasSample(track)) {
				const sample = getSample(track);
				if (sample) {
					const src = offlineCtx.createBufferSource();
					src.buffer = sample.buffer;
					if (note && note !== 60) {
						src.playbackRate.value = Math.pow(2, (note - 60) / 12);
					}
					const g = offlineCtx.createGain();
					g.gain.value = velocity;
					src.connect(g).connect(ch.gain);
					src.start(t);
				}
			} else {
				const soundFn = kit.sounds[track];
				if (soundFn) {
					soundFn(offlineCtx as unknown as AudioContext, ch.gain, t, velocity, note || undefined);
				}
			}
		}
	}

	onProgress?.(20);

	// Schedule piano roll notes
	if (pianoNotes) {
		for (let track = 0; track < numTracks; track++) {
			const trackNotes = pianoNotes[track];
			if (!trackNotes || trackNotes.length === 0) continue;
			const ch = channels[track];

			for (let bar = 0; bar < bars; bar++) {
				const barOffsetSec = bar * patternDuration;
				for (const note of trackNotes) {
					const noteTimeSec = tickToSeconds(note.start, bpm);
					const durSec = tickToSeconds(note.duration, bpm);
					const absTime = barOffsetSec + noteTimeSec;
					const velocity = note.velocity / 127;

					if (track >= 8 && ch.synth) {
						ch.synth.triggerNote(note.pitch, velocity, durSec, absTime);
					} else if (hasSample(track)) {
						const sample = getSample(track);
						if (sample) {
							const src = offlineCtx.createBufferSource();
							src.buffer = sample.buffer;
							if (note.pitch !== 60) {
								src.playbackRate.value = Math.pow(2, (note.pitch - 60) / 12);
							}
							const g = offlineCtx.createGain();
							g.gain.value = velocity;
							src.connect(g).connect(ch.gain);
							src.start(absTime);
						}
					} else {
						const soundFn = kit.sounds[track];
						if (soundFn) {
							soundFn(offlineCtx as unknown as AudioContext, ch.gain, absTime, velocity, note.pitch);
						}
					}
				}
			}
		}
	}

	onProgress?.(30);

	const renderedBuffer = await offlineCtx.startRendering();

	onProgress?.(90);

	const blob = encodeWav(renderedBuffer);

	onProgress?.(100);

	return blob;
}

// ── V2: Unified Track Model ──────────────────────────────

export interface RenderOptionsV2 {
	bpm: number;
	swing: number;
	tracks: TrackState[];
	patterns: TrackPatternData[];
	steps: number;
	bars: number;
	masterVolume?: number;
	sampleRate?: number;
	onProgress?: (pct: number) => void;
}

export async function renderToWavV2(options: RenderOptionsV2): Promise<Blob> {
	const {
		bpm,
		swing,
		tracks,
		patterns,
		steps,
		bars,
		masterVolume = 0.8,
		sampleRate = 44100,
		onProgress,
	} = options;

	const baseStep = (60 / bpm) / 4;
	const patternDuration = steps * baseStep;
	const totalDuration = bars * patternDuration + 2;
	const frameCount = Math.ceil(totalDuration * sampleRate);
	const offlineCtx = new OfflineAudioContext(2, frameCount, sampleRate);

	const master = offlineCtx.createGain();
	master.gain.value = masterVolume;
	master.connect(offlineCtx.destination);

	const anySolo = tracks.some((t) => t.control.solo);

	const channels = tracks.map((track) => {
		const gain = offlineCtx.createGain();
		const pan = offlineCtx.createStereoPanner();
		const effectiveMute = track.control.muted || (anySolo && !track.control.solo);
		gain.gain.value = effectiveMute ? 0 : track.control.volume;
		pan.pan.value = Math.max(-1, Math.min(1, track.control.pan));
		gain.connect(pan).connect(master);

		const synth =
			track.config.mode === "melody" && track.config.source === "synth"
				? new SynthEngine(offlineCtx as unknown as AudioContext, gain, track.config.synthPatch ?? DEFAULT_PATCH)
				: null;

		return { gain, pan, synth };
	});

	onProgress?.(5);

	const totalSteps = bars * steps;
	for (let globalStep = 0; globalStep < totalSteps; globalStep++) {
		const step = globalStep % steps;

		let t = 0;
		for (let s = 0; s < globalStep; s++) {
			const sLocal = s % steps;
			let swingOffset = 0;
			if (sLocal % 2 === 1) {
				swingOffset = ((swing - 50) / 50) * baseStep * 0.5;
			}
			t += baseStep + swingOffset;
		}

		for (let i = 0; i < tracks.length; i++) {
			const data = patterns[i];
			if (!data) continue;
			const vel = data.grid[step] ?? 0;
			if (vel <= 0) continue;
			const velocity = vel / 127;
			const note = data.noteGrid[step];
			const ch = channels[i];
			const track = tracks[i];

			if (ch.synth) {
				const midiNote = note && note > 0 ? note : 60;
				ch.synth.triggerNote(midiNote, velocity, baseStep * 0.9, t);
			} else if (track.config.sampleRef?.buffer) {
				const src = offlineCtx.createBufferSource();
				src.buffer = track.config.sampleRef.buffer;
				if (note && note !== 60) {
					src.playbackRate.value = Math.pow(2, (note - 60) / 12);
				}
				const g = offlineCtx.createGain();
				g.gain.value = velocity;
				src.connect(g).connect(ch.gain);
				src.start(t);
			}
		}
	}

	onProgress?.(20);

	for (let i = 0; i < tracks.length; i++) {
		const notes = patterns[i]?.pianoNotes;
		if (!notes || notes.length === 0) continue;
		const ch = channels[i];
		const track = tracks[i];

		for (let bar = 0; bar < bars; bar++) {
			const barOffsetSec = bar * patternDuration;
			for (const note of notes) {
				const noteTimeSec = tickToSeconds(note.start, bpm);
				const durSec = tickToSeconds(note.duration, bpm);
				const absTime = barOffsetSec + noteTimeSec;
				const velocity = note.velocity / 127;

				if (ch.synth) {
					ch.synth.triggerNote(note.pitch, velocity, durSec, absTime);
				} else if (track.config.sampleRef?.buffer) {
					const src = offlineCtx.createBufferSource();
					src.buffer = track.config.sampleRef.buffer;
					if (note.pitch !== 60) {
						src.playbackRate.value = Math.pow(2, (note.pitch - 60) / 12);
					}
					const g = offlineCtx.createGain();
					g.gain.value = velocity;
					src.connect(g).connect(ch.gain);
					src.start(absTime);
				}
			}
		}
	}

	onProgress?.(30);

	const renderedBuffer = await offlineCtx.startRendering();
	onProgress?.(90);

	const blob = encodeWav(renderedBuffer);
	onProgress?.(100);

	return blob;
}
