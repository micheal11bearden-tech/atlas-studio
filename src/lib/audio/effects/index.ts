// ── Barrel re-export + main createEffect factory ──────────────

export { EFFECT_TYPES, type EffectType, type EffectConfig, type EffectInstance } from "./types";
export { defaultParams, getParamRange, clampParams } from "./params";

import { type EffectConfig, type EffectInstance } from "./types";
import { createFilter } from "./filter";
import { createDelay } from "./delay";
import { createReverb } from "./reverb";
import { createDistortion } from "./distortion";
import { createCompressor } from "./compressor";
import { createEq } from "./eq";
import { createChorus } from "./chorus";
import { createPhaser } from "./phaser";
import { createGate } from "./gate";
import { createLimiter } from "./limiter";
import { createSidechain } from "./sidechain";
import { createBitcrusher } from "./bitcrusher";

export function createEffect(ctx: AudioContext, config: EffectConfig): EffectInstance {
	switch (config.type) {
		case "filter":
			return createFilter(ctx, config);
		case "delay":
			return createDelay(ctx, config);
		case "reverb":
			return createReverb(ctx, config);
		case "distortion":
			return createDistortion(ctx, config);
		case "compressor":
			return createCompressor(ctx, config);
		case "eq":
			return createEq(ctx, config);
		case "chorus":
			return createChorus(ctx, config);
		case "phaser":
			return createPhaser(ctx, config);
		case "gate":
			return createGate(ctx, config);
		case "limiter":
			return createLimiter(ctx, config);
		case "sidechain":
			return createSidechain(ctx, config);
		case "bitcrusher":
			return createBitcrusher(ctx, config);
	}
}
