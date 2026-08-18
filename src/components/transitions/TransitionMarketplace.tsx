import { useState, useCallback, useMemo } from "react";
import type { TransitionScene } from "../../lib/video/transitions/types";
import { serializeTransition, deserializeTransition } from "../../lib/video/transitions/library";

interface TransitionMarketplaceProps {
	scene: TransitionScene;
	onApply: (scene: TransitionScene) => void;
	onClose: () => void;
}

interface MarketplaceEntry {
	id: string;
	name: string;
	author: string;
	description: string;
	category: string;
	tags: string[];
	rating: number;
	downloads: number;
	thumbnail: string;
	json: string;
	createdAt: string;
}

const CATEGORIES = ["All", "Reveals", "Geometric", "Cinematic", "Particles", "3D", "Stylized", "Text"];

const MOCK_ENTRIES: MarketplaceEntry[] = [
	{
		id: "mk-1", name: "Spiral Iris", author: "AtlasTeam",
		description: "Elegant spiral iris reveal with soft feathering", category: "Reveals",
		tags: ["iris", "spiral", "elegant"], rating: 4.8, downloads: 12400,
		thumbnail: "", json: "", createdAt: "2026-04-15",
	},
	{
		id: "mk-2", name: "Hex Grid Dissolve", author: "MotionPro",
		description: "Hexagonal grid pattern dissolve with glow edges", category: "Geometric",
		tags: ["hex", "grid", "dissolve"], rating: 4.6, downloads: 8200,
		thumbnail: "", json: "", createdAt: "2026-04-20",
	},
	{
		id: "mk-3", name: "Film Burn", author: "CinemaFX",
		description: "Classic film burn transition with light leak and grain", category: "Cinematic",
		tags: ["film", "burn", "vintage"], rating: 4.9, downloads: 23100,
		thumbnail: "", json: "", createdAt: "2026-03-28",
	},
	{
		id: "mk-4", name: "Spark Shower", author: "ParticleLab",
		description: "Shower of golden sparks revealing the next clip", category: "Particles",
		tags: ["sparks", "particles", "gold"], rating: 4.5, downloads: 6700,
		thumbnail: "", json: "", createdAt: "2026-05-01",
	},
	{
		id: "mk-5", name: "Cube Rotate", author: "3DMotion",
		description: "3D cube rotation transition between clips", category: "3D",
		tags: ["cube", "3d", "rotate"], rating: 4.7, downloads: 9800,
		thumbnail: "", json: "", createdAt: "2026-04-10",
	},
	{
		id: "mk-6", name: "Glitch Slice", author: "DigitalArts",
		description: "Digital glitch effect with horizontal slice displacement", category: "Stylized",
		tags: ["glitch", "digital", "slice"], rating: 4.4, downloads: 5300,
		thumbnail: "", json: "", createdAt: "2026-05-05",
	},
	{
		id: "mk-7", name: "Text Reveal Pro", author: "TypeMotion",
		description: "Animated text mask with letter-by-letter reveal", category: "Text",
		tags: ["text", "type", "reveal"], rating: 4.3, downloads: 4100,
		thumbnail: "", json: "", createdAt: "2026-05-10",
	},
	{
		id: "mk-8", name: "Liquid Morph", author: "FluidFX",
		description: "Organic liquid morphing between shapes", category: "Stylized",
		tags: ["liquid", "morph", "organic"], rating: 4.8, downloads: 15600,
		thumbnail: "", json: "", createdAt: "2026-04-25",
	},
	{
		id: "mk-9", name: "Diamond Wipe", author: "AtlasTeam",
		description: "Clean diamond-shaped wipe with optional edge glow", category: "Geometric",
		tags: ["diamond", "wipe", "clean"], rating: 4.2, downloads: 3800,
		thumbnail: "", json: "", createdAt: "2026-05-12",
	},
	{
		id: "mk-10", name: "Cinematic Bars", author: "CinemaFX",
		description: "Letterbox bars closing in then revealing new clip", category: "Cinematic",
		tags: ["bars", "letterbox", "cinematic"], rating: 4.6, downloads: 7900,
		thumbnail: "", json: "", createdAt: "2026-05-08",
	},
];

function StarRating({ rating }: { rating: number }) {
	return (
		<div className="flex items-center gap-0.5">
			{[1, 2, 3, 4, 5].map((star) => (
				<svg key={star} viewBox="0 0 16 16" className="w-3 h-3" fill={star <= Math.round(rating) ? "#facc15" : "#3f3f46"}>
					<path d="M8 1l2.2 4.4L15 6.3l-3.5 3.4.8 4.8L8 12.2 3.7 14.5l.8-4.8L1 6.3l4.8-.9L8 1z" />
				</svg>
			))}
			<span className="text-[10px] text-zinc-500 ml-0.5">{rating.toFixed(1)}</span>
		</div>
	);
}

function formatDownloads(n: number): string {
	if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
	return String(n);
}

type SortBy = "popular" | "newest" | "rating";

export function TransitionMarketplace({ scene, onApply, onClose }: TransitionMarketplaceProps) {
	const [search, setSearch] = useState("");
	const [category, setCategory] = useState("All");
	const [sortBy, setSortBy] = useState<SortBy>("popular");
	const [showPublish, setShowPublish] = useState(false);
	const [publishName, setPublishName] = useState(scene.name);
	const [publishDesc, setPublishDesc] = useState("");
	const [publishCategory, setPublishCategory] = useState("Reveals");
	const [publishTags, setPublishTags] = useState("");
	const [publishSuccess, setPublishSuccess] = useState(false);
	const [selectedEntry, setSelectedEntry] = useState<MarketplaceEntry | null>(null);

	const filtered = useMemo(() => {
		let entries = MOCK_ENTRIES;
		if (category !== "All") {
			entries = entries.filter((e) => e.category === category);
		}
		if (search) {
			const q = search.toLowerCase();
			entries = entries.filter((e) =>
				e.name.toLowerCase().includes(q) ||
				e.tags.some((t) => t.includes(q)) ||
				e.author.toLowerCase().includes(q)
			);
		}
		switch (sortBy) {
			case "popular": entries = [...entries].sort((a, b) => b.downloads - a.downloads); break;
			case "newest": entries = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); break;
			case "rating": entries = [...entries].sort((a, b) => b.rating - a.rating); break;
		}
		return entries;
	}, [category, search, sortBy]);

	const handlePublish = useCallback(() => {
		const _json = serializeTransition(scene);
		setPublishSuccess(true);
		setTimeout(() => {
			setPublishSuccess(false);
			setShowPublish(false);
		}, 2000);
	}, [scene]);

	const handleImport = useCallback((entry: MarketplaceEntry) => {
		if (entry.json) {
			try {
				const imported = deserializeTransition(entry.json);
				onApply(imported);
			} catch {
				// Mock entries have empty json, just close
			}
		}
		setSelectedEntry(null);
	}, [onApply]);

	return (
		<div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center">
			<div className="bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl w-[720px] max-h-[600px] flex flex-col">
				{/* Header */}
				<div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800">
					<div className="flex items-center gap-3">
						<svg viewBox="0 0 20 20" className="w-5 h-5 text-blue-500" fill="currentColor">
							<path d="M10 2a8 8 0 100 16 8 8 0 000-16zM8 7a1 1 0 112 0v4l2.5 1.5a1 1 0 11-1 1.73L9 12.5V7z" />
						</svg>
						<span className="text-sm font-semibold text-zinc-100">Transition Marketplace</span>
						<span className="text-[10px] bg-blue-600/20 text-blue-400 px-1.5 py-0.5 rounded-full">Preview</span>
					</div>
					<div className="flex items-center gap-2">
						<button
							onClick={() => setShowPublish(true)}
							className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded font-medium"
						>
							Publish
						</button>
						<button onClick={onClose} className="text-zinc-500 hover:text-zinc-300 text-sm px-2">
							Close
						</button>
					</div>
				</div>

				{/* Search + Filter bar */}
				<div className="flex items-center gap-2 px-5 py-2 border-b border-zinc-800">
					<input
						type="text"
						placeholder="Search transitions..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600"
					/>
					<select
						value={sortBy}
						onChange={(e) => setSortBy(e.target.value as SortBy)}
						className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-xs text-zinc-300"
					>
						<option value="popular">Most Popular</option>
						<option value="newest">Newest</option>
						<option value="rating">Top Rated</option>
					</select>
				</div>

				{/* Categories */}
				<div className="flex gap-1 px-5 py-2 border-b border-zinc-800 overflow-x-auto">
					{CATEGORIES.map((cat) => (
						<button
							key={cat}
							onClick={() => setCategory(cat)}
							className={`px-3 py-1 text-xs rounded-full whitespace-nowrap transition-colors ${
								category === cat
									? "bg-blue-600 text-white"
									: "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
							}`}
						>
							{cat}
						</button>
					))}
				</div>

				{/* Grid */}
				<div className="flex-1 overflow-y-auto p-5">
					<div className="grid grid-cols-3 gap-3">
						{filtered.map((entry) => (
							<button
								key={entry.id}
								onClick={() => setSelectedEntry(entry)}
								className="flex flex-col bg-zinc-800/50 hover:bg-zinc-800 rounded-lg overflow-hidden text-left group transition-colors"
							>
								{/* Thumbnail placeholder */}
								<div className="w-full aspect-video bg-zinc-900 flex items-center justify-center">
									<svg viewBox="0 0 24 24" className="w-8 h-8 text-zinc-700 group-hover:text-zinc-600" fill="none" stroke="currentColor" strokeWidth="1">
										<rect x="3" y="3" width="18" height="18" rx="3" />
										<path d="M3 15l6-6 4 4 4-4 4 4" />
									</svg>
								</div>
								<div className="px-3 py-2">
									<p className="text-xs text-zinc-200 font-medium truncate group-hover:text-white">{entry.name}</p>
									<p className="text-[10px] text-zinc-500 mt-0.5">by {entry.author}</p>
									<div className="flex items-center justify-between mt-1.5">
										<StarRating rating={entry.rating} />
										<span className="text-[10px] text-zinc-600">{formatDownloads(entry.downloads)}</span>
									</div>
								</div>
							</button>
						))}
					</div>
					{filtered.length === 0 && (
						<div className="text-center py-12">
							<p className="text-sm text-zinc-500">No transitions found</p>
							<p className="text-xs text-zinc-600 mt-1">Try adjusting your search or filters</p>
						</div>
					)}
				</div>

				{/* Detail overlay */}
				{selectedEntry && (
					<div className="absolute inset-0 bg-zinc-900/95 flex flex-col rounded-xl">
						<div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800">
							<button
								onClick={() => setSelectedEntry(null)}
								className="text-zinc-400 hover:text-zinc-200 text-xs flex items-center gap-1"
							>
								<svg viewBox="0 0 16 16" className="w-3 h-3" fill="currentColor">
									<path d="M10 3L5 8l5 5" />
								</svg>
								Back
							</button>
						</div>
						<div className="flex-1 p-6">
							<div className="flex gap-6">
								<div className="w-64 aspect-video bg-zinc-800 rounded-lg flex items-center justify-center">
									<span className="text-zinc-600 text-sm">Preview</span>
								</div>
								<div className="flex-1">
									<h2 className="text-lg font-semibold text-zinc-100">{selectedEntry.name}</h2>
									<p className="text-xs text-zinc-500 mt-1">by {selectedEntry.author}</p>
									<StarRating rating={selectedEntry.rating} />
									<p className="text-xs text-zinc-400 mt-3">{selectedEntry.description}</p>
									<div className="flex gap-1 mt-3">
										{selectedEntry.tags.map((tag) => (
											<span key={tag} className="px-2 py-0.5 bg-zinc-800 text-zinc-400 text-[10px] rounded-full">
												{tag}
											</span>
										))}
									</div>
									<div className="flex gap-2 mt-4">
										<button
											onClick={() => handleImport(selectedEntry)}
											className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded font-medium"
										>
											Import to Designer
										</button>
										<button className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs rounded">
											Save to Library
										</button>
									</div>
									<div className="flex gap-4 mt-4 text-[10px] text-zinc-600">
										<span>{formatDownloads(selectedEntry.downloads)} downloads</span>
										<span>{selectedEntry.category}</span>
										<span>{selectedEntry.createdAt}</span>
									</div>
								</div>
							</div>
						</div>
					</div>
				)}

				{/* Publish modal */}
				{showPublish && (
					<div className="absolute inset-0 bg-zinc-900/95 flex items-center justify-center rounded-xl">
						<div className="w-[400px] bg-zinc-800 border border-zinc-700 rounded-lg p-5">
							{publishSuccess ? (
								<div className="text-center py-8">
									<svg viewBox="0 0 24 24" className="w-12 h-12 text-green-500 mx-auto" fill="none" stroke="currentColor" strokeWidth="2">
										<circle cx="12" cy="12" r="10" />
										<path d="M8 12l2.5 2.5L16 9" />
									</svg>
									<p className="text-sm text-zinc-200 mt-3">Published successfully!</p>
									<p className="text-xs text-zinc-500 mt-1">Your transition is now available in the marketplace</p>
								</div>
							) : (
								<>
									<h3 className="text-sm font-semibold text-zinc-100 mb-4">Publish Transition</h3>
									<div className="space-y-3">
										<div>
											<label className="text-[10px] text-zinc-500 uppercase tracking-wider block mb-1">Name</label>
											<input
												type="text"
												value={publishName}
												onChange={(e) => setPublishName(e.target.value)}
												className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-1.5 text-xs text-zinc-200"
											/>
										</div>
										<div>
											<label className="text-[10px] text-zinc-500 uppercase tracking-wider block mb-1">Description</label>
											<textarea
												value={publishDesc}
												onChange={(e) => setPublishDesc(e.target.value)}
												className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2 text-xs text-zinc-200 resize-none h-16"
												placeholder="Describe your transition..."
											/>
										</div>
										<div className="flex gap-2">
											<div className="flex-1">
												<label className="text-[10px] text-zinc-500 uppercase tracking-wider block mb-1">Category</label>
												<select
													value={publishCategory}
													onChange={(e) => setPublishCategory(e.target.value)}
													className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-xs text-zinc-300"
												>
													{CATEGORIES.filter((c) => c !== "All").map((cat) => (
														<option key={cat} value={cat}>{cat}</option>
													))}
												</select>
											</div>
											<div className="flex-1">
												<label className="text-[10px] text-zinc-500 uppercase tracking-wider block mb-1">Tags</label>
												<input
													type="text"
													value={publishTags}
													onChange={(e) => setPublishTags(e.target.value)}
													className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-1.5 text-xs text-zinc-200"
													placeholder="comma, separated"
												/>
											</div>
										</div>
									</div>
									<div className="flex gap-2 mt-5">
										<button
											onClick={handlePublish}
											disabled={!publishName.trim()}
											className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-700 text-white text-xs rounded font-medium"
										>
											Publish
										</button>
										<button
											onClick={() => setShowPublish(false)}
											className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-zinc-300 text-xs rounded"
										>
											Cancel
										</button>
									</div>
								</>
							)}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
