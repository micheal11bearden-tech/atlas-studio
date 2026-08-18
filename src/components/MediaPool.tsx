import { useState, useCallback } from "react";
import { isElectron } from "../lib/encoding/rustBridge";

export interface MediaItem {
	id: string;
	name: string;
	path: string;
	src: string;
	type: "image" | "video" | "audio";
}

const MEDIA_EXTENSIONS = new Set([
	"mp4", "mov", "avi", "webm", "mkv",
	"jpg", "jpeg", "png", "gif", "webp", "bmp",
	"mp3", "wav", "ogg", "flac", "aac", "m4a",
]);

function classifyFile(name: string): MediaItem["type"] {
	const ext = name.split(".").pop()?.toLowerCase() ?? "";
	if (["mp4", "mov", "avi", "webm", "mkv"].includes(ext)) return "video";
	if (["mp3", "wav", "ogg", "flac", "aac", "m4a"].includes(ext)) return "audio";
	return "image";
}

function isMediaFile(path: string): boolean {
	const ext = path.split(".").pop()?.toLowerCase() ?? "";
	return MEDIA_EXTENSIONS.has(ext);
}

function fileIcon(type: MediaItem["type"]) {
	if (type === "video") return "🎬";
	if (type === "audio") return "🎵";
	return "🖼️";
}

function toAssetUrl(filePath: string): string {
	return "atlas-asset://media?path=" + encodeURIComponent(filePath);
}

interface MediaPoolProps {
	items: MediaItem[];
	selectedId: string | null;
	onImport: (items: MediaItem[]) => void;
	onSelect: (item: MediaItem) => void;
	onAddToTimeline?: (item: MediaItem) => void;
	onRemove?: (itemId: string) => void;
}

export function MediaPool({ items, selectedId, onImport, onSelect, onAddToTimeline, onRemove }: MediaPoolProps) {
	const [dragOver, setDragOver] = useState(false);

	const processFiles = useCallback(
		(paths: string[]) => {
			const mediaPaths = paths.filter(isMediaFile);
			if (mediaPaths.length === 0) return;

			const newItems: MediaItem[] = mediaPaths.map((p) => {
				const name = p.split(/[\\/]/).pop() ?? p;
				return {
					id: crypto.randomUUID(),
					name,
					path: p,
					src: toAssetUrl(p),
					type: classifyFile(name),
				};
			});
			onImport(newItems);
		},
		[onImport],
	);

	const handleDragOver = useCallback((e: React.DragEvent) => {
		e.preventDefault();
		setDragOver(true);
	}, []);

	const handleDragLeave = useCallback(() => {
		setDragOver(false);
	}, []);

	const handleDrop = useCallback((e: React.DragEvent) => {
		e.preventDefault();
		setDragOver(false);
		const paths = Array.from(e.dataTransfer.files)
			.map((f) => (f as File & { path?: string }).path)
			.filter((p): p is string => Boolean(p));
		processFiles(paths);
	}, [processFiles]);

	const handleBrowse = useCallback(async () => {
		if (!isElectron()) return;
		const result = await window.atlas.invoke("show_open_dialog", {
			filters: [
				{
					name: "Media",
					extensions: [
						"mp4", "mov", "avi", "webm", "mkv",
						"jpg", "jpeg", "png", "gif", "webp", "bmp",
						"mp3", "wav", "ogg", "flac", "aac", "m4a",
					],
				},
			],
		});
		if (result && Array.isArray(result)) {
			processFiles(result as string[]);
		}
	}, [processFiles]);

	return (
		<div
			className="w-64 border-r border-border flex flex-col h-full"
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
		>
			<div className="p-3 border-b border-border flex items-center justify-between">
				<p className="text-xs uppercase tracking-widest text-slate-hint font-semibold">
					Media Pool
				</p>
				<button
					onClick={handleBrowse}
					className="text-xs px-2 py-1 rounded bg-accent/20 text-accent-soft hover:bg-accent/30 transition-colors font-medium"
				>
					+ Import
				</button>
			</div>

			<div
				className={`flex-1 overflow-y-auto p-2 transition-colors ${
					dragOver ? "bg-accent/10 ring-2 ring-inset ring-accent/40 rounded-lg" : ""
				}`}
			>
				{items.length === 0 ? (
					<button
						onClick={handleBrowse}
						className={`w-full border-2 border-dashed rounded-lg p-6 flex flex-col items-center cursor-pointer transition-colors ${
							dragOver
								? "border-accent bg-accent/5"
								: "border-border hover:border-accent/50"
						}`}
					>
						<span className="text-2xl mb-2">📁</span>
						<p className="text-xs text-text-muted text-center">
							Drop media here
						</p>
						<p className="text-[10px] text-text-tertiary mt-1">
							or click to browse
						</p>
					</button>
				) : (
					<div className="grid grid-cols-2 gap-1.5">
						{items.map((item) => (
							<button
								key={item.id}
								onClick={() => onSelect(item)}
								className={`group relative aspect-square rounded-lg overflow-hidden border transition-all cursor-pointer ${
									selectedId === item.id
										? "border-accent ring-1 ring-accent"
										: "border-border hover:border-accent/50"
								}`}
							>
								{item.type === "image" ? (
									<img
										src={item.src}
										alt={item.name}
										className="w-full h-full object-cover"
									/>
								) : item.type === "video" ? (
									<video
										src={item.src}
										className="w-full h-full object-cover"
										muted
										preload="metadata"
										onLoadedData={(e) => {
											(e.target as HTMLVideoElement).currentTime = 0.5;
										}}
									/>
								) : (
									<div className="w-full h-full bg-card flex items-center justify-center">
										<span className="text-2xl">{fileIcon(item.type)}</span>
									</div>
								)}
								<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
									<p className="text-[10px] text-white truncate font-medium">
										{item.name}
									</p>
								</div>
								<div className="absolute top-1 left-1">
									<span className="text-xs drop-shadow-lg">
										{fileIcon(item.type)}
									</span>
								</div>
								{onAddToTimeline && (
									<button
										onClick={(e) => {
											e.stopPropagation();
											onAddToTimeline(item);
										}}
										className="absolute top-1 right-1 w-5 h-5 rounded bg-accent/80 hover:bg-accent text-white text-[10px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
										title="Add to timeline"
									>
										+
									</button>
								)}
								{onRemove && (
									<button
										onClick={(e) => {
											e.stopPropagation();
											onRemove(item.id);
										}}
										className="absolute bottom-1 right-1 w-5 h-5 rounded bg-red-600/80 hover:bg-red-500 text-white text-[10px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
										title="Remove from pool"
									>
										×
									</button>
								)}
							</button>
						))}
						<button
							onClick={handleBrowse}
							className="aspect-square rounded-lg border-2 border-dashed border-border hover:border-accent/50 flex items-center justify-center transition-colors cursor-pointer"
						>
							<span className="text-lg text-text-muted">+</span>
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
