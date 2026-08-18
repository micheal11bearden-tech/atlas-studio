import { FILTER_PRESETS, type FilterCategory } from "../../lib/video/effects/filters";
import type { EffectInstance } from "../../lib/video/effects/types";
import { useState } from "react";

interface FilterBrowserProps {
	onApply: (effects: EffectInstance[]) => void;
}

const CATEGORIES: { id: FilterCategory | "all"; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "cinematic", label: "Cinematic" },
	{ id: "vintage", label: "Vintage" },
	{ id: "bw", label: "B&W" },
	{ id: "warm", label: "Warm" },
	{ id: "cool", label: "Cool" },
	{ id: "social", label: "Social" },
	{ id: "dramatic", label: "Dramatic" },
	{ id: "film", label: "Film" },
];

export function FilterBrowser({ onApply }: FilterBrowserProps) {
	const [category, setCategory] = useState<FilterCategory | "all">("all");

	const filtered = category === "all"
		? FILTER_PRESETS
		: FILTER_PRESETS.filter((p) => p.category === category);

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-2">Filters</p>
			<div className="flex gap-1 flex-wrap mb-3">
				{CATEGORIES.map((cat) => (
					<button
						key={cat.id}
						type="button"
						onClick={() => setCategory(cat.id)}
						className={`px-2 py-0.5 text-[10px] rounded-full transition-colors ${
							category === cat.id
								? "bg-accent text-white"
								: "bg-panel text-text-muted hover:text-text-primary"
						}`}
					>
						{cat.label}
					</button>
				))}
			</div>
			<div className="grid grid-cols-2 gap-1.5">
				{filtered.map((preset) => (
					<button
						key={preset.id}
						type="button"
						onClick={() => onApply(preset.effects.map((e) => ({ ...e, params: { ...e.params } })))}
						className="text-left px-2 py-1.5 rounded border border-border/50 hover:border-accent/50 hover:bg-accent/5 transition-colors"
					>
						<p className="text-[10px] font-medium text-text-primary">{preset.name}</p>
						<p className="text-[9px] text-text-muted capitalize">{preset.category}</p>
					</button>
				))}
			</div>
		</div>
	);
}
