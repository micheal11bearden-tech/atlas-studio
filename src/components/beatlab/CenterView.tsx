import { useCallback, useMemo, useEffect, type ReactNode } from "react";

type CenterViewMode = "auto" | "steps" | "pianoroll" | "session";

interface Props {
	selectedTrackMode: "rhythm" | "melody" | null;
	centerView: CenterViewMode;
	onSetCenterView: (view: CenterViewMode) => void;
	stepSequencer: ReactNode;
	pianoRoll: ReactNode;
	clipLauncher: ReactNode;
}

export function CenterView({
	selectedTrackMode,
	centerView,
	onSetCenterView,
	stepSequencer,
	pianoRoll,
	clipLauncher,
}: Props) {
	const isMelodic = selectedTrackMode === "melody";

	useEffect(() => {
		if (centerView === "pianoroll" && !isMelodic) {
			onSetCenterView("auto");
		}
	}, [centerView, isMelodic, onSetCenterView]);

	const activeView = useMemo(() => {
		if (centerView === "session") return "session";
		if (centerView === "pianoroll" && isMelodic) return "pianoroll";
		if (centerView === "steps") return "steps";
		if (centerView === "auto" && isMelodic) return "pianoroll";
		return "steps";
	}, [centerView, isMelodic]);

	const handlePianoRollClick = useCallback(() => {
		if (centerView === "pianoroll") {
			onSetCenterView("auto");
		} else {
			onSetCenterView("pianoroll");
		}
	}, [centerView, onSetCenterView]);

	return (
		<div className="flex flex-col h-full min-w-0 min-h-0">
			{/* View toggle toolbar */}
			<div className="flex items-center gap-2 px-3 py-1 bg-card/30 border-b border-border/50">
				<span className="text-[9px] text-text-muted uppercase tracking-wider">View</span>
				<button
					onClick={() => onSetCenterView(centerView === "steps" ? "auto" : "steps")}
					className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
						activeView === "steps"
							? "bg-accent text-white"
							: "bg-panel text-text-muted hover:text-text-primary"
					}`}
				>
					Steps
				</button>
				<button
					onClick={handlePianoRollClick}
					disabled={!isMelodic}
					className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
						activeView === "pianoroll"
							? "bg-accent text-white"
							: !isMelodic
								? "bg-panel text-text-muted/40 cursor-not-allowed"
								: "bg-panel text-text-muted hover:text-text-primary"
					}`}
					title={!isMelodic ? "Switch track to melody mode to use Piano Roll" : undefined}
				>
					Piano Roll
				</button>
				<button
					onClick={() => onSetCenterView(centerView === "session" ? "auto" : "session")}
					className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
						activeView === "session"
							? "bg-green-500 text-white"
							: "bg-panel text-text-muted hover:text-text-primary"
					}`}
				>
					Session
				</button>
				{centerView !== "auto" && centerView !== "session" && (
					<button
						onClick={() => onSetCenterView("auto")}
						className="px-2 py-0.5 text-[9px] text-text-muted hover:text-text-primary"
					>
						Auto
					</button>
				)}
			</div>

			{/* Active view */}
			<div className="flex-1 min-h-0">
				{activeView === "session"
					? clipLauncher
					: activeView === "pianoroll"
						? pianoRoll
						: stepSequencer
				}
			</div>
		</div>
	);
}
