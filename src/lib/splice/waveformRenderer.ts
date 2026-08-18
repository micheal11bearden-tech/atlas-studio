import type { WaveformPeaks, TimeSelection } from "./types";

export interface WaveformDrawOptions {
	peaks: WaveformPeaks;
	sampleRate: number;
	color: string;
	startSec: number;
	durationSec: number;
	pixelsPerSecond: number;
	height: number;
	fadeInSec: number;
	fadeOutSec: number;
}

export function drawWaveform(ctx: CanvasRenderingContext2D, opts: WaveformDrawOptions): void {
	const { peaks, sampleRate, color, startSec, durationSec, pixelsPerSecond, height, fadeInSec, fadeOutSec } = opts;
	const w = durationSec * pixelsPerSecond;
	const midY = height / 2;

	const startSample = Math.floor(startSec * sampleRate);
	const startBucket = Math.floor(startSample / peaks.samplesPerBucket);
	const endSample = Math.floor((startSec + durationSec) * sampleRate);
	const endBucket = Math.min(Math.ceil(endSample / peaks.samplesPerBucket), peaks.positive.length);
	const totalBuckets = endBucket - startBucket;

	if (totalBuckets <= 0) return;

	ctx.fillStyle = color;
	ctx.globalAlpha = 0.3;
	ctx.fillRect(0, 0, w, height);

	ctx.globalAlpha = 1;
	ctx.beginPath();
	for (let i = 0; i < totalBuckets; i++) {
		const x = (i / totalBuckets) * w;
		const bi = startBucket + i;
		if (bi >= peaks.positive.length) break;

		let amp = peaks.positive[bi];
		amp *= fadeMultiplier(i, totalBuckets, fadeInSec, fadeOutSec, durationSec);
		const y = midY - amp * midY;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	for (let i = totalBuckets - 1; i >= 0; i--) {
		const x = (i / totalBuckets) * w;
		const bi = startBucket + i;
		if (bi >= peaks.negative.length) continue;

		let amp = peaks.negative[bi];
		amp *= fadeMultiplier(i, totalBuckets, fadeInSec, fadeOutSec, durationSec);
		const y = midY - amp * midY;
		ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.globalAlpha = 0.7;
	ctx.fill();
	ctx.globalAlpha = 1;

	if (fadeInSec > 0) {
		const fadeW = (fadeInSec / durationSec) * w;
		const grad = ctx.createLinearGradient(0, 0, fadeW, 0);
		grad.addColorStop(0, "rgba(0,0,0,0.6)");
		grad.addColorStop(1, "rgba(0,0,0,0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, fadeW, height);
	}
	if (fadeOutSec > 0) {
		const fadeW = (fadeOutSec / durationSec) * w;
		const grad = ctx.createLinearGradient(w - fadeW, 0, w, 0);
		grad.addColorStop(0, "rgba(0,0,0,0)");
		grad.addColorStop(1, "rgba(0,0,0,0.6)");
		ctx.fillStyle = grad;
		ctx.fillRect(w - fadeW, 0, fadeW, height);
	}
}

function fadeMultiplier(
	bucketIndex: number,
	totalBuckets: number,
	fadeInSec: number,
	fadeOutSec: number,
	durationSec: number,
): number {
	const pos = bucketIndex / totalBuckets;
	const timeSec = pos * durationSec;
	let mul = 1;
	if (fadeInSec > 0 && timeSec < fadeInSec) {
		mul *= timeSec / fadeInSec;
	}
	if (fadeOutSec > 0 && timeSec > durationSec - fadeOutSec) {
		mul *= (durationSec - timeSec) / fadeOutSec;
	}
	return mul;
}

export function drawPlayhead(
	ctx: CanvasRenderingContext2D,
	positionSec: number,
	pixelsPerSecond: number,
	height: number,
	scrollOffsetSec: number,
): void {
	const x = (positionSec - scrollOffsetSec) * pixelsPerSecond;
	if (x < 0) return;
	ctx.strokeStyle = "#ef4444";
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.moveTo(x, 0);
	ctx.lineTo(x, height);
	ctx.stroke();
}

export function drawTimescale(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	pixelsPerSecond: number,
	scrollOffsetSec: number,
): void {
	ctx.fillStyle = "#1a1a2e";
	ctx.fillRect(0, 0, width, height);

	const startSec = Math.floor(scrollOffsetSec);
	const endSec = Math.ceil(scrollOffsetSec + width / pixelsPerSecond);

	let step = 1;
	if (pixelsPerSecond < 20) step = 10;
	else if (pixelsPerSecond < 50) step = 5;
	else if (pixelsPerSecond < 100) step = 2;

	ctx.fillStyle = "#9ca3af";
	ctx.font = "10px monospace";
	ctx.textAlign = "center";

	for (let s = Math.floor(startSec / step) * step; s <= endSec; s += step) {
		const x = (s - scrollOffsetSec) * pixelsPerSecond;
		if (x < 0) continue;

		ctx.strokeStyle = "#374151";
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(x, height - 8);
		ctx.lineTo(x, height);
		ctx.stroke();

		const min = Math.floor(s / 60);
		const sec = s % 60;
		ctx.fillText(`${min}:${sec.toString().padStart(2, "0")}`, x, height - 12);
	}
}

export function drawSelection(
	ctx: CanvasRenderingContext2D,
	selection: TimeSelection,
	pixelsPerSecond: number,
	height: number,
	scrollOffsetSec: number,
): void {
	const x = (selection.startSec - scrollOffsetSec) * pixelsPerSecond;
	const w = (selection.endSec - selection.startSec) * pixelsPerSecond;
	ctx.fillStyle = "rgba(59, 130, 246, 0.15)";
	ctx.fillRect(x, 0, w, height);
	ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
	ctx.lineWidth = 1;
	ctx.strokeRect(x, 0, w, height);
}
