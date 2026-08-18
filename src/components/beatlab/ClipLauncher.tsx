import { useCallback } from "react";
import type { Scene } from "../../lib/beatlab/scenes";
import type { TrackState } from "../../lib/audio/trackConfig";
import type { ClipState } from "../../lib/audio/sequencerV2";

interface Props {
	scenes: Scene[];
	tracks: TrackState[];
	activeSceneIndex: number;
	clipStates: Map<string, ClipState>;
	currentStep: number;
	playing: boolean;
	onLaunchClip: (trackId: string, sceneIndex: number) => void;
	onLaunchScene: (sceneIndex: number) => void;
	onStopClip: (trackId: string) => void;
	onStopAll: () => void;
	onSelectScene: (index: number) => void;
}

function ClipCell({
	scene,
	sceneIndex,
	trackId,
	trackColor,
	hasContent,
	clipState,
	playing,
	currentStep,
	steps,
	onLaunch,
}: {
	scene: Scene;
	sceneIndex: number;
	trackId: string;
	trackColor: string;
	hasContent: boolean;
	clipState: ClipState | undefined;
	playing: boolean;
	currentStep: number;
	steps: number;
	onLaunch: (trackId: string, sceneIndex: number) => void;
}) {
	const isPlaying = clipState?.playing === scene.id;
	const isQueued = clipState?.queued === scene.id;
	const isStopping = clipState?.queued === "__stop__" && clipState?.playing === scene.id;

	const progress = isPlaying && playing ? currentStep / steps : 0;

	return (
		<button
			onClick={() => onLaunch(trackId, sceneIndex)}
			className={`relative w-full h-8 rounded border transition-all overflow-hidden ${
				isPlaying
					? "border-white/60"
					: isQueued
						? "border-white/40"
						: hasContent
							? "border-border/50 hover:border-white/30"
							: "border-border/20 hover:border-border/40"
			}`}
			style={{
				background: isPlaying
					? `${trackColor}40`
					: isQueued
						? `${trackColor}20`
						: hasContent
							? `${trackColor}15`
							: undefined,
			}}
		>
			{/* Progress bar for playing clips */}
			{isPlaying && playing && (
				<div
					className="absolute left-0 top-0 bottom-0 opacity-25"
					style={{
						width: `${progress * 100}%`,
						background: trackColor,
					}}
				/>
			)}

			{/* Content indicator */}
			{hasContent && (
				<div className="absolute inset-1 flex items-center justify-center">
					<div
						className="w-full h-2 rounded-sm opacity-60"
						style={{ background: trackColor }}
					>
						{/* Mini grid preview */}
						<div className="flex h-full gap-px px-px items-end">
							{(() => {
								const data = scene.trackData[trackId];
								if (!data) return null;
								const blockCount = Math.min(16, data.grid.length);
								return Array.from({ length: blockCount }, (_, i) => {
									const vel = data.grid[i] ?? 0;
									return (
										<div
											key={i}
											className="flex-1 rounded-sm"
											style={{
												height: vel > 0 ? `${Math.max(30, (vel / 127) * 100)}%` : "0%",
												background: vel > 0 ? "rgba(255,255,255,0.6)" : "transparent",
											}}
										/>
									);
								});
							})()}
						</div>
					</div>
				</div>
			)}

			{/* State indicators */}
			{isPlaying && (
				<div className="absolute top-0.5 left-0.5">
					<div
						className={`w-1.5 h-1.5 rounded-full ${isStopping ? "bg-red-400 animate-pulse" : "bg-green-400"}`}
					/>
				</div>
			)}
			{isQueued && !isPlaying && (
				<div className="absolute top-0.5 left-0.5">
					<div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
				</div>
			)}
		</button>
	);
}

export function ClipLauncher({
	scenes,
	tracks,
	activeSceneIndex,
	clipStates,
	currentStep,
	playing,
	onLaunchClip,
	onLaunchScene,
	onStopClip,
	onStopAll,
	onSelectScene,
}: Props) {
	const handleCellClick = useCallback((trackId: string, sceneIndex: number) => {
		onLaunchClip(trackId, sceneIndex);
	}, [onLaunchClip]);

	return (
		<div className="flex flex-col h-full min-w-0 min-h-0 overflow-auto">
			{/* Header: track names */}
			<div className="flex shrink-0 sticky top-0 z-10 bg-panel">
				{/* Scene launch column header */}
				<div className="w-10 shrink-0" />
				{/* Scene select column header */}
				<div className="w-7 shrink-0" />

				{tracks.map((track) => (
					<div
						key={track.config.id}
						className="flex-1 min-w-[48px] max-w-[100px] px-1 py-1 text-center"
					>
						<span
							className="text-[8px] font-bold uppercase tracking-wider truncate block"
							style={{ color: track.config.color }}
						>
							{track.config.name}
						</span>
					</div>
				))}

				{/* Stop column header */}
				<div className="w-10 shrink-0" />
			</div>

			{/* Grid rows: one per scene */}
			<div className="flex-1 flex flex-col gap-0.5 p-1">
				{scenes.map((scene, sceneIndex) => (
					<div key={scene.id} className="flex items-center gap-0.5">
						{/* Scene launch button */}
						<button
							onClick={() => onLaunchScene(sceneIndex)}
							className="w-10 h-8 shrink-0 rounded text-[9px] font-bold transition-colors hover:brightness-125 flex items-center justify-center gap-0.5"
							style={{
								background: `${scene.color}30`,
								color: scene.color,
								borderLeft: `3px solid ${scene.color}`,
							}}
							title={`Launch all: ${scene.name}`}
						>
							<span className="text-[10px]">&#9654;</span>
							<span className="truncate">{String.fromCharCode(65 + sceneIndex)}</span>
						</button>

						{/* Scene select for editing */}
						<button
							onClick={() => onSelectScene(sceneIndex)}
							className={`w-6 h-8 shrink-0 rounded text-[8px] font-bold transition-colors flex items-center justify-center ${
								sceneIndex === activeSceneIndex
									? "bg-accent/30 text-accent"
									: "bg-card/30 text-text-muted/40 hover:text-text-muted"
							}`}
							title={`Edit scene ${String.fromCharCode(65 + sceneIndex)}`}
						>
							&#9998;
						</button>

						{/* Clip cells */}
						{tracks.map((track) => {
							const data = scene.trackData[track.config.id];
							const hasContent = data
								? data.grid.some((v) => v > 0) || data.pianoNotes.length > 0
								: false;

							return (
								<div
									key={track.config.id}
									className="flex-1 min-w-[48px] max-w-[100px]"
								>
									<ClipCell
										scene={scene}
										sceneIndex={sceneIndex}
										trackId={track.config.id}
										trackColor={track.config.color}
										hasContent={hasContent}
										clipState={clipStates.get(track.config.id)}
										playing={playing}
										currentStep={currentStep}
										steps={scene.steps}
										onLaunch={handleCellClick}
									/>
								</div>
							);
						})}

						{/* Row spacer */}
						<div className="w-10 shrink-0" />
					</div>
				))}
			</div>

			{/* Bottom: track stop buttons */}
			<div className="flex shrink-0 sticky bottom-0 z-10 bg-panel border-t border-border/30 py-1">
				{/* Global stop */}
				<button
					onClick={onStopAll}
					className="w-10 h-6 shrink-0 rounded mx-0.5 text-[8px] font-bold text-red-400/60 hover:text-red-400 bg-card/30 hover:bg-red-400/10 transition-colors flex items-center justify-center"
					title="Stop all clips"
				>
					&#9632;
				</button>
				{/* Edit spacer */}
				<div className="w-7 shrink-0" />

				{tracks.map((track) => {
					const cs = clipStates.get(track.config.id);
					const isActive = !!cs?.playing;
					return (
						<div
							key={track.config.id}
							className="flex-1 min-w-[48px] max-w-[100px] px-0.5"
						>
							<button
								onClick={() => onStopClip(track.config.id)}
								disabled={!isActive}
								className={`w-full h-6 rounded text-[8px] font-bold transition-colors flex items-center justify-center ${
									isActive
										? "text-red-400/80 hover:text-red-400 bg-card/40 hover:bg-red-400/10"
										: "text-text-muted/20 bg-card/20 cursor-default"
								}`}
								title={`Stop ${track.config.name}`}
							>
								&#9632;
							</button>
						</div>
					);
				})}

				{/* Row spacer */}
				<div className="w-10 shrink-0" />
			</div>
		</div>
	);
}
