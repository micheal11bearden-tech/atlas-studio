import { useRef, useState, useCallback, useEffect } from "react";

interface CurveEditorProps {
	cp1x: number;
	cp1y: number;
	cp2x: number;
	cp2y: number;
	onChange: (cp1x: number, cp1y: number, cp2x: number, cp2y: number) => void;
	onPresetSelect?: (easing: string) => void;
}

interface Point {
	x: number;
	y: number;
}

const PRESETS: { name: string; cp: [number, number, number, number] }[] = [
	{ name: "linear", cp: [0, 0, 1, 1] },
	{ name: "easeInQuad", cp: [0.55, 0.085, 0.68, 0.53] },
	{ name: "easeOutQuad", cp: [0.25, 0.46, 0.45, 0.94] },
	{ name: "easeInOutQuad", cp: [0.455, 0.03, 0.515, 0.955] },
	{ name: "easeInCubic", cp: [0.55, 0.055, 0.675, 0.19] },
	{ name: "easeOutCubic", cp: [0.215, 0.61, 0.355, 1] },
	{ name: "easeInOutCubic", cp: [0.645, 0.045, 0.355, 1] },
	{ name: "easeInBack", cp: [0.6, -0.28, 0.735, 0.045] },
	{ name: "easeOutBack", cp: [0.175, 0.885, 0.32, 1.275] },
	{ name: "easeInOutBack", cp: [0.68, -0.55, 0.265, 1.55] },
	{ name: "easeOutElastic", cp: [0.2, 1.3, 0.3, 1] },
	{ name: "easeOutBounce", cp: [0.22, 0.61, 0.36, 1] },
];

const CANVAS_SIZE = 200;
const PAD = 20;
const GRAPH_SIZE = CANVAS_SIZE - PAD * 2;

function graphToCanvas(p: Point): Point {
	return {
		x: PAD + p.x * GRAPH_SIZE,
		y: PAD + (1 - p.y) * GRAPH_SIZE,
	};
}

function canvasToGraph(p: Point): Point {
	return {
		x: Math.max(-0.2, Math.min(1.2, (p.x - PAD) / GRAPH_SIZE)),
		y: Math.max(-0.5, Math.min(1.5, 1 - (p.y - PAD) / GRAPH_SIZE)),
	};
}

function sampleCubicBezier(cp1x: number, cp1y: number, cp2x: number, cp2y: number, steps: number): Point[] {
	const points: Point[] = [];
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const u = 1 - t;
		const x = 3 * u * u * t * cp1x + 3 * u * t * t * cp2x + t * t * t;
		const y = 3 * u * u * t * cp1y + 3 * u * t * t * cp2y + t * t * t;
		points.push({ x, y });
	}
	return points;
}

export function TransitionCurveEditor({
	cp1x, cp1y, cp2x, cp2y,
	onChange,
	onPresetSelect,
}: CurveEditorProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [dragging, setDragging] = useState<"cp1" | "cp2" | null>(null);

	const draw = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

		// Background grid
		ctx.strokeStyle = "rgba(255,255,255,0.05)";
		ctx.lineWidth = 1;
		for (let i = 0; i <= 4; i++) {
			const pos = PAD + (GRAPH_SIZE / 4) * i;
			ctx.beginPath();
			ctx.moveTo(pos, PAD);
			ctx.lineTo(pos, PAD + GRAPH_SIZE);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(PAD, pos);
			ctx.lineTo(PAD + GRAPH_SIZE, pos);
			ctx.stroke();
		}

		// Diagonal reference (linear)
		ctx.strokeStyle = "rgba(255,255,255,0.1)";
		ctx.setLineDash([4, 4]);
		ctx.beginPath();
		const p0 = graphToCanvas({ x: 0, y: 0 });
		const p1 = graphToCanvas({ x: 1, y: 1 });
		ctx.moveTo(p0.x, p0.y);
		ctx.lineTo(p1.x, p1.y);
		ctx.stroke();
		ctx.setLineDash([]);

		// Curve
		const curvePoints = sampleCubicBezier(cp1x, cp1y, cp2x, cp2y, 60);
		ctx.strokeStyle = "#3b82f6";
		ctx.lineWidth = 2;
		ctx.beginPath();
		const start = graphToCanvas(curvePoints[0]);
		ctx.moveTo(start.x, start.y);
		for (let i = 1; i < curvePoints.length; i++) {
			const cp = graphToCanvas(curvePoints[i]);
			ctx.lineTo(cp.x, cp.y);
		}
		ctx.stroke();

		// Control point lines
		const anchor0 = graphToCanvas({ x: 0, y: 0 });
		const anchor1 = graphToCanvas({ x: 1, y: 1 });
		const cp1Pos = graphToCanvas({ x: cp1x, y: cp1y });
		const cp2Pos = graphToCanvas({ x: cp2x, y: cp2y });

		ctx.strokeStyle = "rgba(251, 191, 36, 0.6)";
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(anchor0.x, anchor0.y);
		ctx.lineTo(cp1Pos.x, cp1Pos.y);
		ctx.stroke();

		ctx.strokeStyle = "rgba(167, 139, 250, 0.6)";
		ctx.beginPath();
		ctx.moveTo(anchor1.x, anchor1.y);
		ctx.lineTo(cp2Pos.x, cp2Pos.y);
		ctx.stroke();

		// Anchor points
		ctx.fillStyle = "#ffffff";
		ctx.beginPath();
		ctx.arc(anchor0.x, anchor0.y, 4, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(anchor1.x, anchor1.y, 4, 0, Math.PI * 2);
		ctx.fill();

		// Control points
		ctx.fillStyle = "#fbbf24";
		ctx.beginPath();
		ctx.arc(cp1Pos.x, cp1Pos.y, 5, 0, Math.PI * 2);
		ctx.fill();

		ctx.fillStyle = "#a78bfa";
		ctx.beginPath();
		ctx.arc(cp2Pos.x, cp2Pos.y, 5, 0, Math.PI * 2);
		ctx.fill();
	}, [cp1x, cp1y, cp2x, cp2y]);

	useEffect(() => {
		draw();
	}, [draw]);

	const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const mx = e.clientX - rect.left;
		const my = e.clientY - rect.top;

		const cp1Pos = graphToCanvas({ x: cp1x, y: cp1y });
		const cp2Pos = graphToCanvas({ x: cp2x, y: cp2y });

		const d1 = Math.sqrt((mx - cp1Pos.x) ** 2 + (my - cp1Pos.y) ** 2);
		const d2 = Math.sqrt((mx - cp2Pos.x) ** 2 + (my - cp2Pos.y) ** 2);

		if (d1 < 10) setDragging("cp1");
		else if (d2 < 10) setDragging("cp2");
	}, [cp1x, cp1y, cp2x, cp2y]);

	useEffect(() => {
		if (!dragging) return;

		const handleMove = (e: MouseEvent) => {
			const canvas = canvasRef.current;
			if (!canvas) return;
			const rect = canvas.getBoundingClientRect();
			const mx = e.clientX - rect.left;
			const my = e.clientY - rect.top;
			const graphPt = canvasToGraph({ x: mx, y: my });

			if (dragging === "cp1") {
				onChange(graphPt.x, graphPt.y, cp2x, cp2y);
			} else {
				onChange(cp1x, cp1y, graphPt.x, graphPt.y);
			}
		};

		const handleUp = () => setDragging(null);

		window.addEventListener("mousemove", handleMove);
		window.addEventListener("mouseup", handleUp);
		return () => {
			window.removeEventListener("mousemove", handleMove);
			window.removeEventListener("mouseup", handleUp);
		};
	}, [dragging, cp1x, cp1y, cp2x, cp2y, onChange]);

	return (
		<div className="flex flex-col gap-2">
			<canvas
				ref={canvasRef}
				width={CANVAS_SIZE}
				height={CANVAS_SIZE}
				className="bg-zinc-900 rounded border border-zinc-700 cursor-crosshair"
				onMouseDown={handleMouseDown}
			/>

			{/* Numeric inputs */}
			<div className="grid grid-cols-4 gap-1 text-[10px]">
				<label className="text-zinc-500 flex flex-col items-center">
					<span className="text-amber-400">x1</span>
					<input
						type="number"
						value={cp1x.toFixed(2)}
						step={0.05}
						onChange={(e) => onChange(Number(e.target.value), cp1y, cp2x, cp2y)}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-center text-zinc-300"
					/>
				</label>
				<label className="text-zinc-500 flex flex-col items-center">
					<span className="text-amber-400">y1</span>
					<input
						type="number"
						value={cp1y.toFixed(2)}
						step={0.05}
						onChange={(e) => onChange(cp1x, Number(e.target.value), cp2x, cp2y)}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-center text-zinc-300"
					/>
				</label>
				<label className="text-zinc-500 flex flex-col items-center">
					<span className="text-purple-400">x2</span>
					<input
						type="number"
						value={cp2x.toFixed(2)}
						step={0.05}
						onChange={(e) => onChange(cp1x, cp1y, Number(e.target.value), cp2y)}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-center text-zinc-300"
					/>
				</label>
				<label className="text-zinc-500 flex flex-col items-center">
					<span className="text-purple-400">y2</span>
					<input
						type="number"
						value={cp2y.toFixed(2)}
						step={0.05}
						onChange={(e) => onChange(cp1x, cp1y, cp2x, Number(e.target.value))}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-center text-zinc-300"
					/>
				</label>
			</div>

			{/* Presets */}
			<div className="flex flex-wrap gap-1">
				{PRESETS.map((preset) => (
					<button
						key={preset.name}
						onClick={() => {
							onChange(...preset.cp);
							onPresetSelect?.(preset.name);
						}}
						className="px-1.5 py-0.5 text-[10px] bg-zinc-800 hover:bg-zinc-700 rounded text-zinc-400 hover:text-zinc-200"
						title={`cubic-bezier(${preset.cp.join(", ")})`}
					>
						{preset.name.replace("easeIn", "In").replace("easeOut", "Out").replace("ease", "")}
					</button>
				))}
			</div>
		</div>
	);
}
