import { useState, useRef, useEffect } from "react";

export interface ToolBarProps {
	toolMode: "select" | "text" | "shape" | "image";
	onToolModeChange: (mode: "select" | "text" | "shape" | "image") => void;
	onAddShape: (shape: "rectangle" | "circle" | "line" | "arrow" | "star") => void;
	onAddImage: () => void;
	onAiGenerate?: () => void;
	onAiSuggestLayout?: () => void;
	onAiGenerateText?: () => void;
}

type ShapeOption = { id: "rectangle" | "circle" | "line" | "arrow" | "star"; label: string; icon: string };

const SHAPE_OPTIONS: ShapeOption[] = [
	{ id: "rectangle", label: "Rectangle", icon: "▭" },
	{ id: "circle", label: "Circle", icon: "○" },
	{ id: "line", label: "Line", icon: "━" },
	{ id: "arrow", label: "Arrow", icon: "→" },
	{ id: "star", label: "Star", icon: "★" },
];

function ToolButton({
	label,
	icon,
	active,
	onClick,
	title,
}: {
	label: string;
	icon: string;
	active?: boolean;
	onClick: () => void;
	title?: string;
}) {
	return (
		<button
			onClick={onClick}
			title={title ?? label}
			className={[
				"flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded transition-colors text-xs font-medium select-none min-w-[52px]",
				active
					? "bg-[#0078d4] text-white"
					: "text-[#cccccc] hover:bg-white/10 hover:text-white",
			].join(" ")}
		>
			<span className="text-base leading-none">{icon}</span>
			<span className="leading-none">{label}</span>
		</button>
	);
}

function Separator() {
	return <div className="w-px h-8 bg-white/10 mx-1 self-center flex-shrink-0" />;
}

export function ToolBar({
	toolMode,
	onToolModeChange,
	onAddShape,
	onAddImage,
	onAiGenerate,
	onAiSuggestLayout,
	onAiGenerateText,
}: ToolBarProps) {
	const [shapeDropdownOpen, setShapeDropdownOpen] = useState(false);
	const dropdownRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!shapeDropdownOpen) return;
		function handleOutsideClick(e: MouseEvent) {
			if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
				setShapeDropdownOpen(false);
			}
		}
		document.addEventListener("mousedown", handleOutsideClick);
		return () => document.removeEventListener("mousedown", handleOutsideClick);
	}, [shapeDropdownOpen]);

	function handleShapeSelect(shape: ShapeOption["id"]) {
		onAddShape(shape);
		onToolModeChange("shape");
		setShapeDropdownOpen(false);
	}

	return (
		<div className="flex items-center gap-0.5 px-3 py-1.5 bg-[#1a1a1a] border-b border-[#2a2a2a] overflow-x-auto flex-shrink-0">
			<ToolButton
				label="Select"
				icon="↖"
				active={toolMode === "select"}
				onClick={() => onToolModeChange("select")}
				title="Select tool (V)"
			/>

			<Separator />

			<ToolButton
				label="Text"
				icon="T"
				active={toolMode === "text"}
				onClick={() => onToolModeChange("text")}
				title="Add text (T)"
			/>

			<div className="relative" ref={dropdownRef}>
				<button
					onClick={() => {
						onToolModeChange("shape");
						setShapeDropdownOpen((prev) => !prev);
					}}
					title="Add shape"
					className={[
						"flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded transition-colors text-xs font-medium select-none min-w-[52px]",
						toolMode === "shape"
							? "bg-[#0078d4] text-white"
							: "text-[#cccccc] hover:bg-white/10 hover:text-white",
					].join(" ")}
				>
					<span className="text-base leading-none">▭</span>
					<span className="leading-none flex items-center gap-0.5">
						Shape <span className="opacity-60 text-[9px]">▾</span>
					</span>
				</button>

				{shapeDropdownOpen && (
					<div className="absolute top-full left-0 mt-1 z-50 bg-[#252525] border border-[#333333] rounded-lg shadow-xl py-1 min-w-[140px]">
						{SHAPE_OPTIONS.map((opt) => (
							<button
								key={opt.id}
								onClick={() => handleShapeSelect(opt.id)}
								className="flex items-center gap-2.5 w-full px-3 py-2 text-xs text-[#cccccc] hover:bg-white/10 hover:text-white transition-colors"
							>
								<span className="text-sm w-4 text-center leading-none">{opt.icon}</span>
								{opt.label}
							</button>
						))}
					</div>
				)}
			</div>

			<ToolButton
				label="Image"
				icon="🖼"
				active={toolMode === "image"}
				onClick={() => {
					onToolModeChange("image");
					onAddImage();
				}}
				title="Add image (I)"
			/>

			<ToolButton
				label="Sticker"
				icon="✨"
				active={false}
				onClick={() => {}}
				title="Add sticker (coming soon)"
			/>

			<Separator />

			{onAiGenerate && (
				<ToolButton
					label="AI Image"
					icon="🎨"
					active={false}
					onClick={onAiGenerate}
					title="AI: Generate image"
				/>
			)}

			{onAiSuggestLayout && (
				<ToolButton
					label="AI Layout"
					icon="⚡"
					active={false}
					onClick={onAiSuggestLayout}
					title="AI: Suggest layout"
				/>
			)}

			{onAiGenerateText && (
				<ToolButton
					label="AI Text"
					icon="✍"
					active={false}
					onClick={onAiGenerateText}
					title="AI: Generate text"
				/>
			)}
		</div>
	);
}
