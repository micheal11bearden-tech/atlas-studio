import { useRef, useEffect } from "react";

interface TimelinePlayheadProps {
	widthPx: number;
	heightPx: number;
	currentTimeSec: number;
	zoom: number;
	scrollLeft: number;
	getTimeSec?: () => number;
	isPlaying: boolean;
}

export function TimelinePlayhead({
	widthPx,
	heightPx,
	currentTimeSec,
	zoom,
	scrollLeft,
	getTimeSec,
	isPlaying,
}: TimelinePlayheadProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		let rafId: number;

		const draw = (timeSec: number) => {
			const dpr = window.devicePixelRatio || 1;
			canvas.width = widthPx * dpr;
			canvas.height = heightPx * dpr;
			ctx.scale(dpr, dpr);
			ctx.clearRect(0, 0, widthPx, heightPx);

			const x = timeSec * zoom - scrollLeft;
			if (x < -2 || x > widthPx + 2) return;

			ctx.strokeStyle = "#ef4444";
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(x, 0);
			ctx.lineTo(x, heightPx);
			ctx.stroke();

			ctx.fillStyle = "#ef4444";
			ctx.beginPath();
			ctx.moveTo(x - 5, 0);
			ctx.lineTo(x + 5, 0);
			ctx.lineTo(x, 8);
			ctx.closePath();
			ctx.fill();
		};

		if (isPlaying && getTimeSec) {
			const tick = () => {
				draw(getTimeSec());
				rafId = requestAnimationFrame(tick);
			};
			rafId = requestAnimationFrame(tick);
		} else {
			draw(currentTimeSec);
		}

		return () => {
			if (rafId) cancelAnimationFrame(rafId);
		};
	}, [widthPx, heightPx, currentTimeSec, zoom, scrollLeft, getTimeSec, isPlaying]);

	return (
		<canvas
			ref={canvasRef}
			className="absolute inset-0 pointer-events-none"
			style={{ width: widthPx, height: heightPx }}
		/>
	);
}
