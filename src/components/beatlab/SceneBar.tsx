import { useState, useCallback } from "react";
import type { Scene } from "../../lib/beatlab/scenes";

interface Props {
	scenes: Scene[];
	activeIndex: number;
	onSelect: (index: number) => void;
	onAdd: () => void;
	onDuplicate: (index: number) => void;
	onDelete: (index: number) => void;
	onRename: (index: number, name: string) => void;
	autoAdvance: boolean;
	onToggleAutoAdvance: () => void;
	chainMode: boolean;
	onToggleChainMode: () => void;
}

export function SceneBar({
	scenes,
	activeIndex,
	onSelect,
	onAdd,
	onDuplicate,
	onDelete,
	onRename,
	autoAdvance,
	onToggleAutoAdvance,
	chainMode,
	onToggleChainMode,
}: Props) {
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [editValue, setEditValue] = useState("");

	const startRename = useCallback((index: number) => {
		setEditingIndex(index);
		setEditValue(scenes[index].name);
	}, [scenes]);

	const commitRename = useCallback(() => {
		if (editingIndex !== null && editValue.trim()) {
			onRename(editingIndex, editValue.trim());
		}
		setEditingIndex(null);
	}, [editingIndex, editValue, onRename]);

	return (
		<div className="flex items-center gap-2 px-3 py-1.5 bg-card/30 border-b border-border/50" data-tooltip-target="scene-bar">
			<span className="text-[9px] text-text-muted uppercase tracking-wider mr-1">Scenes</span>

			<div className="flex gap-1 overflow-x-auto">
				{scenes.map((scene, i) => (
					<button
						key={scene.id}
						onClick={() => onSelect(i)}
						onDoubleClick={() => startRename(i)}
						onContextMenu={(e) => {
							e.preventDefault();
							if (scenes.length > 1) onDelete(i);
						}}
						className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap transition-colors ${
							i === activeIndex
								? "text-white"
								: "bg-panel text-text-muted hover:text-text-primary"
						}`}
						style={i === activeIndex ? { backgroundColor: scene.color } : undefined}
					>
						{editingIndex === i ? (
							<input
								value={editValue}
								onChange={(e) => setEditValue(e.target.value)}
								onBlur={commitRename}
								onKeyDown={(e) => { if (e.key === "Enter") commitRename(); }}
								className="w-16 bg-transparent border-none text-white text-[10px] outline-none"
								autoFocus
							/>
						) : (
							`${String.fromCharCode(65 + i)}: ${scene.name}`
						)}
					</button>
				))}
			</div>

			<button
				onClick={onAdd}
				className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
				title="Add scene"
			>
				+
			</button>
			<button
				onClick={() => onDuplicate(activeIndex)}
				className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
				title="Duplicate current scene"
			>
				&#9851;
			</button>

			<div className="ml-auto flex gap-1">
				<button
					onClick={onToggleAutoAdvance}
					className={`px-1.5 py-0.5 text-[9px] rounded ${
						autoAdvance ? "bg-accent text-white" : "bg-panel text-text-muted hover:text-text-primary"
					}`}
					title="Auto-advance through scenes"
				>
					&#8634;
				</button>
				<button
					onClick={onToggleChainMode}
					className={`px-1.5 py-0.5 text-[9px] rounded ${
						chainMode ? "bg-accent text-white" : "bg-panel text-text-muted hover:text-text-primary"
					}`}
					title="Chain mode — play scenes in order"
				>
					&#9939;
				</button>
			</div>
		</div>
	);
}
