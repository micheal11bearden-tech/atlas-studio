import { useRef, useEffect } from "react";
import { drawWaveform } from "../../lib/splice/waveformRenderer";
import type { WaveformPeaks, AudioClip } from "../../lib/splice/types";
import { clipDuration } from "../../lib/splice/types";

interface WaveformCanvasProps {
	clip: AudioClip;
	peaks: WaveformPeaks | null;
	sampleRate: number;
	color: string;
	pixelsPerSecond: number;
	selected: boolean;
	onDragStart: (clipId: string, e: React.MouseEvent) => void;
}

const TRACK_HEIGHT = 80;

export function WaveformCanvas({
	clip, peaks, sampleRate, color, pixelsPerSecond, selected, onDragStart,
}: WaveformCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const dur = clipDuration(clip);
	const width = Math.max(1, Math.round(dur * pixelsPerSecond));

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !peaks) return;

		const dpr = window.devicePixelRatio || 1;
		canvas.width = width * dpr;
		canvas.height = TRACK_HEIGHT * dpr;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		ctx.scale(dpr, dpr);
		ctx.clearRect(0, 0, width, TRACK_HEIGHT);

		drawWaveform(ctx, {
			peaks,
			sampleRate,
			color,
			startSec: clip.trimStartSec,
			durationSec: dur,
			pixelsPerSecond,
			height: TRACK_HEIGHT,
			fadeInSec: clip.fadeInSec,
			fadeOutSec: clip.fadeOutSec,
		});
	}, [clip, peaks, sampleRate, color, pixelsPerSecond, width, dur]);

	return (
		<canvas
			ref={canvasRef}
			className={`absolute top-0 cursor-grab active:cursor-grabbing rounded-sm ${
				selected ? "ring-2 ring-accent ring-offset-1 ring-offset-panel" : ""
			}`}
			style={{
				left: `${clip.offsetSec * pixelsPerSecond}px`,
				width: `${width}px`,
				height: `${TRACK_HEIGHT}px`,
			}}
			onMouseDown={(e) => { e.stopPropagation(); onDragStart(clip.id, e); }}
		/>
	);
}
