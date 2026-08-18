import { useEffect, useRef, useState, useMemo } from "react";
import { compileExpr, type ShaderFn, type ShaderCtx } from "../lib/editor/exprCompiler";
import { TRANSITION_EXPR_MAP } from "../lib/editor/transitionExprs";
import { XFADE_MAP } from "../lib/editor/transitions";
import { EASING_BY_TYPE, type EasingType } from "../lib/editor/easings";
import type { TransitionType } from "../lib/encoding/types";

const PW = 240;
const PH = 135;

function captureFrame(
	src: string,
	mediaType: "video" | "image" | "audio",
	position: "start" | "end",
): Promise<ImageData | null> {
	return new Promise((resolve) => {
		if (mediaType === "audio") { resolve(null); return; }

		if (mediaType === "image") {
			const img = new Image();
			img.crossOrigin = "anonymous";
			img.onload = () => {
				const c = document.createElement("canvas");
				c.width = PW; c.height = PH;
				const ctx = c.getContext("2d")!;
				ctx.drawImage(img, 0, 0, PW, PH);
				resolve(ctx.getImageData(0, 0, PW, PH));
			};
			img.onerror = () => resolve(null);
			img.src = src;
			return;
		}

		const video = document.createElement("video");
		video.crossOrigin = "anonymous";
		video.muted = true;
		video.preload = "auto";

		const cleanup = () => { video.src = ""; video.load(); };

		video.onloadedmetadata = () => {
			video.currentTime = position === "end"
				? Math.max(0, video.duration - 0.1)
				: 0.1;
		};

		video.onseeked = () => {
			const c = document.createElement("canvas");
			c.width = PW; c.height = PH;
			const ctx = c.getContext("2d")!;
			ctx.drawImage(video, 0, 0, PW, PH);
			resolve(ctx.getImageData(0, 0, PW, PH));
			cleanup();
		};

		video.onerror = () => { resolve(null); cleanup(); };
		video.src = src;
	});
}

function makeGradientFrame(hue1: number, hue2: number): ImageData {
	const c = document.createElement("canvas");
	c.width = PW; c.height = PH;
	const ctx = c.getContext("2d")!;
	const grad = ctx.createLinearGradient(0, 0, PW, PH);
	grad.addColorStop(0, `hsl(${hue1}, 70%, 50%)`);
	grad.addColorStop(1, `hsl(${hue2}, 70%, 40%)`);
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, PW, PH);
	ctx.fillStyle = "rgba(255,255,255,0.15)";
	ctx.font = "bold 48px sans-serif";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("A", PW / 2, PH / 2);
	return ctx.getImageData(0, 0, PW, PH);
}

function makeGradientFrameB(hue1: number, hue2: number): ImageData {
	const c = document.createElement("canvas");
	c.width = PW; c.height = PH;
	const ctx = c.getContext("2d")!;
	const grad = ctx.createLinearGradient(PW, 0, 0, PH);
	grad.addColorStop(0, `hsl(${hue1}, 70%, 50%)`);
	grad.addColorStop(1, `hsl(${hue2}, 70%, 40%)`);
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, PW, PH);
	ctx.fillStyle = "rgba(255,255,255,0.15)";
	ctx.font = "bold 48px sans-serif";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("B", PW / 2, PH / 2);
	return ctx.getImageData(0, 0, PW, PH);
}

const FALLBACK_A = makeGradientFrame(220, 260);
const FALLBACK_B = makeGradientFrameB(20, 50);

function makeSampler(data: Uint8ClampedArray, w: number, h: number) {
	return (ch: number, x: number, y: number): number => {
		const px = Math.max(0, Math.min(w - 1, Math.round(x)));
		const py = Math.max(0, Math.min(h - 1, Math.round(y)));
		return data[(py * w + px) * 4 + ch];
	};
}

function renderFrame(
	ctx: CanvasRenderingContext2D,
	srcA: ImageData,
	srcB: ImageData,
	P: number,
	shader: ShaderFn,
) {
	const dst = ctx.createImageData(PW, PH);
	const dstD = dst.data;
	const aD = srcA.data;
	const bD = srcB.data;
	const regs = new Float64Array(16);
	const sA = makeSampler(aD, PW, PH);
	const sB = makeSampler(bD, PW, PH);

	const shaderCtx: ShaderCtx = {
		A: 0, B: 0, P, X: 0, Y: 0, W: PW, H: PH, C: 0, r: regs, sA, sB,
	};

	for (let y = 0; y < PH; y++) {
		for (let x = 0; x < PW; x++) {
			const idx = (y * PW + x) * 4;
			shaderCtx.X = x;
			shaderCtx.Y = y;
			shaderCtx.P = P;
			for (let ch = 0; ch < 4; ch++) {
				shaderCtx.A = aD[idx + ch];
				shaderCtx.B = bD[idx + ch];
				shaderCtx.C = ch;
				const v = shader(shaderCtx);
				dstD[idx + ch] = Math.max(0, Math.min(255, Math.round(v)));
			}
		}
	}

	ctx.putImageData(dst, 0, 0);
}

interface TransitionPreviewProps {
	transitionType: TransitionType;
	easing?: EasingType;
	durationMs: number;
	prevSrc?: string;
	nextSrc?: string;
	prevType?: "video" | "image" | "audio";
	nextType?: "video" | "image" | "audio";
}

export function TransitionPreview({
	transitionType,
	easing,
	durationMs,
	prevSrc,
	nextSrc,
	prevType,
	nextType,
}: TransitionPreviewProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [frameA, setFrameA] = useState<ImageData | null>(null);
	const [frameB, setFrameB] = useState<ImageData | null>(null);

	useEffect(() => {
		if (prevSrc && prevType && prevType !== "audio") {
			captureFrame(prevSrc, prevType, "end").then((f) => setFrameA(f));
		}
	}, [prevSrc, prevType]);

	useEffect(() => {
		if (nextSrc && nextType && nextType !== "audio") {
			captureFrame(nextSrc, nextType, "start").then((f) => setFrameB(f));
		}
	}, [nextSrc, nextType]);

	const shader = useMemo(() => {
		const xfadeName = XFADE_MAP[transitionType];
		const transitionExpr = xfadeName ? TRANSITION_EXPR_MAP[xfadeName] : undefined;
		if (!transitionExpr) return compileExpr("st(0,P);A*ld(0)+B*(1-ld(0))");

		const easingMeta = easing ? EASING_BY_TYPE.get(easing) : undefined;
		const easingExpr = easingMeta?.expr ?? "st(0,P)";
		return compileExpr(`${easingExpr};${transitionExpr}`);
	}, [transitionType, easing]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const srcA = frameA ?? FALLBACK_A;
		const srcB = frameB ?? FALLBACK_B;
		let animId = 0;
		let startTime = 0;
		const cycleDuration = durationMs + 600;

		function animate(timestamp: number) {
			if (!startTime) startTime = timestamp;
			const elapsed = (timestamp - startTime) % cycleDuration;
			const t = Math.min(1, elapsed / durationMs);
			const P = 1 - t;
			renderFrame(ctx!, srcA, srcB, P, shader);
			animId = requestAnimationFrame(animate);
		}

		animId = requestAnimationFrame(animate);
		return () => cancelAnimationFrame(animId);
	}, [frameA, frameB, shader, durationMs]);

	return (
		<canvas
			ref={canvasRef}
			width={PW}
			height={PH}
			className="w-full rounded-lg border border-border"
		/>
	);
}
