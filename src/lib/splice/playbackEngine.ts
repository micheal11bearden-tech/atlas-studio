import { getContext, getMaster } from "../audio/engine";
import { getBuffer } from "./bufferCache";
import { createImpulseResponse, type ReverbPreset } from "./impulseResponses";
import type { AudioTrack, AudioClip, TrackEffects } from "./types";
import { clipDuration } from "./types";

interface TrackNodes {
	trackId: string;
	eqLow: BiquadFilterNode;
	eqMid: BiquadFilterNode;
	eqHigh: BiquadFilterNode;
	reverbSend: GainNode;
	dryGain: GainNode;
	convolver: ConvolverNode;
	wetGain: GainNode;
	compressor: DynamicsCompressorNode;
	volumeGain: GainNode;
	panner: StereoPannerNode;
	muteGate: GainNode;
	merger: GainNode;
}

interface ActiveSource {
	source: AudioBufferSourceNode;
	fadeGain: GainNode;
}

type PositionCallback = (sec: number) => void;

export class SplicePlaybackEngine {
	private trackNodes = new Map<string, TrackNodes>();
	private activeSources: ActiveSource[] = [];
	private playing = false;
	private startTime = 0;
	private startOffset = 0;
	private animFrame = 0;
	private positionCallbacks: PositionCallback[] = [];
	private irCache = new Map<ReverbPreset, AudioBuffer>();

	dispose(): void {
		this.stop();
		for (const nodes of this.trackNodes.values()) {
			nodes.muteGate.disconnect();
		}
		this.trackNodes.clear();
		this.positionCallbacks = [];
	}

	onPositionUpdate(cb: PositionCallback): () => void {
		this.positionCallbacks.push(cb);
		return () => {
			this.positionCallbacks = this.positionCallbacks.filter((c) => c !== cb);
		};
	}

	ensureTrackNodes(track: AudioTrack): void {
		if (this.trackNodes.has(track.id)) return;
		const ctx = getContext();
		const master = getMaster();

		const eqLow = ctx.createBiquadFilter();
		eqLow.type = "lowshelf";
		eqLow.frequency.value = track.effects.eq[0].frequency;
		eqLow.gain.value = track.effects.eq[0].gain;

		const eqMid = ctx.createBiquadFilter();
		eqMid.type = "peaking";
		eqMid.frequency.value = track.effects.eq[1].frequency;
		eqMid.gain.value = track.effects.eq[1].gain;
		eqMid.Q.value = track.effects.eq[1].Q;

		const eqHigh = ctx.createBiquadFilter();
		eqHigh.type = "highshelf";
		eqHigh.frequency.value = track.effects.eq[2].frequency;
		eqHigh.gain.value = track.effects.eq[2].gain;

		const dryGain = ctx.createGain();
		dryGain.gain.value = 1 - track.effects.reverbMix;

		const reverbSend = ctx.createGain();
		reverbSend.gain.value = track.effects.reverbMix;

		const convolver = ctx.createConvolver();
		const ir = this.getIR(ctx, track.effects.reverbPreset);
		convolver.buffer = ir;

		const wetGain = ctx.createGain();
		wetGain.gain.value = track.effects.reverbEnabled ? 1 : 0;

		const merger = ctx.createGain();

		const compressor = ctx.createDynamicsCompressor();
		this.applyCompressorSettings(compressor, track.effects);

		const volumeGain = ctx.createGain();
		volumeGain.gain.value = track.volume * track.effects.gain;

		const panner = ctx.createStereoPanner();
		panner.pan.value = track.pan;

		const muteGate = ctx.createGain();
		muteGate.gain.value = track.muted ? 0 : 1;

		eqLow.connect(eqMid).connect(eqHigh);
		eqHigh.connect(dryGain).connect(merger);
		eqHigh.connect(reverbSend).connect(convolver).connect(wetGain).connect(merger);
		merger.connect(compressor).connect(volumeGain).connect(panner).connect(muteGate).connect(master);

		this.trackNodes.set(track.id, {
			trackId: track.id,
			eqLow, eqMid, eqHigh,
			reverbSend, dryGain, convolver, wetGain,
			compressor, volumeGain, panner, muteGate, merger,
		});
	}

	removeTrackNodes(trackId: string): void {
		const nodes = this.trackNodes.get(trackId);
		if (!nodes) return;
		nodes.muteGate.disconnect();
		this.trackNodes.delete(trackId);
	}

	play(tracks: AudioTrack[], fromSec: number): void {
		if (this.playing) this.stopSources();

		const ctx = getContext();
		this.startTime = ctx.currentTime;
		this.startOffset = fromSec;
		this.playing = true;

		for (const track of tracks) {
			this.ensureTrackNodes(track);
			const nodes = this.trackNodes.get(track.id)!;

			for (const clip of track.clips) {
				this.scheduleClip(ctx, clip, nodes, fromSec);
			}
		}

		this.tickPosition();
	}

	pause(): void {
		if (!this.playing) return;
		const position = this.currentPosition();
		this.stopSources();
		this.startOffset = position;
		this.playing = false;
		cancelAnimationFrame(this.animFrame);
	}

	stop(): void {
		this.stopSources();
		this.startOffset = 0;
		this.playing = false;
		cancelAnimationFrame(this.animFrame);
		this.emitPosition(0);
	}

	seekTo(sec: number, tracks?: AudioTrack[]): void {
		if (this.playing && tracks) {
			this.stopSources();
			this.play(tracks, sec);
		} else {
			this.startOffset = sec;
			this.emitPosition(sec);
		}
	}

	currentPosition(): number {
		if (!this.playing) return this.startOffset;
		const ctx = getContext();
		return this.startOffset + (ctx.currentTime - this.startTime);
	}

	isPlaying(): boolean {
		return this.playing;
	}

	updateTrackVolume(trackId: string, volume: number, gain: number): void {
		const nodes = this.trackNodes.get(trackId);
		if (nodes) nodes.volumeGain.gain.value = volume * gain;
	}

	updateTrackPan(trackId: string, pan: number): void {
		const nodes = this.trackNodes.get(trackId);
		if (nodes) nodes.panner.pan.value = pan;
	}

	updateTrackMute(trackId: string, muted: boolean): void {
		const nodes = this.trackNodes.get(trackId);
		if (nodes) nodes.muteGate.gain.value = muted ? 0 : 1;
	}

	applySolo(tracks: AudioTrack[]): void {
		const hasSolo = tracks.some((t) => t.solo);
		for (const track of tracks) {
			const nodes = this.trackNodes.get(track.id);
			if (!nodes) continue;
			if (hasSolo) {
				nodes.muteGate.gain.value = track.solo ? 1 : 0;
			} else {
				nodes.muteGate.gain.value = track.muted ? 0 : 1;
			}
		}
	}

	updateTrackEffects(trackId: string, effects: TrackEffects): void {
		const nodes = this.trackNodes.get(trackId);
		if (!nodes) return;
		const ctx = getContext();

		nodes.eqLow.frequency.value = effects.eq[0].frequency;
		nodes.eqLow.gain.value = effects.eq[0].gain;
		nodes.eqMid.frequency.value = effects.eq[1].frequency;
		nodes.eqMid.gain.value = effects.eq[1].gain;
		nodes.eqMid.Q.value = effects.eq[1].Q;
		nodes.eqHigh.frequency.value = effects.eq[2].frequency;
		nodes.eqHigh.gain.value = effects.eq[2].gain;

		nodes.dryGain.gain.value = 1 - effects.reverbMix;
		nodes.reverbSend.gain.value = effects.reverbMix;
		nodes.wetGain.gain.value = effects.reverbEnabled ? 1 : 0;

		const ir = this.getIR(ctx, effects.reverbPreset);
		if (nodes.convolver.buffer !== ir) {
			nodes.convolver.buffer = ir;
		}

		this.applyCompressorSettings(nodes.compressor, effects);
	}

	private scheduleClip(
		ctx: AudioContext,
		clip: AudioClip,
		nodes: TrackNodes,
		fromSec: number,
	): void {
		const buffer = getBuffer(clip.sourceId);
		if (!buffer) return;

		const dur = clipDuration(clip);
		const clipStart = clip.offsetSec;
		const clipEnd = clipStart + dur;

		if (clipEnd <= fromSec) return;

		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.playbackRate.value = clip.playbackRate;

		const fadeGain = ctx.createGain();
		source.connect(fadeGain).connect(nodes.eqLow);

		const offset = Math.max(0, fromSec - clipStart);
		const when = Math.max(0, clipStart - fromSec);
		const playDuration = dur - offset;

		const bufferOffset = clip.reversed
			? buffer.duration - clip.trimEndSec + offset * clip.playbackRate
			: clip.trimStartSec + offset * clip.playbackRate;

		source.start(ctx.currentTime + when, bufferOffset, playDuration * clip.playbackRate);

		if (clip.fadeInSec > 0 && offset < clip.fadeInSec) {
			const fadeStart = ctx.currentTime + when;
			fadeGain.gain.setValueAtTime(offset > 0 ? offset / clip.fadeInSec : 0, fadeStart);
			fadeGain.gain.linearRampToValueAtTime(1, fadeStart + clip.fadeInSec - offset);
		}
		if (clip.fadeOutSec > 0) {
			const fadeOutStart = ctx.currentTime + when + playDuration - clip.fadeOutSec;
			if (fadeOutStart > ctx.currentTime) {
				fadeGain.gain.setValueAtTime(1, fadeOutStart);
				fadeGain.gain.linearRampToValueAtTime(0, fadeOutStart + clip.fadeOutSec);
			}
		}

		this.activeSources.push({ source, fadeGain });
		source.onended = () => {
			this.activeSources = this.activeSources.filter((s) => s.source !== source);
		};
	}

	private stopSources(): void {
		for (const { source } of this.activeSources) {
			try { source.stop(); } catch { /* already stopped */ }
		}
		this.activeSources = [];
	}

	private tickPosition(): void {
		if (!this.playing) return;
		this.emitPosition(this.currentPosition());
		this.animFrame = requestAnimationFrame(() => this.tickPosition());
	}

	private emitPosition(sec: number): void {
		for (const cb of this.positionCallbacks) cb(sec);
	}

	private getIR(ctx: BaseAudioContext, preset: ReverbPreset): AudioBuffer {
		let ir = this.irCache.get(preset);
		if (!ir) {
			ir = createImpulseResponse(ctx, preset);
			this.irCache.set(preset, ir);
		}
		return ir;
	}

	private applyCompressorSettings(comp: DynamicsCompressorNode, effects: TrackEffects): void {
		if (effects.compressor.enabled) {
			comp.threshold.value = effects.compressor.threshold;
			comp.knee.value = effects.compressor.knee;
			comp.ratio.value = effects.compressor.ratio;
			comp.attack.value = effects.compressor.attack;
			comp.release.value = effects.compressor.release;
		} else {
			comp.threshold.value = 0;
			comp.ratio.value = 1;
		}
	}
}
