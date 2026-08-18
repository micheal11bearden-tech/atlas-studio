import { SYNTHS } from "../audio/drumSynth";

export async function bounceBeatLabToBuffer(
	bpm: number,
	pattern: boolean[][],
	steps: number,
): Promise<AudioBuffer> {
	const sampleRate = 44100;
	const stepDuration = 60 / bpm / 4;
	const totalDuration = steps * stepDuration + 2;
	const length = Math.ceil(totalDuration * sampleRate);

	const offline = new OfflineAudioContext(2, length, sampleRate);
	const master = offline.createGain();
	master.gain.value = 0.8;
	master.connect(offline.destination);

	const mod = await import("../audio/engine");
	const origCtx = Object.getOwnPropertyDescriptor(mod, "getContext");
	const origMst = Object.getOwnPropertyDescriptor(mod, "getMaster");

	const origGetContext = mod.getContext;
	const origGetMaster = mod.getMaster;

	Object.defineProperty(mod, "getContext", {
		value: () => offline as unknown as AudioContext,
		writable: true,
		configurable: true,
	});
	Object.defineProperty(mod, "getMaster", {
		value: () => master as unknown as GainNode,
		writable: true,
		configurable: true,
	});

	try {
		for (let step = 0; step < steps; step++) {
			const time = step * stepDuration;
			for (let track = 0; track < pattern.length; track++) {
				if (pattern[track][step]) {
					SYNTHS[track]?.(time);
				}
			}
		}

		return await offline.startRendering();
	} finally {
		if (origCtx) Object.defineProperty(mod, "getContext", origCtx);
		else Object.defineProperty(mod, "getContext", { value: origGetContext, writable: true, configurable: true });
		if (origMst) Object.defineProperty(mod, "getMaster", origMst);
		else Object.defineProperty(mod, "getMaster", { value: origGetMaster, writable: true, configurable: true });
	}
}
