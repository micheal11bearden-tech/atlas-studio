import { useRef, useCallback } from "react";

interface Props {
	value: number;
	min?: number;
	max?: number;
	height?: number;
	width?: number;
	color?: string;
	label?: string;
	peakLevel?: number;
	onChange: (value: number) => void;
}

export function VerticalFader({
	value,
	min = 0,
	max = 1,
	height = 100,
	width = 24,
	color = "var(--color-accent)",
	label,
	peakLevel,
	onChange,
}: Props) {
	const trackRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<{ startY: number; startValue: number } | null>(null);

	const norm = max === min ? 0 : (value - min) / (max - min);
	const trackHeight = height - 16;
	const fillHeight = norm * trackHeight;
	const thumbY = trackHeight - fillHeight;

	// Peak meter
	const peakNorm = peakLevel !== undefined
		? Math.max(0, Math.min(1, (peakLevel - min) / (max - min)))
		: 0;
	const peakFill = peakNorm * trackHeight;

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		dragRef.current = { startY: e.clientY, startValue: value };
	}, [value]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (!dragRef.current) return;
		const delta = dragRef.current.startY - e.clientY;
		const range = max - min;
		const sensitivity = range / trackHeight;
		const next = Math.max(min, Math.min(max, dragRef.current.startValue + delta * sensitivity));
		onChange(next);
	}, [min, max, trackHeight, onChange]);

	const handlePointerUp = useCallback((e: React.PointerEvent) => {
		e.currentTarget.releasePointerCapture(e.pointerId);
		dragRef.current = null;
	}, []);

	const handleDoubleClick = useCallback(() => {
		onChange((min + max) * 0.4);
	}, [min, max, onChange]);

	const handleTrackClick = useCallback((e: React.MouseEvent) => {
		const track = trackRef.current;
		if (!track) return;
		const rect = track.getBoundingClientRect();
		const py = e.clientY - rect.top;
		const clickNorm = 1 - py / trackHeight;
		onChange(min + clickNorm * (max - min));
	}, [min, max, trackHeight, onChange]);

	return (
		<div className="flex flex-col items-center gap-0.5 select-none" style={{ width }}>
			{/* dB markings */}
			<div className="relative" style={{ height: trackHeight, width }}>
				{/* Track background */}
				<div
					ref={trackRef}
					className="absolute left-1/2 -translate-x-1/2 bg-panel border border-border/50 rounded-sm overflow-hidden cursor-pointer"
					style={{ width: 8, height: trackHeight }}
					onClick={handleTrackClick}
				>
					{/* Peak meter (behind fader fill) */}
					{peakLevel !== undefined && peakNorm > 0 && (
						<div
							className="absolute bottom-0 left-0 right-0 transition-all duration-75"
							style={{
								height: peakFill,
								background: peakNorm > 0.9
									? "linear-gradient(to top, #2ecc71, #f1c40f, #e74c3c)"
									: peakNorm > 0.7
									? "linear-gradient(to top, #2ecc71, #f1c40f)"
									: "#2ecc71",
								opacity: 0.3,
							}}
						/>
					)}

					{/* Value fill */}
					<div
						className="absolute bottom-0 left-0 right-0 rounded-sm transition-none"
						style={{
							height: fillHeight,
							backgroundColor: color,
							opacity: 0.7,
						}}
					/>
				</div>

				{/* Fader thumb */}
				<div
					className="absolute left-1/2 -translate-x-1/2 cursor-ns-resize z-10"
					style={{
						top: thumbY - 3,
						width: width - 4,
						height: 6,
					}}
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={handlePointerUp}
					onDoubleClick={handleDoubleClick}
				>
					<div
						className="w-full h-full rounded-sm border border-border"
						style={{ backgroundColor: "var(--color-card)", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }}
					>
						<div className="w-full h-px absolute top-1/2 left-0" style={{ backgroundColor: color }} />
					</div>
				</div>

				{/* Scale markers */}
				{[0, 0.25, 0.5, 0.75, 1].map((n) => (
					<div
						key={n}
						className="absolute right-0 w-1.5 h-px"
						style={{
							top: (1 - n) * trackHeight,
							backgroundColor: "rgba(255,255,255,0.15)",
						}}
					/>
				))}
			</div>

			{/* Value */}
			<span className="text-[7px] font-mono text-text-muted">
				{Math.round(value * 100)}
			</span>

			{/* Label */}
			{label && (
				<span className="text-[7px] text-text-muted uppercase tracking-wider truncate max-w-full">
					{label}
				</span>
			)}
		</div>
	);
}
