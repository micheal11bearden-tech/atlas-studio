import type { EdgeEffects } from "./types";

export interface EdgeEffectOp {
	type: "feather" | "glow" | "shadow" | "stroke" | "chromatic_aberration" | "distortion";
	apply: (ctx: CanvasRenderingContext2D, path: Path2D) => void;
}

export function applyFeather(radius: number): string {
	return `blur(${radius}px)`;
}

export function applyGlow(
	color: string, intensity: number, radius: number,
): { color: string; intensity: number; blur: number } {
	return { color, intensity, blur: radius };
}

export function applyShadow(
	color: string, offsetX: number, offsetY: number, blur: number,
): { color: string; offsetX: number; offsetY: number; blur: number } {
	return { color, offsetX, offsetY, blur };
}

export function applyStroke(color: string, width: number): { color: string; width: number } {
	return { color, width };
}

export function applyChromaticAberration(
	intensity: number,
): { redOffset: number; greenOffset: number; blueOffset: number } {
	return { redOffset: -intensity, greenOffset: 0, blueOffset: intensity };
}

export function buildEdgeEffectOperations(effects: EdgeEffects): EdgeEffectOp[] {
	const ops: EdgeEffectOp[] = [];

	if (effects.feather > 0) {
		const filterStr = applyFeather(effects.feather);
		ops.push({
			type: "feather",
			apply: (ctx) => { ctx.filter = filterStr; },
		});
	}

	if (effects.glow.enabled) {
		const { color, blur } = applyGlow(effects.glow.color, effects.glow.intensity, effects.glow.radius);
		ops.push({
			type: "glow",
			apply: (ctx) => { ctx.shadowColor = color; ctx.shadowBlur = blur; },
		});
	}

	if (effects.shadow.enabled) {
		const config = applyShadow(effects.shadow.color, effects.shadow.offsetX, effects.shadow.offsetY, effects.shadow.blur);
		ops.push({
			type: "shadow",
			apply: (ctx) => {
				ctx.shadowColor = config.color;
				ctx.shadowOffsetX = config.offsetX;
				ctx.shadowOffsetY = config.offsetY;
				ctx.shadowBlur = config.blur;
			},
		});
	}

	if (effects.stroke.enabled) {
		const config = applyStroke(effects.stroke.color, effects.stroke.width);
		ops.push({
			type: "stroke",
			apply: (ctx, path) => {
				ctx.strokeStyle = config.color;
				ctx.lineWidth = config.width;
				if (effects.stroke.dashPattern) {
					ctx.setLineDash(effects.stroke.dashPattern);
				}
				ctx.stroke(path);
			},
		});
	}

	if (effects.chromaticAberration.enabled) {
		const offsets = applyChromaticAberration(effects.chromaticAberration.intensity);
		ops.push({
			type: "chromatic_aberration",
			apply: (ctx, path) => {
				ctx.save();
				ctx.globalCompositeOperation = "screen";
				ctx.translate(offsets.redOffset, 0);
				ctx.fillStyle = "rgba(255,0,0,0.5)";
				ctx.fill(path);
				ctx.translate(-offsets.redOffset + offsets.blueOffset, 0);
				ctx.fillStyle = "rgba(0,0,255,0.5)";
				ctx.fill(path);
				ctx.restore();
			},
		});
	}

	if (effects.distortion.enabled) {
		const { type: distType, intensity, frequency } = effects.distortion;
		ops.push({
			type: "distortion",
			apply: (ctx) => {
				const w = ctx.canvas.width;
				const h = ctx.canvas.height;
				const imageData = ctx.getImageData(0, 0, w, h);
				const src = new Uint8ClampedArray(imageData.data);
				const dst = imageData.data;
				const amp = intensity * 12;
				const freq = frequency * 0.05;

				for (let y = 0; y < h; y++) {
					for (let x = 0; x < w; x++) {
						let srcX = x, srcY = y;
						if (distType === "ripple") {
							const cx = w / 2, cy = h / 2;
							const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
							const angle = Math.atan2(y - cy, x - cx);
							const disp = Math.sin(dist * freq) * amp;
							srcX = Math.round(x + Math.cos(angle) * disp);
							srcY = Math.round(y + Math.sin(angle) * disp);
						} else if (distType === "wave") {
							srcX = Math.round(x + Math.sin(y * freq) * amp);
							srcY = Math.round(y + Math.sin(x * freq) * amp * 0.5);
						} else if (distType === "bulge") {
							const cx = w / 2, cy = h / 2;
							const dx = x - cx, dy = y - cy;
							const dist = Math.sqrt(dx * dx + dy * dy);
							const maxDist = Math.min(cx, cy);
							if (dist < maxDist) {
								const factor = 1 - (1 - dist / maxDist) * intensity * 0.5;
								srcX = Math.round(cx + dx * factor);
								srcY = Math.round(cy + dy * factor);
							}
						}
						srcX = Math.max(0, Math.min(w - 1, srcX));
						srcY = Math.max(0, Math.min(h - 1, srcY));
						const si = (srcY * w + srcX) * 4;
						const di = (y * w + x) * 4;
						dst[di] = src[si];
						dst[di + 1] = src[si + 1];
						dst[di + 2] = src[si + 2];
						dst[di + 3] = src[si + 3];
					}
				}
				ctx.putImageData(imageData, 0, 0);
			},
		});
	}

	return ops;
}
