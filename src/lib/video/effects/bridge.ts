import type { EffectInstance } from "./types";
import type { SegmentEffectsRust } from "../../encoding/rustBridge";

export interface LegacyClipEffects {
	brightness: number;
	contrast: number;
	saturation: number;
	speed: number;
}

export function effectChainToSegmentEffects(chain: EffectInstance[]): SegmentEffectsRust {
	const result: SegmentEffectsRust = { brightness: 1, contrast: 1, saturation: 1, speed: 1 };
	for (const fx of chain) {
		if (!fx.enabled) continue;
		switch (fx.type) {
			case "brightness": result.brightness = fx.params.amount; break;
			case "contrast": result.contrast = fx.params.amount; break;
			case "saturation": result.saturation = fx.params.amount; break;
			case "speed": result.speed = fx.params.amount; break;
		}
	}
	return result;
}

export function effectChainToLegacy(chain: EffectInstance[]): LegacyClipEffects {
	const seg = effectChainToSegmentEffects(chain);
	return { brightness: seg.brightness, contrast: seg.contrast, saturation: seg.saturation, speed: seg.speed };
}
