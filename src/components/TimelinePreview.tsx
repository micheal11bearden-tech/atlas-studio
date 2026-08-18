import { useRef, useEffect, useState } from "react";
import type { RefObject } from "react";
import type { CaptionStyle, CaptionEntry } from "../lib/captions/types";
import { CaptionOverlay } from "./CaptionOverlay";

interface TimelinePreviewProps {
	canvasRef: RefObject<HTMLCanvasElement | null>;
	hasContent: boolean;
	activeCaption: CaptionEntry | null;
	captionStyle: CaptionStyle;
	currentTimeMs: number;
}

export function TimelinePreview({
	canvasRef,
	hasContent,
	activeCaption,
	captionStyle,
	currentTimeMs,
}: TimelinePreviewProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [size, setSize] = useState({ width: 640, height: 360 });

	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const obs = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (!entry) return;
			const { width, height } = entry.contentRect;
			if (width > 0 && height > 0) {
				setSize({ width, height });
				const canvas = canvasRef.current;
				if (canvas) {
					canvas.width = Math.round(width);
					canvas.height = Math.round(height);
				}
			}
		});
		obs.observe(el);
		return () => obs.disconnect();
	}, [canvasRef]);

	if (!hasContent) {
		return (
			<div className="w-full h-full flex items-center justify-center">
				<div className="w-[640px] h-[360px] rounded-lg bg-black/60 border border-border flex items-center justify-center">
					<div className="text-center">
						<span className="text-4xl block mb-3">🎬</span>
						<p className="text-sm text-text-muted">Timeline Preview</p>
						<p className="text-xs text-text-tertiary mt-1">
							Add clips to the timeline to preview
						</p>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div
			ref={containerRef}
			className="relative w-full h-full flex items-center justify-center"
		>
			<div className="relative max-w-full max-h-full" style={{ aspectRatio: "16/9" }}>
				<canvas
					ref={canvasRef}
					width={size.width}
					height={size.height}
					className="w-full h-full rounded-lg border border-border bg-black"
					style={{ maxHeight: "60vh" }}
				/>
				<CaptionOverlay
					entry={activeCaption}
					style={captionStyle}
					currentTimeMs={currentTimeMs}
					containerWidth={size.width}
					containerHeight={size.height}
				/>
			</div>
		</div>
	);
}
