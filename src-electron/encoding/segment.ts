import crypto from "node:crypto";

export interface SegmentEffects {
	brightness: number;
	contrast: number;
	saturation: number;
	speed: number;
}

export const DEFAULT_EFFECTS: SegmentEffects = {
	brightness: 1.0,
	contrast: 1.0,
	saturation: 1.0,
	speed: 1.0,
};

export interface SegmentIdentity {
	source_path: string;
	in_point_ms: number;
	out_point_ms: number;
	effects: SegmentEffects;
}

/**
 * Deterministic SHA-256 cache key matching both the Rust backend
 * and the browser-side `segmentKey.ts`. Effects are scaled to
 * integers (×1000) and JSON keys are alphabetical.
 */
export function cacheKey(identity: SegmentIdentity): string {
	const stable = JSON.stringify({
		fx: {
			brightness: Math.round(identity.effects.brightness * 1000),
			contrast: Math.round(identity.effects.contrast * 1000),
			saturation: Math.round(identity.effects.saturation * 1000),
			speed: Math.round(identity.effects.speed * 1000),
		},
		in: identity.in_point_ms,
		out: identity.out_point_ms,
		src: identity.source_path,
	});
	return crypto.createHash("sha256").update(stable).digest("hex");
}
