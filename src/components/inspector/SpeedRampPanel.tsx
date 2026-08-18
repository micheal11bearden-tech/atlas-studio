import { useCallback, useRef } from "react";
import type { SpeedKeyframe } from "../../lib/encoding/types";

interface SpeedRampPanelProps {
	speedMap: SpeedKeyframe[];
	baseSpeed: number;
	clipDurationMs: number;
	onChange: (speedMap: SpeedKeyframe[]) => void;
	onBaseSpeedChange: (speed: number) => void;
}

const PRESETS: { label: string; build: (durationMs: number) => SpeedKeyframe[] }[] = [
	{
		label: "Ramp In",
		build: (d) => [
			{ timeMs: 0, speed: 0.25 },
			{ timeMs: d * 0.6, speed: 1.0 },
		],
	},
	{
		label: "Ramp Out",
		build: (d) => [
			{ timeMs: 0, speed: 1.0 },
			{ timeMs: d * 0.4, speed: 0.25 },
		],
	},
	{
		label: "Speed Bump",
		build: (d) => [
			{ timeMs: 0, speed: 1.0 },
			{ timeMs: d * 0.3, speed: 2.5 },
			{ timeMs: d * 0.7, speed: 1.0 },
		],
	},
	{
		label: "Freeze & Go",
		build: (d) => [
			{ timeMs: 0, speed: 1.0 },
			{ timeMs: d * 0.3, speed: 0 },
			{ timeMs: d * 0.5, speed: 1.0 },
		],
	},
];

const SPEED_MAX = 4;
const CURVE_HEIGHT = 80;
const CURVE_PADDING = 4;

export function SpeedRampPanel({
	speedMap,
	baseSpeed,
	clipDurationMs,
	onChange,
	onBaseSpeedChange,
}: SpeedRampPanelProps) {
	const svgRef = useRef<SVGSVGElement>(null);

	const toX = useCallback((timeMs: number, width: number) => {
		return CURVE_PADDING + (timeMs / clipDurationMs) * (width - CURVE_PADDING * 2);
	}, [clipDurationMs]);

	const toY = useCallback((speed: number) => {
		const ratio = Math.min(speed / SPEED_MAX, 1);
		return CURVE_HEIGHT - CURVE_PADDING - ratio * (CURVE_HEIGHT - CURVE_PADDING * 2);
	}, []);

	const handleSvgClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
		const svg = svgRef.current;
		if (!svg) return;
		const rect = svg.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const y = e.clientY - rect.top;
		const width = rect.width;

		const timeMs = Math.round(((x - CURVE_PADDING) / (width - CURVE_PADDING * 2)) * clipDurationMs);
		const speed = Math.max(0, Math.min(SPEED_MAX,
			((CURVE_HEIGHT - CURVE_PADDING - y) / (CURVE_HEIGHT - CURVE_PADDING * 2)) * SPEED_MAX,
		));

		const clampedTime = Math.max(0, Math.min(clipDurationMs, timeMs));
		const rounded = Math.round(speed * 100) / 100;
		onChange([...speedMap, { timeMs: clampedTime, speed: rounded }].sort((a, b) => a.timeMs - b.timeMs));
	}, [clipDurationMs, speedMap, onChange]);

	const handleDragKeyframe = useCallback((index: number, e: React.MouseEvent) => {
		const svg = svgRef.current;
		if (!svg) return;
		e.stopPropagation();

		const onMove = (ev: MouseEvent) => {
			const rect = svg.getBoundingClientRect();
			const x = ev.clientX - rect.left;
			const y = ev.clientY - rect.top;
			const width = rect.width;

			const timeMs = Math.max(0, Math.min(clipDurationMs,
				Math.round(((x - CURVE_PADDING) / (width - CURVE_PADDING * 2)) * clipDurationMs),
			));
			const speed = Math.max(0, Math.min(SPEED_MAX,
				((CURVE_HEIGHT - CURVE_PADDING - y) / (CURVE_HEIGHT - CURVE_PADDING * 2)) * SPEED_MAX,
			));

			const updated = speedMap.map((kf, i) =>
				i === index ? { timeMs, speed: Math.round(speed * 100) / 100 } : kf,
			);
			onChange(updated.sort((a, b) => a.timeMs - b.timeMs));
		};

		const onUp = () => {
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onUp);
		};

		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onUp);
	}, [clipDurationMs, speedMap, onChange]);

	const removeKeyframe = useCallback((index: number) => {
		onChange(speedMap.filter((_, i) => i !== index));
	}, [speedMap, onChange]);

	const addFreezeFrame = useCallback(() => {
		const midMs = clipDurationMs / 2;
		const newMap = [
			...speedMap,
			{ timeMs: Math.round(midMs * 0.4), speed: 0 },
			{ timeMs: Math.round(midMs * 0.6), speed: baseSpeed },
		].sort((a, b) => a.timeMs - b.timeMs);
		onChange(newMap);
	}, [clipDurationMs, speedMap, baseSpeed, onChange]);

	const sorted = [...speedMap].sort((a, b) => a.timeMs - b.timeMs);

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Speed Ramp</p>

			{/* Base speed */}
			<div className="flex justify-between items-center mb-3">
				<span className="text-[11px] text-text-muted">Base speed</span>
				<div className="flex items-center gap-1">
					<input
						type="range"
						min={0.1}
						max={4}
						step={0.1}
						value={baseSpeed}
						onChange={(e) => onBaseSpeedChange(Number(e.target.value))}
						className="w-20 h-1 accent-accent"
					/>
					<span className="w-10 text-right text-[10px] text-text-primary font-mono">
						{baseSpeed.toFixed(1)}×
					</span>
				</div>
			</div>

			{/* Curve editor */}
			<div className="bg-panel rounded border border-border mb-2">
				<svg
					ref={svgRef}
					width="100%"
					height={CURVE_HEIGHT}
					className="cursor-crosshair"
					onClick={handleSvgClick}
				>
					{/* Grid lines */}
					{[0.25, 0.5, 0.75].map((ratio) => (
						<line
							key={ratio}
							x1={CURVE_PADDING}
							y1={toY(ratio * SPEED_MAX)}
							x2="100%"
							y2={toY(ratio * SPEED_MAX)}
							stroke="currentColor"
							strokeOpacity={0.1}
							strokeDasharray="2 2"
						/>
					))}
					{/* 1x reference line */}
					<line
						x1={CURVE_PADDING}
						y1={toY(1)}
						x2="100%"
						y2={toY(1)}
						stroke="currentColor"
						strokeOpacity={0.25}
						strokeDasharray="4 2"
					/>
					{/* Speed curve line */}
					{sorted.length > 0 && (
						<polyline
							points={sorted.map((kf) => {
								const el = svgRef.current;
								const w = el?.getBoundingClientRect().width ?? 200;
								return `${toX(kf.timeMs, w)},${toY(kf.speed)}`;
							}).join(" ")}
							fill="none"
							stroke="var(--color-accent, #6366f1)"
							strokeWidth={1.5}
							strokeLinejoin="round"
						/>
					)}
					{/* Keyframe dots */}
					{sorted.map((kf, i) => {
						const el = svgRef.current;
						const w = el?.getBoundingClientRect().width ?? 200;
						return (
							<circle
								key={i}
								cx={toX(kf.timeMs, w)}
								cy={toY(kf.speed)}
								r={4}
								fill={kf.speed === 0 ? "#ef4444" : "var(--color-accent, #6366f1)"}
								stroke="white"
								strokeWidth={1}
								className="cursor-grab"
								onMouseDown={(e) => handleDragKeyframe(i, e)}
								onDoubleClick={(e) => { e.stopPropagation(); removeKeyframe(i); }}
							/>
						);
					})}
				</svg>
			</div>

			<p className="text-[9px] text-text-tertiary mb-3">
				Click to add keyframes. Drag to adjust. Double-click to remove.
			</p>

			{/* Presets */}
			<div className="flex flex-wrap gap-1 mb-2">
				{PRESETS.map((preset) => (
					<button
						key={preset.label}
						onClick={() => onChange(preset.build(clipDurationMs))}
						className="px-2 py-1 text-[10px] bg-panel border border-border rounded hover:border-accent/50 text-text-muted hover:text-text-primary transition-colors"
					>
						{preset.label}
					</button>
				))}
			</div>

			{/* Freeze frame button */}
			<div className="flex gap-1">
				<button
					onClick={addFreezeFrame}
					className="flex-1 px-2 py-1.5 text-[10px] bg-panel border border-border rounded hover:border-red-400/50 text-text-muted hover:text-red-400 transition-colors"
				>
					❄ Freeze Frame
				</button>
				{speedMap.length > 0 && (
					<button
						onClick={() => onChange([])}
						className="px-2 py-1.5 text-[10px] bg-panel border border-border rounded hover:border-accent/50 text-text-muted hover:text-text-primary transition-colors"
					>
						Clear
					</button>
				)}
			</div>
		</div>
	);
}
