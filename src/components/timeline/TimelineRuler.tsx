import { useRef, useEffect, useCallback } from "react";

interface TimelineRulerProps {
	widthPx: number;
	zoom: number;
	scrollLeft: number;
	onSeek: (timeMs: number) => void;
}

const RULER_HEIGHT = 24;

export function TimelineRuler({ widthPx, zoom, scrollLeft, onSeek }: TimelineRulerProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const dpr = window.devicePixelRatio || 1;
		canvas.width = widthPx * dpr;
		canvas.height = RULER_HEIGHT * dpr;
		ctx.scale(dpr, dpr);

		ctx.clearRect(0, 0, widthPx, RULER_HEIGHT);

		const styles = getComputedStyle(document.documentElement);
		const textColor = styles.getPropertyValue("--color-text-muted").trim() || "#9ca3af";
		const tickColor = styles.getPropertyValue("--color-border").trim() || "#374151";

		const scrollSec = scrollLeft / zoom;
		const visibleSec = widthPx / zoom;
		const startSec = Math.floor(scrollSec);
		const endSec = Math.ceil(scrollSec + visibleSec);

		let step = 1;
		if (zoom < 20) step = 10;
		else if (zoom < 50) step = 5;
		else if (zoom < 100) step = 2;

		ctx.fillStyle = textColor;
		ctx.font = "10px monospace";
		ctx.textAlign = "center";

		for (let s = Math.floor(startSec / step) * step; s <= endSec; s += step) {
			const x = s * zoom - scrollLeft;
			if (x < -20 || x > widthPx + 20) continue;

			ctx.strokeStyle = tickColor;
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(x, RULER_HEIGHT - 8);
			ctx.lineTo(x, RULER_HEIGHT);
			ctx.stroke();

			const min = Math.floor(s / 60);
			const sec = s % 60;
			ctx.fillText(`${min}:${sec.toString().padStart(2, "0")}`, x, RULER_HEIGHT - 12);
		}

		const halfStep = step / 2;
		for (let s = Math.floor(startSec / halfStep) * halfStep; s <= endSec; s += halfStep) {
			if (s % step === 0) continue;
			const x = s * zoom - scrollLeft;
			if (x < 0 || x > widthPx) continue;
			ctx.strokeStyle = tickColor;
			ctx.lineWidth = 0.5;
			ctx.beginPath();
			ctx.moveTo(x, RULER_HEIGHT - 4);
			ctx.lineTo(x, RULER_HEIGHT);
			ctx.stroke();
		}
	}, [widthPx, zoom, scrollLeft]);

	const handleClick = useCallback((e: React.MouseEvent) => {
		const rect = e.currentTarget.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const timeSec = (x + scrollLeft) / zoom;
		onSeek(Math.max(0, timeSec) * 1000);
	}, [scrollLeft, zoom, onSeek]);

	return (
		<canvas
			ref={canvasRef}
			width={widthPx}
			height={RULER_HEIGHT}
			className="block cursor-pointer shrink-0"
			style={{ width: widthPx, height: RULER_HEIGHT }}
			onClick={handleClick}
		/>
	);
}
