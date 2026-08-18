import type { ResolvedState } from "./clipResolver";

export class AudioMixer {
	private ctx: AudioContext;
	private masterGain: GainNode;
	private sourceNodes = new Map<HTMLVideoElement, MediaElementAudioSourceNode>();
	private activeGains = new Map<string, GainNode>();

	constructor() {
		this.ctx = new AudioContext();
		this.masterGain = this.ctx.createGain();
		this.masterGain.connect(this.ctx.destination);
	}

	private getSource(el: HTMLVideoElement): MediaElementAudioSourceNode {
		let node = this.sourceNodes.get(el);
		if (!node) {
			node = this.ctx.createMediaElementSource(el);
			this.sourceNodes.set(el, node);
		}
		return node;
	}

	private ensureGain(clipId: string, el: HTMLVideoElement): GainNode {
		let gain = this.activeGains.get(clipId);
		if (!gain) {
			gain = this.ctx.createGain();
			gain.gain.value = 0;
			const src = this.getSource(el);
			src.disconnect();
			src.connect(gain);
			gain.connect(this.masterGain);
			this.activeGains.set(clipId, gain);
		}
		return gain;
	}

	private disconnectClip(clipId: string): void {
		const gain = this.activeGains.get(clipId);
		if (gain) {
			gain.disconnect();
			this.activeGains.delete(clipId);
		}
	}

	update(
		state: ResolvedState,
		videoElements: Record<string, HTMLVideoElement>,
	): void {
		const activeIds = new Set<string>();

		if (state.primary) {
			const el = videoElements[state.primary.clip.mediaItemId];
			if (el) {
				const id = state.primary.clip.id;
				activeIds.add(id);
				const gain = this.ensureGain(id, el);

				if (state.secondary && state.transitionType && state.transitionType.type !== "none") {
					gain.gain.value = 1 - state.transitionProgress;
				} else {
					gain.gain.value = 1;
				}
			}
		}

		if (state.secondary) {
			const el = videoElements[state.secondary.clip.mediaItemId];
			if (el) {
				const id = state.secondary.clip.id;
				activeIds.add(id);
				const gain = this.ensureGain(id, el);
				gain.gain.value = state.transitionProgress;
			}
		}

		for (const [clipId] of this.activeGains) {
			if (!activeIds.has(clipId)) {
				this.disconnectClip(clipId);
			}
		}
	}

	resume(): Promise<void> {
		return this.ctx.resume();
	}

	suspend(): Promise<void> {
		return this.ctx.suspend();
	}

	setVolume(v: number): void {
		this.masterGain.gain.value = Math.max(0, Math.min(1, v));
	}

	dispose(): void {
		for (const [, gain] of this.activeGains) gain.disconnect();
		this.activeGains.clear();
		for (const [, src] of this.sourceNodes) src.disconnect();
		this.sourceNodes.clear();
		this.ctx.close();
	}
}
