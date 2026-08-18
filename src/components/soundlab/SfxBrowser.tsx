import { useState, useCallback, useRef, useEffect } from "react";
import {
	listSamples, searchSamples, getSample,
	type Sample, type SampleCategory,
} from "../../lib/samples/bridge";

export type SfxCategoryTab = "all" | SampleCategory;

const SFX_CATEGORIES: { id: SfxCategoryTab; label: string; icon: string }[] = [
	{ id: "all", label: "All", icon: "📂" },
	{ id: "fx", label: "FX", icon: "💥" },
	{ id: "vocal", label: "Vocal", icon: "🗣️" },
	{ id: "loop", label: "Loops", icon: "🔄" },
	{ id: "one-shot", label: "One-Shot", icon: "🎯" },
	{ id: "bass", label: "Bass", icon: "🔊" },
	{ id: "synth", label: "Synth", icon: "🎹" },
	{ id: "pad", label: "Pad", icon: "🌊" },
	{ id: "kick", label: "Kick", icon: "🥁" },
	{ id: "snare", label: "Snare", icon: "🪘" },
];

export function SfxBrowser() {
	const {
		samples, loading, category, setCategory,
		searchQuery, setSearchQuery, previewSample, stopPreview,
		previewingId,
	} = useSfxBrowser();

	return (
		<div className="h-full flex flex-col">
			{/* Search bar */}
			<div className="px-4 pt-4 pb-2">
				<input
					type="text"
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					placeholder="Search sound effects..."
					className="w-full bg-card rounded-lg px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted/50 border border-border focus:border-accent focus:outline-none"
				/>
			</div>

			{/* Category tabs */}
			<div className="px-4 pb-2 flex gap-1 flex-wrap">
				{SFX_CATEGORIES.map((cat) => (
					<button
						key={cat.id}
						onClick={() => setCategory(cat.id)}
						className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
							category === cat.id
								? "border-accent bg-accent/20 text-accent-soft"
								: "border-border text-text-secondary hover:border-accent/50"
						}`}
					>
						<span className="mr-1">{cat.icon}</span>
						{cat.label}
					</button>
				))}
			</div>

			{/* Results list */}
			<div className="flex-1 overflow-y-auto px-4 pb-4">
				{loading ? (
					<div className="flex items-center justify-center h-32 text-text-muted text-sm">
						Loading...
					</div>
				) : samples.length === 0 ? (
					<div className="border border-dashed border-border rounded-xl p-8 flex flex-col items-center mt-2">
						<span className="text-2xl mb-2">🔇</span>
						<p className="text-xs text-text-muted text-center">
							{searchQuery ? "No matches found" : "No sound effects in library"}
						</p>
						<p className="text-[10px] text-text-tertiary text-center mt-1">
							Import samples via Beat Lab's Sample Browser to populate the library
						</p>
					</div>
				) : (
					<div className="space-y-1">
						{samples.map((sample) => (
							<div
								key={sample.id}
								className={`group flex items-center gap-3 rounded-lg border p-2.5 transition-colors cursor-pointer ${
									previewingId === sample.id
										? "border-accent bg-accent/10"
										: "border-border bg-card hover:border-border-strong"
								}`}
								onClick={() =>
									previewingId === sample.id
										? stopPreview()
										: previewSample(sample)
								}
								draggable
								onDragStart={(e) => {
									e.dataTransfer.setData("application/x-atlas-sample", JSON.stringify({
										id: sample.id,
										name: sample.name,
										category: sample.category,
									}));
									e.dataTransfer.effectAllowed = "copy";
								}}
							>
								<span className="text-sm shrink-0">
									{previewingId === sample.id ? "⏸" : "▶️"}
								</span>
								<div className="min-w-0 flex-1">
									<p className="text-xs font-medium text-text-primary truncate">
										{sample.name}
									</p>
									<p className="text-[10px] text-text-muted truncate">
										{sample.category} · {sample.durationMs ? `${(sample.durationMs / 1000).toFixed(1)}s` : "—"}
									</p>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}

// ── Local hook for SFX browsing ─────────────────────────────

function useSfxBrowser() {
	const [samples, setSamples] = useState<Sample[]>([]);
	const [loading, setLoading] = useState(false);
	const [category, setCategoryState] = useState<SfxCategoryTab>("all");
	const [searchQuery, setSearchQueryState] = useState("");
	const [previewingId, setPreviewingId] = useState<string | null>(null);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	const fetchSamples = useCallback(async (cat: SfxCategoryTab, query: string) => {
		setLoading(true);
		try {
			let results: Sample[];
			if (query.trim()) {
				results = await searchSamples(query.trim());
			} else if (cat === "all") {
				results = await listSamples();
			} else {
				results = await listSamples({ category: cat });
			}
			setSamples(results);
		} catch {
			setSamples([]);
		} finally {
			setLoading(false);
		}
	}, []);

	const setCategory = useCallback((cat: SfxCategoryTab) => {
		setCategoryState(cat);
		setSearchQueryState("");
		fetchSamples(cat, "");
	}, [fetchSamples]);

	const setSearchQuery = useCallback((query: string) => {
		setSearchQueryState(query);
		fetchSamples(category, query);
	}, [category, fetchSamples]);

	const previewSample = useCallback(async (sample: Sample) => {
		if (!audioRef.current) {
			audioRef.current = new Audio();
			audioRef.current.addEventListener("ended", () => setPreviewingId(null));
		}
		const audio = audioRef.current;

		if (previewingId === sample.id) {
			audio.pause();
			setPreviewingId(null);
			return;
		}

		audio.src = `atlas-asset://local?path=${encodeURIComponent(sample.filePath)}`;
		audio.play().catch(() => {});
		setPreviewingId(sample.id);
	}, [previewingId]);

	const stopPreview = useCallback(() => {
		if (audioRef.current) {
			audioRef.current.pause();
			audioRef.current.currentTime = 0;
		}
		setPreviewingId(null);
	}, []);

	useEffect(() => {
		fetchSamples("all", "");
	}, [fetchSamples]);

	return {
		samples, loading, category, setCategory,
		searchQuery, setSearchQuery, previewSample, stopPreview,
		previewingId,
	};
}
