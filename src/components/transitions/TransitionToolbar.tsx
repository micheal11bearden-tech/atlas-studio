import { useState, useRef, useEffect } from "react";
import type { TransitionScene } from "../../lib/video/transitions/types";

type DrawTool = "select" | "pen" | "freehand" | "rectangle" | "circle" | "star" | "polygon" | "text";
type RevealMode = TransitionScene["reveal"];

interface TransitionToolbarProps {
	activeTool: DrawTool;
	onToolChange: (tool: DrawTool) => void;
	onClose: () => void;
	sceneName: string;
	onUndo?: () => void;
	onRedo?: () => void;
	canUndo?: boolean;
	canRedo?: boolean;
	reveal?: RevealMode;
	onRevealChange?: (reveal: RevealMode) => void;
	onSave?: () => void;
	onLoad?: () => void;
	onMarketplace?: () => void;
	zoom?: number;
	onZoomIn?: () => void;
	onZoomOut?: () => void;
	onZoomReset?: () => void;
}

const TOOLS: { tool: DrawTool; label: string; shortcut: string; icon: React.ReactNode }[] = [
	{
		tool: "select", label: "Select", shortcut: "V",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
				<path d="M3 1L3 14L7 10L11 15L13 13.5L9 8.5L14 8L3 1Z" />
			</svg>
		),
	},
	{
		tool: "pen", label: "Pen", shortcut: "P",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
				<path d="M2 14L6 10M6 10L14 2M6 10L4 12" />
				<circle cx="14" cy="2" r="1.5" fill="currentColor" />
			</svg>
		),
	},
	{
		tool: "freehand", label: "Freehand", shortcut: "F",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
				<path d="M2 12C4 8 6 4 8 6C10 8 10 10 12 6C13 4 14 3 14 3" />
			</svg>
		),
	},
	{
		tool: "rectangle", label: "Rectangle", shortcut: "R",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
				<rect x="2" y="3" width="12" height="10" rx="1" />
			</svg>
		),
	},
	{
		tool: "circle", label: "Circle", shortcut: "C",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
				<circle cx="8" cy="8" r="6" />
			</svg>
		),
	},
	{
		tool: "star", label: "Star", shortcut: "S",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
				<path d="M8 1L9.8 5.8L15 6.2L11.2 9.5L12.4 14.5L8 11.8L3.6 14.5L4.8 9.5L1 6.2L6.2 5.8Z" />
			</svg>
		),
	},
	{
		tool: "polygon", label: "Polygon", shortcut: "O",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
				<path d="M8 2L14 6L12 13H4L2 6Z" />
			</svg>
		),
	},
	{
		tool: "text", label: "Text", shortcut: "T",
		icon: (
			<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
				<path d="M3 3V5.5H4.5V4.5H7V12H5.5V13.5H10.5V12H9V4.5H11.5V5.5H13V3H3Z" />
			</svg>
		),
	},
];

const REVEAL_OPTIONS: { value: RevealMode; label: string }[] = [
	{ value: "clipB_through_mask", label: "B → Mask" },
	{ value: "clipA_through_mask", label: "A → Mask" },
	{ value: "both", label: "Both" },
];

export function TransitionToolbar({
	activeTool,
	onToolChange,
	onClose,
	sceneName,
	onUndo,
	onRedo,
	canUndo,
	canRedo,
	reveal,
	onRevealChange,
	onSave,
	onLoad,
	onMarketplace,
	zoom,
	onZoomIn,
	onZoomOut,
	onZoomReset,
}: TransitionToolbarProps) {
	const [showRevealMenu, setShowRevealMenu] = useState(false);
	const revealRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!showRevealMenu) return;
		const handleClick = (e: MouseEvent) => {
			if (revealRef.current && !revealRef.current.contains(e.target as Node)) {
				setShowRevealMenu(false);
			}
		};
		window.addEventListener("mousedown", handleClick);
		return () => window.removeEventListener("mousedown", handleClick);
	}, [showRevealMenu]);

	return (
		<div className="flex items-center gap-1 px-3 py-1.5 border-b border-zinc-800 bg-zinc-900">
			<span className="text-sm font-medium text-zinc-300 mr-3 truncate max-w-[140px]">{sceneName}</span>

			{/* Drawing tools */}
			<div className="flex gap-0.5 bg-zinc-800 rounded p-0.5">
				{TOOLS.map(({ tool, label, shortcut, icon }) => (
					<button
						key={tool}
						onClick={() => onToolChange(tool)}
						title={`${label} (${shortcut})`}
						className={`w-8 h-7 rounded flex items-center justify-center ${
							activeTool === tool
								? "bg-blue-600 text-white"
								: "text-zinc-400 hover:text-white hover:bg-zinc-700"
						}`}
					>
						{icon}
					</button>
				))}
			</div>

			{/* Undo/Redo */}
			{onUndo && onRedo && (
				<div className="flex gap-0.5 ml-1">
					<button
						onClick={onUndo}
						disabled={!canUndo}
						title="Undo (Ctrl+Z)"
						className={`w-7 h-7 rounded flex items-center justify-center ${
							canUndo
								? "text-zinc-400 hover:text-white hover:bg-zinc-700"
								: "text-zinc-600 cursor-not-allowed"
						}`}
					>
						<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
							<path d="M3 7H11C12.5 7 14 8.5 14 10.5C14 12.5 12.5 14 11 14H8" />
							<path d="M6 4L3 7L6 10" />
						</svg>
					</button>
					<button
						onClick={onRedo}
						disabled={!canRedo}
						title="Redo (Ctrl+Y)"
						className={`w-7 h-7 rounded flex items-center justify-center ${
							canRedo
								? "text-zinc-400 hover:text-white hover:bg-zinc-700"
								: "text-zinc-600 cursor-not-allowed"
						}`}
					>
						<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
							<path d="M13 7H5C3.5 7 2 8.5 2 10.5C2 12.5 3.5 14 5 14H8" />
							<path d="M10 4L13 7L10 10" />
						</svg>
					</button>
				</div>
			)}

			<div className="w-px h-5 bg-zinc-700 mx-1" />

			{/* Reveal mode */}
			{onRevealChange && reveal && (
				<div className="relative" ref={revealRef}>
					<button
						onClick={() => setShowRevealMenu(!showRevealMenu)}
						className="flex items-center gap-1 px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded"
						title="Reveal mode"
					>
						<svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5">
							<rect x="1" y="3" width="6" height="10" rx="1" />
							<rect x="9" y="3" width="6" height="10" rx="1" />
						</svg>
						<span>{REVEAL_OPTIONS.find((o) => o.value === reveal)?.label ?? "Reveal"}</span>
					</button>
					{showRevealMenu && (
						<div className="absolute left-0 top-full mt-1 z-50 bg-zinc-800 border border-zinc-700 rounded shadow-xl py-1 min-w-[140px]">
							{REVEAL_OPTIONS.map((opt) => (
								<button
									key={opt.value}
									onClick={() => { onRevealChange(opt.value); setShowRevealMenu(false); }}
									className={`w-full text-left px-3 py-1.5 text-xs hover:bg-zinc-700 ${
										reveal === opt.value ? "text-blue-400" : "text-zinc-300"
									}`}
								>
									{opt.label}
								</button>
							))}
						</div>
					)}
				</div>
			)}

			<div className="flex-1" />

			{/* Zoom controls */}
			{onZoomIn && onZoomOut && onZoomReset && (
				<div className="flex items-center gap-0.5 mr-2">
					<button
						onClick={onZoomOut}
						className="w-6 h-6 rounded flex items-center justify-center text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 text-xs"
						title="Zoom out"
					>
						−
					</button>
					<button
						onClick={onZoomReset}
						className="px-1.5 h-6 rounded flex items-center justify-center text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 text-[10px] tabular-nums min-w-[40px]"
						title="Reset zoom"
					>
						{zoom ? `${Math.round(zoom * 100)}%` : "100%"}
					</button>
					<button
						onClick={onZoomIn}
						className="w-6 h-6 rounded flex items-center justify-center text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 text-xs"
						title="Zoom in"
					>
						+
					</button>
				</div>
			)}

			{/* Save / Load */}
			{onSave && (
				<button
					onClick={onSave}
					className="flex items-center gap-1 px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded"
					title="Save to library"
				>
					<svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5">
						<path d="M3 2H10L13 5V13C13 13.5 12.5 14 12 14H4C3.5 14 3 13.5 3 13V2Z" />
						<path d="M5 2V6H10V2" />
						<path d="M5 10H11" />
					</svg>
					Save
				</button>
			)}
			{onLoad && (
				<button
					onClick={onLoad}
					className="flex items-center gap-1 px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded"
					title="Load from library"
				>
					<svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5">
						<path d="M2 4H6L7 2H14V12H2V4Z" />
					</svg>
					Load
				</button>
			)}
			{onMarketplace && (
				<button
					onClick={onMarketplace}
					className="flex items-center gap-1 px-2 py-1 text-xs text-blue-400 hover:text-blue-300 hover:bg-zinc-800 rounded"
					title="Browse marketplace"
				>
					<svg viewBox="0 0 16 16" className="w-3 h-3" fill="currentColor">
						<path d="M1 3h14v2H1V3zm1 3h12v7a1 1 0 01-1 1H3a1 1 0 01-1-1V6zm4 2v3h4V8H6z" />
					</svg>
					Market
				</button>
			)}

			<div className="w-px h-5 bg-zinc-700 mx-1" />

			<button
				onClick={onClose}
				className="text-xs text-zinc-500 hover:text-zinc-300 px-2 py-1 hover:bg-zinc-800 rounded"
			>
				Close
			</button>
		</div>
	);
}
