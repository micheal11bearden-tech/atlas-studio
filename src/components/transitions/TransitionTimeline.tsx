import { useRef, useCallback, useState, useEffect, useMemo } from "react";
import type { TransitionScene, Keyframe } from "../../lib/video/transitions/types";
import { findNode, updateNode } from "../../lib/video/transitions/sceneGraph";
import { tryCompile } from "../../lib/video/transitions/expressions";

type PlaybackMode = "loop" | "ping-pong" | "once";

interface TransitionTimelineProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	selectedNodeId: string | null;
	timeMs: number;
	onTimeChange: (timeMs: number) => void;
	isPlaying: boolean;
	onPlayPauseToggle: () => void;
	playbackMode?: PlaybackMode;
	onPlaybackModeChange?: (mode: PlaybackMode) => void;
}

const EASING_PRESETS = [
	"linear",
	"easeInQuad", "easeOutQuad", "easeInOutQuad",
	"easeInCubic", "easeOutCubic", "easeInOutCubic",
	"easeInQuart", "easeOutQuart", "easeInOutQuart",
	"easeInBack", "easeOutBack", "easeInOutBack",
	"easeInElastic", "easeOutElastic",
	"easeInBounce", "easeOutBounce",
];

const PROPERTY_LABELS: Record<string, string> = {
	"transform3d.x": "X",
	"transform3d.y": "Y",
	"transform3d.z": "Z",
	"transform3d.rotateX": "Rot X",
	"transform3d.rotateY": "Rot Y",
	"transform3d.rotateZ": "Rot Z",
	"transform3d.scale": "Scale",
	"transform3d.opacity": "Opacity",
};

interface DragState {
	trackId: string;
	keyframeIndex: number;
	startX: number;
	originalTimeMs: number;
}

export function TransitionTimeline({
	scene,
	onSceneChange,
	selectedNodeId,
	timeMs,
	onTimeChange,
	isPlaying,
	onPlayPauseToggle,
	playbackMode = "loop",
	onPlaybackModeChange,
}: TransitionTimelineProps) {
	const scrubRef = useRef<HTMLDivElement>(null);
	const [isScrubbing, setIsScrubbing] = useState(false);
	const [expandedTracks, setExpandedTracks] = useState<Set<string>>(new Set());
	const [editingEasing, setEditingEasing] = useState<{ trackId: string; kfIndex: number } | null>(null);
	const [dragState, setDragState] = useState<DragState | null>(null);
	const dragRef = useRef<DragState | null>(null);

	const progress = scene.durationMs > 0 ? timeMs / scene.durationMs : 0;

	const selectedNode = useMemo(() => {
		if (!selectedNodeId) return null;
		return findNode(scene, selectedNodeId) ?? null;
	}, [scene, selectedNodeId]);

	const calcTimeFromClientX = useCallback((clientX: number): number => {
		const track = scrubRef.current;
		if (!track) return 0;
		const rect = track.getBoundingClientRect();
		const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
		return Math.round(ratio * scene.durationMs);
	}, [scene.durationMs]);

	const handleScrubStart = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
		e.preventDefault();
		setIsScrubbing(true);
		onTimeChange(calcTimeFromClientX(e.clientX));
	}, [calcTimeFromClientX, onTimeChange]);

	useEffect(() => {
		if (!isScrubbing) return;

		const handleMouseMove = (e: MouseEvent) => {
			onTimeChange(calcTimeFromClientX(e.clientX));
		};

		const handleMouseUp = () => {
			setIsScrubbing(false);
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);

		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, [isScrubbing, calcTimeFromClientX, onTimeChange]);

	// Keyframe drag handling
	useEffect(() => {
		if (!dragState) return;
		dragRef.current = dragState;

		const handleMouseMove = (e: MouseEvent) => {
			const ds = dragRef.current;
			if (!ds || !selectedNodeId) return;

			const track = scrubRef.current;
			if (!track) return;
			const rect = track.getBoundingClientRect();
			const deltaX = e.clientX - ds.startX;
			const deltaPct = deltaX / rect.width;
			const deltaMs = Math.round(deltaPct * scene.durationMs);
			const newTime = Math.max(0, Math.min(scene.durationMs, ds.originalTimeMs + deltaMs));

			const node = findNode(scene, selectedNodeId);
			if (!node) return;

			const updatedTracks = node.keyframeTracks.map((t) => {
				if (t.id !== ds.trackId) return t;
				const updatedKfs = t.keyframes.map((kf, i) =>
					i === ds.keyframeIndex ? { ...kf, timeMs: newTime } : kf
				);
				return { ...t, keyframes: updatedKfs.sort((a, b) => a.timeMs - b.timeMs) };
			});

			onSceneChange(updateNode(scene, selectedNodeId, { keyframeTracks: updatedTracks }));
		};

		const handleMouseUp = () => {
			setDragState(null);
			dragRef.current = null;
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);
		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, [dragState, scene, selectedNodeId, onSceneChange]);

	const toggleTrackExpand = useCallback((trackId: string) => {
		setExpandedTracks((prev) => {
			const next = new Set(prev);
			if (next.has(trackId)) next.delete(trackId);
			else next.add(trackId);
			return next;
		});
	}, []);

	const handleKeyframeDragStart = useCallback((e: React.MouseEvent, trackId: string, kfIndex: number, kf: Keyframe) => {
		e.stopPropagation();
		e.preventDefault();
		setDragState({
			trackId,
			keyframeIndex: kfIndex,
			startX: e.clientX,
			originalTimeMs: kf.timeMs,
		});
	}, []);

	const handleAddKeyframe = useCallback((trackId: string) => {
		if (!selectedNodeId) return;
		const node = findNode(scene, selectedNodeId);
		if (!node) return;

		const updatedTracks = node.keyframeTracks.map((t) => {
			if (t.id !== trackId) return t;
			const exists = t.keyframes.some((kf) => Math.abs(kf.timeMs - timeMs) < 10);
			if (exists) return t;

			const newKf: Keyframe = { timeMs, value: 0, easing: "linear" };
			const kfs = [...t.keyframes, newKf].sort((a, b) => a.timeMs - b.timeMs);
			return { ...t, keyframes: kfs };
		});

		onSceneChange(updateNode(scene, selectedNodeId, { keyframeTracks: updatedTracks }));
	}, [scene, selectedNodeId, timeMs, onSceneChange]);

	const handleEasingChange = useCallback((trackId: string, kfIndex: number, easing: string) => {
		if (!selectedNodeId) return;
		const node = findNode(scene, selectedNodeId);
		if (!node) return;

		const updatedTracks = node.keyframeTracks.map((t) => {
			if (t.id !== trackId) return t;
			const updatedKfs = t.keyframes.map((kf, i) =>
				i === kfIndex ? { ...kf, easing } : kf
			);
			return { ...t, keyframes: updatedKfs };
		});

		onSceneChange(updateNode(scene, selectedNodeId, { keyframeTracks: updatedTracks }));
		setEditingEasing(null);
	}, [scene, selectedNodeId, onSceneChange]);

	const handleExpressionChange = useCallback((trackId: string, expression: string) => {
		if (!selectedNodeId) return;
		const node = findNode(scene, selectedNodeId);
		if (!node) return;

		const updatedTracks = node.keyframeTracks.map((t) => {
			if (t.id !== trackId) return t;
			return { ...t, expression: expression || undefined };
		});

		onSceneChange(updateNode(scene, selectedNodeId, { keyframeTracks: updatedTracks }));
	}, [scene, selectedNodeId, onSceneChange]);

	return (
		<div className="border-t border-zinc-800 bg-zinc-900">
			{/* Transport bar */}
			<div className="flex items-center gap-3 px-3 py-2 border-b border-zinc-800">
				<button
					onClick={onPlayPauseToggle}
					className="w-7 h-7 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 rounded text-sm"
				>
					{isPlaying ? (
						<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
							<rect x="3" y="2" width="4" height="12" rx="1" />
							<rect x="9" y="2" width="4" height="12" rx="1" />
						</svg>
					) : (
						<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
							<path d="M4 2L14 8L4 14Z" />
						</svg>
					)}
				</button>
				{onPlaybackModeChange && (
					<button
						onClick={() => {
							const modes: PlaybackMode[] = ["loop", "ping-pong", "once"];
							const next = modes[(modes.indexOf(playbackMode) + 1) % modes.length];
							onPlaybackModeChange(next);
						}}
						className="w-7 h-7 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 rounded text-[10px] text-zinc-400"
						title={`Playback: ${playbackMode}`}
					>
						{playbackMode === "loop" && (
							<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
								<path d="M13 4H5l2-2H5L2 5l3 3h2L5 6h8v4H5v2h8a2 2 0 002-2V6a2 2 0 00-2-2z" />
							</svg>
						)}
						{playbackMode === "ping-pong" && (
							<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
								<path d="M2 5l3-3v2h6l3 3-3 3v-2H5l-3-3z" />
								<path d="M14 11l-3 3v-2H5l-3-3 3-3v2h6l3 3z" opacity="0.5" />
							</svg>
						)}
						{playbackMode === "once" && (
							<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
								<path d="M3 4h8l-2-2h2l3 3-3 3h-2l2-2H3V4z" />
							</svg>
						)}
					</button>
				)}
				<span className="text-xs text-zinc-400 tabular-nums w-24">
					{(timeMs / 1000).toFixed(1)}s / {(scene.durationMs / 1000).toFixed(1)}s
				</span>
				<div className="flex items-center gap-2 text-xs">
					<span className="text-zinc-500">Duration:</span>
					<input
						type="number"
						value={scene.durationMs}
						onChange={(e) => onSceneChange({ ...scene, durationMs: Number(e.target.value) })}
						className="w-20 bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5 text-zinc-300 text-xs"
						min={100}
						max={5000}
						step={100}
					/>
					<span className="text-zinc-500">ms</span>
				</div>
			</div>

			{/* Scrub bar */}
			<div className="px-3 py-2">
				<div
					ref={scrubRef}
					className={`relative h-6 bg-zinc-800 rounded ${isScrubbing ? "cursor-grabbing" : "cursor-grab"}`}
					onMouseDown={handleScrubStart}
				>
					{/* Playhead */}
					<div
						className="absolute top-0 bottom-0 w-0.5 bg-blue-500 z-10"
						style={{ left: `${progress * 100}%` }}
					/>
					{/* Top-level keyframe markers (when no tracks expanded) */}
					{selectedNode && expandedTracks.size === 0 &&
						selectedNode.keyframeTracks
							.flatMap((t) => t.keyframes)
							.map((kf, i) => (
								<div
									key={i}
									className="absolute top-1/2 -translate-y-1/2 w-2 h-2 bg-amber-400 rotate-45"
									style={{ left: `${(kf.timeMs / scene.durationMs) * 100}%` }}
								/>
							))
					}
				</div>
			</div>

			{/* Per-property keyframe tracks */}
			{selectedNode && selectedNode.keyframeTracks.length > 0 && (
				<div className="border-t border-zinc-800 max-h-48 overflow-y-auto">
					{selectedNode.keyframeTracks.map((track) => {
						const isExpanded = expandedTracks.has(track.id);
						return (
							<div key={track.id} className="border-b border-zinc-800/50">
								{/* Track header */}
								<div className="flex items-center gap-2 px-3 py-1 hover:bg-zinc-800/50">
									<button
										onClick={() => toggleTrackExpand(track.id)}
										className="text-zinc-500 hover:text-zinc-300"
									>
										<svg
											viewBox="0 0 16 16"
											className={`w-3 h-3 transition-transform ${isExpanded ? "rotate-90" : ""}`}
											fill="currentColor"
										>
											<path d="M6 4L10 8L6 12Z" />
										</svg>
									</button>
									<span className="text-xs text-zinc-400 w-16 truncate">
										{PROPERTY_LABELS[track.property] ?? track.property}
									</span>
									<div className="flex-1 relative h-5">
										{/* Track keyframe diamonds */}
										{track.keyframes.map((kf, ki) => (
											<div
												key={ki}
												className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 cursor-grab active:cursor-grabbing ${
													dragState?.trackId === track.id && dragState?.keyframeIndex === ki
														? "bg-amber-300 scale-125"
														: "bg-amber-400 hover:bg-amber-300"
												}`}
												style={{ left: `${(kf.timeMs / scene.durationMs) * 100}%`, marginLeft: "-5px" }}
												onMouseDown={(e) => handleKeyframeDragStart(e, track.id, ki, kf)}
												title={`${kf.timeMs}ms = ${kf.value} (${kf.easing ?? "linear"})`}
											/>
										))}
									</div>
									<button
										onClick={() => handleAddKeyframe(track.id)}
										className="text-xs text-zinc-600 hover:text-zinc-300 px-1"
										title="Add keyframe at current time"
									>
										+
									</button>
								</div>

								{/* Expanded keyframe details */}
								{isExpanded && (
									<div className="pl-10 pr-3 pb-2">
										{track.keyframes.map((kf, ki) => (
											<div key={ki} className="flex items-center gap-2 py-0.5 text-xs">
												<span className="text-zinc-500 w-14 tabular-nums">
													{(kf.timeMs / 1000).toFixed(2)}s
												</span>
												<span className="text-zinc-400 w-12 tabular-nums">
													{typeof kf.value === "number" ? kf.value.toFixed(1) : kf.value}
												</span>
												<div className="relative">
													<button
														onClick={() => setEditingEasing(
															editingEasing?.trackId === track.id && editingEasing?.kfIndex === ki
																? null
																: { trackId: track.id, kfIndex: ki }
														)}
														className="text-zinc-500 hover:text-zinc-300 bg-zinc-800 rounded px-1.5 py-0.5 text-[10px]"
													>
														{kf.easing ?? "linear"}
													</button>
													{editingEasing?.trackId === track.id && editingEasing?.kfIndex === ki && (
														<div className="absolute bottom-full left-0 mb-1 z-50 bg-zinc-800 border border-zinc-700 rounded shadow-xl py-1 max-h-48 overflow-y-auto min-w-[160px]">
															{EASING_PRESETS.map((preset) => (
																<button
																	key={preset}
																	onClick={() => handleEasingChange(track.id, ki, preset)}
																	className={`w-full text-left px-3 py-1 text-[11px] hover:bg-zinc-700 ${
																		(kf.easing ?? "linear") === preset
																			? "text-blue-400"
																			: "text-zinc-300"
																	}`}
																>
																	{preset}
																</button>
															))}
														</div>
													)}
												</div>
											</div>
										))}
										{/* Expression input */}
										<div className="mt-1.5 pt-1.5 border-t border-zinc-800/50">
											<div className="flex items-center gap-1.5">
												<span className="text-[9px] text-zinc-600 uppercase tracking-wider">ƒ(x)</span>
												<input
													type="text"
													value={track.expression ?? ""}
													onChange={(e) => handleExpressionChange(track.id, e.target.value)}
													placeholder="e.g. sin(time * PI * 2) * 100"
													className={`flex-1 bg-zinc-900 border rounded px-1.5 py-0.5 text-[10px] font-mono placeholder:text-zinc-700 ${
														track.expression && !tryCompile(track.expression).ok
															? "border-red-600 text-red-400"
															: "border-zinc-700 text-zinc-300"
													}`}
												/>
											</div>
											{track.expression && !tryCompile(track.expression).ok && (
												<p className="text-[9px] text-red-500 mt-0.5 pl-6">
													{(tryCompile(track.expression) as { ok: false; error: string }).error}
												</p>
											)}
											{track.expression && tryCompile(track.expression).ok && (
												<p className="text-[9px] text-green-600 mt-0.5 pl-6">Expression active (overrides keyframes)</p>
											)}
										</div>
									</div>
								)}
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
