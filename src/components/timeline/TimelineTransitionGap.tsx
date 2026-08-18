import type { ClipTransition } from "../../lib/encoding/types";
import { TRANSITION_BY_TYPE } from "../../lib/editor/transitions";

interface TimelineTransitionGapProps {
	leftPx: number;
	heightPx: number;
	transition: ClipTransition | undefined;
	isSelected: boolean;
	onSelect: () => void;
}

const GAP_WIDTH = 20;

export function TimelineTransitionGap({
	leftPx,
	heightPx,
	transition,
	isSelected,
	onSelect,
}: TimelineTransitionGapProps) {
	const hasTransition = transition && transition.type !== "none";

	return (
		<button
			onClick={onSelect}
			className={`absolute flex items-center justify-center rounded transition-all cursor-pointer ${
				isSelected
					? "bg-accent/25 border border-accent"
					: hasTransition
						? "bg-accent/10 border border-accent/40 hover:bg-accent/20"
						: "bg-card/30 border border-dashed border-border hover:border-accent/40 hover:bg-card/50"
			}`}
			style={{
				left: leftPx - GAP_WIDTH / 2,
				width: GAP_WIDTH,
				top: 4,
				height: heightPx - 8,
			}}
			title={
				hasTransition
					? TRANSITION_BY_TYPE.get(transition!.type)?.label ?? "Transition"
					: "Add transition"
			}
		>
			{hasTransition ? (
				<span className="text-[10px] text-accent">◆</span>
			) : (
				<span className="text-[10px] text-text-muted">+</span>
			)}
		</button>
	);
}
