import { useState } from "react";
import type { BeatPattern } from "../../hooks/useBeatLab";
import { PRESETS } from "../../hooks/useBeatLab";

interface Props {
	patterns: BeatPattern[];
	activeIndex: number;
	onSelect: (index: number) => void;
	onAdd: () => void;
	onDuplicate: () => void;
	onDelete: (index: number) => void;
	onRename: (index: number, name: string) => void;
	onLoadPreset: (presetIndex: number) => void;
}

export function PatternBank({
	patterns,
	activeIndex,
	onSelect,
	onAdd,
	onDuplicate,
	onDelete,
	onRename,
	onLoadPreset,
}: Props) {
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [editName, setEditName] = useState("");
	const [showPresets, setShowPresets] = useState(false);

	return (
		<div className="flex items-center gap-2 px-4 py-2 border-t border-border bg-card/30">
			{/* Label */}
			<span className="text-[9px] text-text-muted uppercase tracking-widest font-semibold shrink-0">
				Patterns
			</span>

			{/* Pattern slots */}
			<div className="flex items-center gap-1 flex-1 overflow-x-auto min-w-0">
				{patterns.map((pat, i) => (
					<div key={pat.id} className="relative shrink-0">
						{editingIndex === i ? (
							<input
								autoFocus
								value={editName}
								onChange={(e) => setEditName(e.target.value)}
								onBlur={() => { onRename(i, editName); setEditingIndex(null); }}
								onKeyDown={(e) => {
									if (e.key === "Enter") { onRename(i, editName); setEditingIndex(null); }
									if (e.key === "Escape") setEditingIndex(null);
								}}
								className="w-20 px-1.5 py-0.5 text-[10px] font-semibold bg-panel border border-accent rounded outline-none text-text-primary"
							/>
						) : (
							<button
								onClick={() => onSelect(i)}
								onDoubleClick={() => { setEditingIndex(i); setEditName(pat.name); }}
								className={`px-2.5 py-1 rounded text-[10px] font-semibold transition-colors whitespace-nowrap ${
									i === activeIndex
										? "bg-accent text-white"
										: "bg-card text-text-muted hover:text-text-primary border border-border hover:border-border-strong"
								}`}
								title={`${pat.name} (${pat.steps} steps) — double-click to rename`}
							>
								{pat.name}
							</button>
						)}
						{/* Delete button on hover */}
						{patterns.length > 1 && i === activeIndex && editingIndex === null && (
							<button
								onClick={(e) => { e.stopPropagation(); onDelete(i); }}
								className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500/80 text-white text-[8px] flex items-center justify-center hover:bg-red-500"
								title="Delete pattern"
							>
								×
							</button>
						)}
					</div>
				))}
			</div>

			{/* Actions */}
			<div className="flex items-center gap-1 shrink-0">
				<button
					onClick={() => onAdd()}
					className="px-2 py-1 rounded text-[10px] font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border border border-border transition-colors"
					title="New empty pattern"
				>
					+ New
				</button>
				<button
					onClick={() => onDuplicate()}
					className="px-2 py-1 rounded text-[10px] font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border border border-border transition-colors"
					title="Duplicate current pattern"
				>
					Copy
				</button>

				{/* Presets dropdown */}
				<div className="relative">
					<button
						onClick={() => setShowPresets(!showPresets)}
						className="px-2 py-1 rounded text-[10px] font-medium text-accent hover:text-accent-soft bg-card hover:bg-border border border-border transition-colors"
					>
						Presets
					</button>
					{showPresets && (
						<div className="absolute bottom-full right-0 mb-1 bg-panel-elevated border border-border rounded-lg shadow-xl py-1 min-w-[140px] z-30">
							{PRESETS.map((preset, i) => (
								<button
									key={preset.name}
									onClick={() => { onLoadPreset(i); setShowPresets(false); }}
									className="w-full text-left px-3 py-1.5 text-[11px] text-text-secondary hover:text-text-primary hover:bg-card transition-colors"
								>
									{preset.name}
								</button>
							))}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
