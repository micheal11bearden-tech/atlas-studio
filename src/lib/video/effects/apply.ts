import type { EffectInstance, EffectType } from "./types";

const CSS_FILTER_MAP: Partial<Record<EffectType, (params: Record<string, number>) => string>> = {
	brightness: (p) => `brightness(${p.amount})`,
	contrast: (p) => `contrast(${p.amount})`,
	saturation: (p) => `saturate(${p.amount})`,
	hue_rotate: (p) => `hue-rotate(${p.degrees}deg)`,
	blur: (p) => `blur(${p.radius}px)`,
	sharpen: () => "",
	exposure: (p) => `brightness(${Math.pow(2, p.amount)})`,
	color_temperature: (p) => {
		if (p.amount === 0) return "";
		const hue = p.amount > 0 ? 15 : -15;
		const sat = 1 + Math.abs(p.amount) / 200;
		return `hue-rotate(${hue * (p.amount / 100)}deg) saturate(${sat})`;
	},
	tint: (p) => {
		if (p.amount === 0) return "";
		return `hue-rotate(${p.amount * 1.2}deg)`;
	},
};

export function buildCssFilter(chain: EffectInstance[]): string {
	const parts: string[] = [];
	for (const fx of chain) {
		if (!fx.enabled) continue;
		const mapper = CSS_FILTER_MAP[fx.type];
		if (mapper) {
			const result = mapper(fx.params);
			if (result) parts.push(result);
		}
	}
	return parts.length > 0 ? parts.join(" ") : "none";
}

export interface CanvasPostOp {
	type: EffectType;
	params: Record<string, number>;
}

const POST_OP_TYPES = new Set<EffectType>([
	"vignette", "grain", "noise", "glow", "pixelate",
	"posterize", "opacity",
]);

export function buildCanvasOperations(chain: EffectInstance[]): CanvasPostOp[] {
	const ops: CanvasPostOp[] = [];
	for (const fx of chain) {
		if (!fx.enabled) continue;
		if (POST_OP_TYPES.has(fx.type)) {
			ops.push({ type: fx.type, params: { ...fx.params } });
		}
	}
	return ops;
}

export function applyPostOps(
	ctx: CanvasRenderingContext2D,
	ops: CanvasPostOp[],
): void {
	const cw = ctx.canvas.width;
	const ch = ctx.canvas.height;

	for (const op of ops) {
		switch (op.type) {
			case "opacity": {
				ctx.save();
				ctx.globalCompositeOperation = "destination-in";
				ctx.globalAlpha = op.params.amount;
				ctx.fillStyle = "#fff";
				ctx.fillRect(0, 0, cw, ch);
				ctx.restore();
				break;
			}
			case "vignette": {
				const cx = cw / 2;
				const cy = ch / 2;
				const maxR = Math.hypot(cx, cy);
				const innerR = maxR * op.params.radius;
				const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, maxR);
				grad.addColorStop(0, "rgba(0,0,0,0)");
				grad.addColorStop(1, `rgba(0,0,0,${op.params.amount})`);
				ctx.save();
				ctx.fillStyle = grad;
				ctx.fillRect(0, 0, cw, ch);
				ctx.restore();
				break;
			}
			case "grain": {
				const imageData = ctx.getImageData(0, 0, cw, ch);
				const data = imageData.data;
				const amount = op.params.amount * 80;
				for (let i = 0; i < data.length; i += 4) {
					const noise = (Math.random() - 0.5) * amount;
					data[i] = Math.max(0, Math.min(255, data[i] + noise));
					data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise));
					data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise));
				}
				ctx.putImageData(imageData, 0, 0);
				break;
			}
			case "noise": {
				const imageData2 = ctx.getImageData(0, 0, cw, ch);
				const data2 = imageData2.data;
				const amt = op.params.amount * 100;
				for (let i = 0; i < data2.length; i += 4) {
					const r = (Math.random() - 0.5) * amt;
					const g = (Math.random() - 0.5) * amt;
					const b = (Math.random() - 0.5) * amt;
					data2[i] = Math.max(0, Math.min(255, data2[i] + r));
					data2[i + 1] = Math.max(0, Math.min(255, data2[i + 1] + g));
					data2[i + 2] = Math.max(0, Math.min(255, data2[i + 2] + b));
				}
				ctx.putImageData(imageData2, 0, 0);
				break;
			}
			case "pixelate": {
				const size = Math.max(2, Math.floor(op.params.size));
				const imageData3 = ctx.getImageData(0, 0, cw, ch);
				const data3 = imageData3.data;
				for (let y = 0; y < ch; y += size) {
					for (let x = 0; x < cw; x += size) {
						const idx = (y * cw + x) * 4;
						const r = data3[idx], g = data3[idx + 1], b = data3[idx + 2];
						for (let dy = 0; dy < size && y + dy < ch; dy++) {
							for (let dx = 0; dx < size && x + dx < cw; dx++) {
								const i = ((y + dy) * cw + (x + dx)) * 4;
								data3[i] = r;
								data3[i + 1] = g;
								data3[i + 2] = b;
							}
						}
					}
				}
				ctx.putImageData(imageData3, 0, 0);
				break;
			}
			case "glow": {
				ctx.save();
				ctx.globalCompositeOperation = "screen";
				ctx.filter = `blur(${op.params.radius}px)`;
				ctx.globalAlpha = op.params.intensity;
				ctx.drawImage(ctx.canvas, 0, 0);
				ctx.restore();
				break;
			}
			case "posterize": {
				const levels = Math.max(2, Math.floor(op.params.levels));
				const imageData4 = ctx.getImageData(0, 0, cw, ch);
				const data4 = imageData4.data;
				const step = 255 / (levels - 1);
				for (let i = 0; i < data4.length; i += 4) {
					data4[i] = Math.round(data4[i] / step) * step;
					data4[i + 1] = Math.round(data4[i + 1] / step) * step;
					data4[i + 2] = Math.round(data4[i + 2] / step) * step;
				}
				ctx.putImageData(imageData4, 0, 0);
				break;
			}
		}
	}
}

export function getSpeedFromChain(chain: EffectInstance[]): number {
	for (const fx of chain) {
		if (fx.type === "speed" && fx.enabled) return fx.params.amount;
	}
	return 1.0;
}
