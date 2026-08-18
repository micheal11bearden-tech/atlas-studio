export class SamplePlayer {
	private buffer: AudioBuffer | null;
	private rootNote: number;

	constructor(buffer: AudioBuffer | null, rootNote: number = 60) {
		this.buffer = buffer;
		this.rootNote = rootNote;
	}

	setBuffer(buffer: AudioBuffer | null, rootNote?: number): void {
		this.buffer = buffer;
		if (rootNote !== undefined) this.rootNote = rootNote;
	}

	play(
		ctx: AudioContext,
		dest: AudioNode,
		time: number,
		velocity: number,
		note?: number,
	): void {
		if (!this.buffer) return;

		const src = ctx.createBufferSource();
		src.buffer = this.buffer;

		if (note !== undefined && note !== this.rootNote) {
			src.playbackRate.value = Math.pow(2, (note - this.rootNote) / 12);
		}

		const gain = ctx.createGain();
		gain.gain.value = Math.max(0, Math.min(1, velocity));

		src.connect(gain);
		gain.connect(dest);
		src.start(time);
	}

	get isLoaded(): boolean {
		return this.buffer !== null;
	}
}
