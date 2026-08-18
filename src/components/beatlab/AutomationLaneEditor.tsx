import { useRef, useCallback, useState, useEffect } from "react";
import type { AutomationLane, AutomationBreakpoint, AutomationTarget } from "../../lib/audio/automation";
import { TARGET_RANGES, TARGET_LABELS } from "../../lib/audio/automation";
import { trackColor } from "../../lib/beatlab/trackColors";
import type { TrackState } from "../../lib/audio/trackConfig";
import { patternTicks } from "../../lib/audio/ticks";

const AUTOMATION_TARGETS: AutomationTarget[] = [
	"volume", "pan", "filterFrequency", "filterResonance",
	"delayTime", "delayFeedback", "reverbMix", "distortionAmount",
];

interface Props {
	lanes: AutomationLane[];
	tracks: TrackState[];
	selectedTrackId: string | null;
	stepCount: 16 | 32 | 64;
	currentStep: number;
	playing: boolean;
	onAddLane: (trackId: string, target: AutomationTarget) => void;
	onRemoveLane: (laneId: string) => void;
	onToggleLane: (laneId: string) => void;
	onAddBreakpoint: (laneId: string, tick: number, value: number, curve?: AutomationBreakpoint["curve"]) => void;
	onRemoveBreakpoint: (laneId: string, tick: number) => void;
	onMoveBreakpoint: (laneId: string, originalTick: number, newTick: number, newValue: number) => void;
}

const LANE_HEIGHT = 80;
const LEFT_MARGIN = 80;

function LaneCanvas({
	lane,
	width,
	patternTickCount,
	currentStep,
	stepCount,
	playing,
	onAddBreakpoint,
	onRemoveBreakpoint,
	onMoveBreakpoint,
}: {
	lane: AutomationLane;
	width: number;
	patternTickCount: number;
	currentStep: number;
	stepCount: number;
	playing: boolean;
	onAddBreakpoint: (tick: number, value: number) => void;
	onRemoveBreakpoint: (tick: number) => void;
	onMoveBreakpoint: (originalTick: number, newTick: number, newValue: number) => void;
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const dragRef = useRef<{ bpTick: number } | null>(null);
	const [range] = useState(() => TARGET_RANGES[lane.target]);

	const pxToTick = useCallback((px: number) => {
		return Math.round((px / width) * patternTickCount);
	}, [width, patternTickCount]);

	const pxToValue = useCallback((py: number) => {
		const t = 1 - py / LANE_HEIGHT;
		return range[0] + t * (range[1] - range[0]);
	}, [range]);

	const tickToPx = useCallback((tick: number) => {
		return (tick / patternTickCount) * width;
	}, [width, patternTickCount]);

	const valueToPy = useCallback((value: number) => {
		const t = (value - range[0]) / (range[1] - range[0]);
		return LANE_HEIGHT * (1 - t);
	}, [range]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		canvas.width = width;
		canvas.height = LANE_HEIGHT;
		ctx.clearRect(0, 0, width, LANE_HEIGHT);

		// Grid lines
		ctx.strokeStyle = "rgba(255,255,255,0.05)";
		ctx.lineWidth = 1;
		for (let i = 0; i <= 4; i++) {
			const y = (LANE_HEIGHT / 4) * i;
			ctx.beginPath();
			ctx.moveTo(0, y);
			ctx.lineTo(width, y);
			ctx.stroke();
		}

		const barsCount = stepCount / 4;
		for (let i = 0; i <= barsCount; i++) {
			const x = (width / barsCount) * i;
			ctx.beginPath();
			ctx.moveTo(x, 0);
			ctx.lineTo(x, LANE_HEIGHT);
			ctx.stroke();
		}

		// Playhead
		if (playing && currentStep >= 0) {
			const playX = (currentStep / stepCount) * width;
			ctx.strokeStyle = "rgba(255,255,255,0.3)";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(playX, 0);
			ctx.lineTo(playX, LANE_HEIGHT);
			ctx.stroke();
		}

		const { breakpoints } = lane;
		if (breakpoints.length === 0) return;

		// Draw curve
		ctx.beginPath();
		ctx.strokeStyle = lane.color;
		ctx.lineWidth = 2;

		const firstX = tickToPx(breakpoints[0].tick);
		const firstY = valueToPy(breakpoints[0].value);
		ctx.moveTo(0, firstY);
		ctx.lineTo(firstX, firstY);

		for (let i = 0; i < breakpoints.length - 1; i++) {
			const a = breakpoints[i];
			const b = breakpoints[i + 1];
			const ax = tickToPx(a.tick);
			const ay = valueToPy(a.value);
			const bx = tickToPx(b.tick);
			const by = valueToPy(b.value);

			if (a.curve === "step") {
				ctx.lineTo(ax, ay);
				ctx.lineTo(bx, ay);
				ctx.lineTo(bx, by);
			} else {
				ctx.lineTo(ax, ay);
				ctx.lineTo(bx, by);
			}
		}

		const lastBp = breakpoints[breakpoints.length - 1];
		const lastX = tickToPx(lastBp.tick);
		const lastY = valueToPy(lastBp.value);
		ctx.lineTo(lastX, lastY);
		ctx.lineTo(width, lastY);
		ctx.stroke();

		// Fill under curve
		ctx.lineTo(width, LANE_HEIGHT);
		ctx.lineTo(0, LANE_HEIGHT);
		ctx.closePath();
		ctx.fillStyle = lane.color.replace(")", ",0.08)").replace("rgb(", "rgba(");
		if (lane.color.startsWith("#")) {
			ctx.fillStyle = lane.color + "14";
		}
		ctx.fill();

		// Draw breakpoint handles
		for (const bp of breakpoints) {
			const x = tickToPx(bp.tick);
			const y = valueToPy(bp.value);
			ctx.beginPath();
			ctx.arc(x, y, 4, 0, Math.PI * 2);
			ctx.fillStyle = lane.color;
			ctx.fill();
			ctx.strokeStyle = "#fff";
			ctx.lineWidth = 1.5;
			ctx.stroke();
		}
	}, [lane, width, currentStep, stepCount, playing, tickToPx, valueToPy]);

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;

		// Check if clicking near an existing breakpoint
		for (const bp of lane.breakpoints) {
			const bx = tickToPx(bp.tick);
			const by = valueToPy(bp.value);
			if (Math.abs(px - bx) < 8 && Math.abs(py - by) < 8) {
				if (e.button === 2 || e.ctrlKey) {
					onRemoveBreakpoint(bp.tick);
					return;
				}
				dragRef.current = { bpTick: bp.tick };
				canvas.setPointerCapture(e.pointerId);
				return;
			}
		}

		// Add new breakpoint
		const tick = pxToTick(px);
		const value = pxToValue(py);
		onAddBreakpoint(tick, Math.max(range[0], Math.min(range[1], value)));
	}, [lane.breakpoints, tickToPx, valueToPy, pxToTick, pxToValue, onAddBreakpoint, onRemoveBreakpoint, range]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (!dragRef.current) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;
		const newTick = Math.max(0, pxToTick(px));
		const newValue = Math.max(range[0], Math.min(range[1], pxToValue(py)));
		onMoveBreakpoint(dragRef.current.bpTick, newTick, newValue);
		dragRef.current.bpTick = newTick;
	}, [pxToTick, pxToValue, onMoveBreakpoint, range]);

	const handlePointerUp = useCallback(() => {
		dragRef.current = null;
	}, []);

	return (
		<canvas
			ref={canvasRef}
			width={width}
			height={LANE_HEIGHT}
			className="cursor-crosshair"
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
			onContextMenu={(e) => e.preventDefault()}
		/>
	);
}

export function AutomationLaneEditor({
	lanes,
	tracks,
	selectedTrackId,
	stepCount,
	currentStep,
	playing,
	onAddLane,
	onRemoveLane,
	onToggleLane,
	onAddBreakpoint,
	onRemoveBreakpoint,
	onMoveBreakpoint,
}: Props) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [containerWidth, setContainerWidth] = useState(600);

	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const obs = new ResizeObserver(() => setContainerWidth(el.clientWidth - LEFT_MARGIN));
		obs.observe(el);
		return () => obs.disconnect();
	}, []);

	const trackLanes = lanes.filter((l) => l.trackId === selectedTrackId);
	const ptTicks = patternTicks(stepCount);

	return (
		<div ref={containerRef} className="flex flex-col gap-1 p-2 overflow-y-auto h-full">
			{/* Header */}
			<div className="flex items-center justify-between mb-1">
				<span className="text-[9px] text-text-muted uppercase tracking-wider font-semibold">
					Automation
					{selectedTrackId && (
						<span className="ml-2 text-text-secondary normal-case">
							{tracks.find((t) => t.config.id === selectedTrackId)?.config.name ?? ""}
						</span>
					)}
				</span>
				{selectedTrackId && (
					<select
						value=""
						onChange={(e) => {
							if (e.target.value && selectedTrackId) {
								onAddLane(selectedTrackId, e.target.value as AutomationTarget);
							}
							e.target.value = "";
						}}
						className="bg-panel border border-border/50 rounded px-1.5 py-0.5 text-[9px] text-text-muted outline-none"
					>
						<option value="">+ Add Lane</option>
						{AUTOMATION_TARGETS.map((t) => (
							<option key={t} value={t}>{TARGET_LABELS[t]}</option>
						))}
					</select>
				)}
			</div>

			{!selectedTrackId && (
				<div className="flex items-center justify-center py-8 text-text-muted text-[11px]">
					Select a track to edit automation
				</div>
			)}

			{selectedTrackId && trackLanes.length === 0 && (
				<div className="flex flex-col items-center justify-center py-6 text-text-muted">
					<p className="text-[11px] mb-1">No automation lanes</p>
					<p className="text-[9px] text-text-muted/60">Use the dropdown above to add one</p>
				</div>
			)}

			{trackLanes.map((lane) => {
				const trackIdx = tracks.findIndex((t) => t.config.id === lane.trackId);
				return (
					<div key={lane.id} className="border border-border/30 rounded bg-card/20">
						{/* Lane header */}
						<div className="flex items-center gap-2 px-2 py-1 border-b border-border/20">
							<span
								className="w-2 h-2 rounded-full"
								style={{ backgroundColor: lane.color }}
							/>
							<button
								onClick={() => onToggleLane(lane.id)}
								className={`text-[9px] font-semibold transition-colors ${
									lane.enabled ? "text-text-primary" : "text-text-muted line-through"
								}`}
							>
								{TARGET_LABELS[lane.target]}
							</button>
							<span className="text-[8px] text-text-muted ml-auto">
								{lane.breakpoints.length} pts
							</span>
							<button
								onClick={() => onRemoveLane(lane.id)}
								className="text-[9px] text-red-400/50 hover:text-red-400"
							>
								✕
							</button>
						</div>

						{/* Lane canvas */}
						<div className="flex">
							{/* Y-axis labels */}
							<div className="flex flex-col justify-between w-[80px] shrink-0 px-1 py-0.5">
								<span className="text-[7px] text-text-muted">
									{TARGET_RANGES[lane.target][1]}
								</span>
								<span className="text-[7px] text-text-muted">
									{((TARGET_RANGES[lane.target][0] + TARGET_RANGES[lane.target][1]) / 2).toFixed(
										lane.target === "filterFrequency" ? 0 : 2
									)}
								</span>
								<span className="text-[7px] text-text-muted">
									{TARGET_RANGES[lane.target][0]}
								</span>
							</div>
							<LaneCanvas
								lane={lane}
								width={Math.max(100, containerWidth)}
								patternTickCount={ptTicks}
								currentStep={currentStep}
								stepCount={stepCount}
								playing={playing}
								onAddBreakpoint={(tick, value) => onAddBreakpoint(lane.id, tick, value)}
								onRemoveBreakpoint={(tick) => onRemoveBreakpoint(lane.id, tick)}
								onMoveBreakpoint={(orig, tick, val) => onMoveBreakpoint(lane.id, orig, tick, val)}
							/>
						</div>
					</div>
				);
			})}
		</div>
	);
}
