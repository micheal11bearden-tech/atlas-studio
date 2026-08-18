import { useRef, useEffect } from "react";
import type { MeterLevels } from "../../lib/audio/audioEngine";

interface Props {
	levels: MeterLevels;
	orientation?: "vertical" | "horizontal";
	width?: number;
	height?: number;
	color?: string;
}

const CLIP_THRESHOLD = 0.95;
const PEAK_HOLD_FRAMES = 30;

function dbFromLinear(linear: number): number {
	if (linear <= 0) return -Infinity;
	return 20 * Math.log10(linear);
}

function linearScale(db: number, minDb: number, maxDb: number): number {
	if (db <= minDb) return 0;
	if (db >= maxDb) return 1;
	return (db - minDb) / (maxDb - minDb);
}

export function PeakMeter({ levels, orientation = "vertical", width, height, color }: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const peakHoldRef = useRef({ value: 0, frames: 0 });

	const w = width ?? (orientation === "vertical" ? 6 : 40);
	const h = height ?? (orientation === "vertical" ? 80 : 4);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const dpr = window.devicePixelRatio || 1;
		canvas.width = w * dpr;
		canvas.height = h * dpr;
		ctx.scale(dpr, dpr);

		const minDb = -60;
		const maxDb = 0;

		const peakDb = dbFromLinear(levels.peak);
		const rmsDb = dbFromLinear(levels.rms);

		const peakNorm = linearScale(peakDb, minDb, maxDb);
		const rmsNorm = linearScale(rmsDb, minDb, maxDb);

		// Peak hold indicator
		const hold = peakHoldRef.current;
		if (peakNorm >= hold.value) {
			hold.value = peakNorm;
			hold.frames = PEAK_HOLD_FRAMES;
		} else if (hold.frames > 0) {
			hold.frames--;
		} else {
			hold.value = Math.max(0, hold.value - 0.02);
		}

		ctx.clearRect(0, 0, w, h);

		if (orientation === "vertical") {
			drawVertical(ctx, w, h, rmsNorm, peakNorm, hold.value, levels.peak >= CLIP_THRESHOLD, color);
		} else {
			drawHorizontal(ctx, w, h, rmsNorm, peakNorm, hold.value, levels.peak >= CLIP_THRESHOLD, color);
		}
	});

	return (
		<canvas
			ref={canvasRef}
			style={{ width: w, height: h }}
			className="block shrink-0"
		/>
	);
}

function drawVertical(
	ctx: CanvasRenderingContext2D,
	w: number, h: number,
	rms: number, peak: number, holdValue: number,
	clipping: boolean, trackColor?: string,
) {
	const grad = ctx.createLinearGradient(0, h, 0, 0);
	grad.addColorStop(0, trackColor ?? "#22c55e");
	grad.addColorStop(0.6, "#eab308");
	grad.addColorStop(0.85, "#f97316");
	grad.addColorStop(1, "#ef4444");

	// RMS fill
	const rmsH = rms * h;
	ctx.fillStyle = grad;
	ctx.globalAlpha = 0.5;
	ctx.fillRect(0, h - rmsH, w, rmsH);

	// Peak fill (brighter)
	const peakH = peak * h;
	ctx.globalAlpha = 0.9;
	ctx.fillRect(0, h - peakH, w, peakH);

	// Peak hold line
	if (holdValue > 0.01) {
		const holdY = h - holdValue * h;
		ctx.globalAlpha = 1;
		ctx.fillStyle = clipping ? "#ef4444" : "#ffffff";
		ctx.fillRect(0, holdY, w, 1);
	}

	ctx.globalAlpha = 1;
}

function drawHorizontal(
	ctx: CanvasRenderingContext2D,
	w: number, h: number,
	rms: number, peak: number, holdValue: number,
	clipping: boolean, trackColor?: string,
) {
	const grad = ctx.createLinearGradient(0, 0, w, 0);
	grad.addColorStop(0, trackColor ?? "#22c55e");
	grad.addColorStop(0.6, "#eab308");
	grad.addColorStop(0.85, "#f97316");
	grad.addColorStop(1, "#ef4444");

	// RMS fill
	const rmsW = rms * w;
	ctx.fillStyle = grad;
	ctx.globalAlpha = 0.5;
	ctx.fillRect(0, 0, rmsW, h);

	// Peak fill
	const peakW = peak * w;
	ctx.globalAlpha = 0.9;
	ctx.fillRect(0, 0, peakW, h);

	// Peak hold line
	if (holdValue > 0.01) {
		const holdX = holdValue * w;
		ctx.globalAlpha = 1;
		ctx.fillStyle = clipping ? "#ef4444" : "#ffffff";
		ctx.fillRect(holdX - 1, 0, 1, h);
	}

	ctx.globalAlpha = 1;
}
