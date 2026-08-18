import { useCallback } from "react";
import type { TimelineClipInstance } from "../../lib/encoding/types";
import type { ClipLayoutRect } from "./timelineLayout";
import { ClipProgressBadge } from "../ClipProgressBadge";

interface TimelineClipBlockProps {
	clip: TimelineClipInstance;
	layout: ClipLayoutRect;
	trackHeight: number;
	isSelected: boolean;
	razorMode: boolean;
	zoom: number;
	index: number;
	trimPreview: { inPoint: number; outPoint: number } | null;
	onSelect: () => void;
	onSplitClip: (clipId: string, splitAtSec: number) => void;
	onDuplicateClip: (clipId: string) => void;
	onRemoveClip: (clipId: string) => void;
	onTrimDragStart: (clipId: string, edge: "left" | "right", startX: number) => void;
	onMoveDragStart: (clipId: string, fromIndex: number, startX: number) => void;
}

const HANDLE_WIDTH = 6;

export function TimelineClipBlock({
	clip,
	layout,
	trackHeight,
	isSelected,
	razorMode,
	zoom,
	index,
	trimPreview,
	onSelect,
	onSplitClip,
	onDuplicateClip,
	onRemoveClip,
	onTrimDragStart,
	onMoveDragStart,
}: TimelineClipBlockProps) {
	const displayLeft = trimPreview
		? layout.leftPx + (trimPreview.inPoint - clip.trim.inPoint) * zoom / clip.effects.speed
		: layout.leftPx;
	const displayWidth = trimPreview
		? ((trimPreview.outPoint - trimPreview.inPoint) / clip.effects.speed) * zoom
		: layout.widthPx;

	const handleClick = useCallback((e: React.MouseEvent) => {
		if (razorMode) {
			const rect = e.currentTarget.getBoundingClientRect();
			const ratio = (e.clientX - rect.left) / rect.width;
			const splitSec = clip.trim.inPoint + ratio * (clip.trim.outPoint - clip.trim.inPoint);
			onSplitClip(clip.id, splitSec);
			return;
		}
		onSelect();
	}, [razorMode, clip, onSplitClip, onSelect]);

	const handleContextMenu = useCallback((e: React.MouseEvent) => {
		e.preventDefault();
		onSelect();

		const menu = document.createElement("div");
		menu.className = "fixed z-50 bg-panel border border-border rounded-lg shadow-lg py-1 min-w-[140px]";
		menu.style.left = `${e.clientX}px`;
		menu.style.top = `${e.clientY}px`;

		const items = [
			{ label: "Split at center", action: () => {
				const midSec = (clip.trim.inPoint + clip.trim.outPoint) / 2;
				onSplitClip(clip.id, midSec);
			}},
			{ label: "Duplicate", action: () => onDuplicateClip(clip.id) },
			{ label: "Delete", action: () => onRemoveClip(clip.id) },
		];

		for (const item of items) {
			const btn = document.createElement("button");
			btn.textContent = item.label;
			btn.className = "block w-full text-left px-3 py-1.5 text-xs text-text-primary hover:bg-card transition-colors";
			btn.onclick = () => { item.action(); menu.remove(); cleanup(); };
			menu.appendChild(btn);
		}

		document.body.appendChild(menu);
		const cleanup = () => { document.removeEventListener("click", dismissHandler); };
		const dismissHandler = () => { menu.remove(); cleanup(); };
		setTimeout(() => document.addEventListener("click", dismissHandler, { once: true }), 0);
	}, [clip, onSelect, onSplitClip, onDuplicateClip, onRemoveClip]);

	const isImage = layout.mediaType === "image";
	const isVideo = layout.mediaType === "video";

	console.log("[ClipBlock]", layout.mediaName, "type:", layout.mediaType, "src:", layout.mediaSrc);

	return (
		<div
			className={`absolute group rounded border overflow-hidden transition-colors bg-card ${
				razorMode ? "cursor-crosshair" : "cursor-grab"
			} ${
				isSelected
					? "border-accent ring-1 ring-accent/40"
					: "border-border/80 hover:border-border"
			}`}
			style={{
				left: displayLeft,
				width: Math.max(displayWidth, 4),
				top: 4,
				height: trackHeight - 8,
			}}
			onClick={handleClick}
			onContextMenu={handleContextMenu}
			onMouseDown={(e) => {
				if (razorMode) return;
				const rect = e.currentTarget.getBoundingClientRect();
				const xInBlock = e.clientX - rect.left;
				if (xInBlock <= HANDLE_WIDTH || xInBlock >= rect.width - HANDLE_WIDTH) return;
				onMoveDragStart(clip.id, index, e.clientX);
			}}
		>
			{/* Thumbnail background */}
			{isImage && (
				<img
					src={layout.mediaSrc}
					alt=""
					className="absolute inset-0 w-full h-full object-cover"
					draggable={false}
					onError={(e) => console.error("[ClipBlock] img failed to load:", layout.mediaSrc, e)}
					onLoad={() => console.log("[ClipBlock] img loaded OK:", layout.mediaName)}
				/>
			)}
			{isVideo && (
				<video
					src={layout.mediaSrc}
					className="absolute inset-0 w-full h-full object-cover"
					muted
					preload="metadata"
					draggable={false}
					onLoadedData={(e) => {
						(e.target as HTMLVideoElement).currentTime = 0.5;
					}}
				/>
			)}

			{/* Overlay for text readability */}
			<div className={`absolute inset-0 ${
				isSelected
					? "bg-accent/20"
					: ""
			}`} />

			{/* Left trim handle */}
			<div
				className="absolute left-0 top-0 bottom-0 w-2 bg-transparent hover:bg-accent/30 cursor-ew-resize z-10 transition-colors"
				onMouseDown={(e) => {
					e.stopPropagation();
					onTrimDragStart(clip.id, "left", e.clientX);
				}}
			>
				<div className="absolute left-0 top-0 bottom-0 w-0.5 bg-accent/50 opacity-0 group-hover:opacity-100 transition-opacity" />
			</div>

			{/* Right trim handle */}
			<div
				className="absolute right-0 top-0 bottom-0 w-2 bg-transparent hover:bg-accent/30 cursor-ew-resize z-10 transition-colors"
				onMouseDown={(e) => {
					e.stopPropagation();
					onTrimDragStart(clip.id, "right", e.clientX);
				}}
			>
				<div className="absolute right-0 top-0 bottom-0 w-0.5 bg-accent/50 opacity-0 group-hover:opacity-100 transition-opacity" />
			</div>

			{/* Content overlay */}
			<div className="relative z-[5] flex flex-col justify-between h-full pointer-events-none">
				<div className="flex items-center justify-between px-2 pt-1">
					<span className="text-[10px]">{isVideo ? "🎬" : "🖼️"}</span>
					<ClipProgressBadge clipId={clip.id} />
				</div>
				<div className="px-2 pb-1 bg-gradient-to-t from-black/40 to-transparent">
					<p className="text-[9px] text-text-primary truncate font-medium">{layout.mediaName}</p>
				</div>
			</div>
		</div>
	);
}
