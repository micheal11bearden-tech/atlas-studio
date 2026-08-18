import { useRef, useCallback } from "react";

interface Props {
	value: number;
	min: number;
	max: number;
	label: string;
	onChange: (value: number) => void;
	size?: number;
	color?: string;
}

// Convert a 0-1 normalised value to degrees in the -135 → +135 range
function normToDeg(norm: number): number {
	return -135 + norm * 270;
}

// Polar → Cartesian helper (angle in degrees, 0° = top)
function polar(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
	const rad = (angleDeg - 90) * (Math.PI / 180);
	return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

// Build an SVG arc path segment
function arcPath(
	cx: number,
	cy: number,
	r: number,
	startDeg: number,
	endDeg: number,
): string {
	const [sx, sy] = polar(cx, cy, r, startDeg);
	const [ex, ey] = polar(cx, cy, r, endDeg);
	const span = endDeg - startDeg;
	const large = span > 180 ? 1 : 0;
	return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
}

export function Knob({
	value,
	min,
	max,
	label,
	onChange,
	size = 36,
	color = "var(--color-brand)",
}: Props) {
	const norm = max === min ? 0 : Math.max(0, Math.min(1, (value - min) / (max - min)));
	const currentDeg = normToDeg(norm);

	const cx = size / 2;
	const cy = size / 2;
	const outerR = size / 2 - 2;
	const trackR = outerR - 4;
	const dotR = 2;

	// Arc angles
	const trackStart = -135;
	const trackEnd = 135;
	const valueStart = -135;
	const valueEnd = currentDeg;

	// Indicator dot position
	const [dotX, dotY] = polar(cx, cy, trackR, currentDeg);

	// Drag state
	const dragRef = useRef<{ startY: number; startValue: number } | null>(null);

	const onPointerDown = useCallback(
		(e: React.PointerEvent<SVGSVGElement>) => {
			e.currentTarget.setPointerCapture(e.pointerId);
			dragRef.current = { startY: e.clientY, startValue: value };
		},
		[value],
	);

	const onPointerMove = useCallback(
		(e: React.PointerEvent<SVGSVGElement>) => {
			if (!dragRef.current) return;
			const delta = dragRef.current.startY - e.clientY; // up = positive
			const range = max - min;
			const sensitivity = range / 120; // full range over 120px drag
			const next = Math.max(min, Math.min(max, dragRef.current.startValue + delta * sensitivity));
			onChange(next);
		},
		[min, max, onChange],
	);

	const onPointerUp = useCallback(
		(e: React.PointerEvent<SVGSVGElement>) => {
			e.currentTarget.releasePointerCapture(e.pointerId);
			dragRef.current = null;
		},
		[],
	);

	const onDoubleClick = useCallback(() => {
		onChange((min + max) / 2);
	}, [min, max, onChange]);

	// Format value display
	const displayValue = (() => {
		if (Math.abs(max - min) >= 100) return value.toFixed(0);
		if (Math.abs(max - min) >= 1) return value.toFixed(2);
		return value.toFixed(3);
	})();

	return (
		<div className="flex flex-col items-center gap-0.5 select-none">
			<svg
				width={size}
				height={size}
				viewBox={`0 0 ${size} ${size}`}
				className="cursor-ns-resize"
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onDoubleClick={onDoubleClick}
			>
				{/* Background circle */}
				<circle
					cx={cx}
					cy={cy}
					r={outerR}
					fill="var(--color-card)"
					stroke="var(--color-border)"
					strokeWidth={1}
				/>

				{/* Gray track arc (full 270°) */}
				<path
					d={arcPath(cx, cy, trackR, trackStart, trackEnd)}
					fill="none"
					stroke="var(--color-border)"
					strokeWidth={2.5}
					strokeLinecap="round"
				/>

				{/* Colored value arc */}
				{norm > 0 && (
					<path
						d={arcPath(cx, cy, trackR, valueStart, valueEnd)}
						fill="none"
						stroke={color}
						strokeWidth={2.5}
						strokeLinecap="round"
					/>
				)}

				{/* Indicator dot */}
				<circle
					cx={dotX}
					cy={dotY}
					r={dotR}
					fill={norm > 0 ? color : "var(--color-border)"}
				/>
			</svg>

			{/* Value display */}
			<span
				className="text-[8px] font-mono leading-tight"
				style={{ color: "var(--color-text-secondary)" }}
			>
				{displayValue}
			</span>

			{/* Label */}
			<span
				className="text-[7px] uppercase tracking-wider leading-tight"
				style={{ color: "var(--color-text-muted)" }}
			>
				{label}
			</span>
		</div>
	);
}
