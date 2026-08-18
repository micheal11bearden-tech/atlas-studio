export type ReverbPreset = "room" | "hall" | "plate";

interface IRConfig {
	duration: number;
	decay: number;
	density: number;
}

const PRESETS: Record<ReverbPreset, IRConfig> = {
	room: { duration: 0.8, decay: 2.5, density: 0.6 },
	hall: { duration: 2.5, decay: 1.8, density: 0.4 },
	plate: { duration: 1.5, decay: 3.5, density: 0.8 },
};

export function createImpulseResponse(
	ctx: BaseAudioContext,
	preset: ReverbPreset,
): AudioBuffer {
	const config = PRESETS[preset];
	const length = Math.floor(ctx.sampleRate * config.duration);
	const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

	for (let ch = 0; ch < 2; ch++) {
		const data = buffer.getChannelData(ch);
		for (let i = 0; i < length; i++) {
			const t = i / ctx.sampleRate;
			const envelope = Math.exp(-t * config.decay);
			const noise = (Math.random() * 2 - 1) * config.density;
			data[i] = noise * envelope;
		}
	}

	return buffer;
}
