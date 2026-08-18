import type { SegmentIdentity } from "./rustBridge";
import type { ClipTrim } from "./types";
import type { EffectInstance } from "../video/effects/types";
import { effectChainToSegmentEffects } from "../video/effects/bridge";

export interface EncodeParamsV2 {
	mediaItemId: string;
	sourcePath: string;
	trim: ClipTrim;
	effects: EffectInstance[];
}

export async function computeSegmentKey(params: EncodeParamsV2): Promise<string> {
	const seg = effectChainToSegmentEffects(params.effects);
	const stable = JSON.stringify({
		fx: {
			brightness: Math.round(seg.brightness * 1000),
			contrast: Math.round(seg.contrast * 1000),
			saturation: Math.round(seg.saturation * 1000),
			speed: Math.round(seg.speed * 1000),
		},
		in: Math.round(params.trim.inPoint * 1000),
		out: Math.round(params.trim.outPoint * 1000),
		src: params.sourcePath,
	});
	const bytes = new TextEncoder().encode(stable);
	const hash = await crypto.subtle.digest("SHA-256", bytes);
	return Array.from(new Uint8Array(hash))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export function toSegmentIdentity(params: EncodeParamsV2): SegmentIdentity {
	const seg = effectChainToSegmentEffects(params.effects);
	return {
		source_path: params.sourcePath,
		in_point_ms: Math.round(params.trim.inPoint * 1000),
		out_point_ms: Math.round(params.trim.outPoint * 1000),
		effects: seg,
	};
}
