import { useRef, useState } from "react";
import type { CanvasElement } from "../../lib/imagelab/types";
import { isTextElement, isImageElement, isShapeElement } from "../../lib/imagelab/types";

export interface LayerPanelProps {
	elements: CanvasElement[];
	selectedElementId: string | null;
	onSelectElement: (id: string | null) => void;
	onReorder: (id: string, newZIndex: number) => void;
	onToggleLock: (id: string) => void;
	onDelete: (id: string) => void;
}

function getElementIcon(el: CanvasElement): string {
	if (isTextElement(el)) return "📝";
	if (isImageElement(el)) return "🖼️";
	if (isShapeElement(el)) return "⬛";
	return "🎨";
}

function getElementLabel(el: CanvasElement): string {
	if (isTextElement(el)) {
		const preview = el.text.slice(0, 20);
		return `Text: ${preview}${el.text.length > 20 ? "…" : ""}`;
	}
	if (isImageElement(el)) return "Image";
	if (isShapeElement(el)) return `Shape: ${el.shape}`;
	return "Sticker";
}

export function LayerPanel({
	elements,
	selectedElementId,
	onSelectElement,
	onReorder,
	onToggleLock,
	onDelete,
}: LayerPanelProps) {
	const sorted = [...elements].sort((a, b) => b.zIndex - a.zIndex);

	const dragIdRef = useRef<string | null>(null);
	const [dragOverId, setDragOverId] = useState<string | null>(null);

	function handleDragStart(id: string) {
		dragIdRef.current = id;
	}

	function handleDragOver(e: React.DragEvent, id: string) {
		e.preventDefault();
		setDragOverId(id);
	}

	function handleDrop(targetId: string) {
		const fromId = dragIdRef.current;
		if (!fromId || fromId === targetId) {
			dragIdRef.current = null;
			setDragOverId(null);
			return;
		}
		const target = sorted.find((el) => el.id === targetId);
		if (target) {
			onReorder(fromId, target.zIndex);
		}
		dragIdRef.current = null;
		setDragOverId(null);
	}

	function handleDragEnd() {
		dragIdRef.current = null;
		setDragOverId(null);
	}

	return (
		<div
			style={{ backgroundColor: "var(--color-panel-elevated, #252526)" }}
			className="flex flex-col h-full overflow-hidden"
		>
			<div
				className="px-3 py-2 text-xs font-semibold uppercase tracking-widest"
				style={{ color: "var(--color-text-muted, #888888)", borderBottom: "1px solid var(--color-border, #3e3e3e)" }}
			>
				Layers
			</div>

			{sorted.length === 0 && (
				<div className="flex-1 flex items-center justify-center text-xs" style={{ color: "var(--color-text-muted, #888888)" }}>
					No elements
				</div>
			)}

			<div className="flex-1 overflow-y-auto">
				{sorted.map((el) => {
					const isSelected = el.id === selectedElementId;
					const isDragTarget = el.id === dragOverId;

					return (
						<div
							key={el.id}
							draggable
							onDragStart={() => handleDragStart(el.id)}
							onDragOver={(e) => handleDragOver(e, el.id)}
							onDrop={() => handleDrop(el.id)}
							onDragEnd={handleDragEnd}
							onClick={() => onSelectElement(el.id)}
							style={{
								backgroundColor: isSelected
									? "var(--color-accent, #0078d4)"
									: isDragTarget
									? "rgba(0,120,212,0.15)"
									: "transparent",
								borderBottom: "1px solid var(--color-border, #3e3e3e)",
								cursor: "pointer",
								opacity: el.locked ? 0.5 : 1,
							}}
							className="flex items-center gap-2 px-3 py-2 select-none"
						>
							<span className="text-sm leading-none">{getElementIcon(el)}</span>

							<span
								className="flex-1 text-xs truncate"
								style={{ color: isSelected ? "#ffffff" : "var(--color-text-primary, #ffffff)" }}
							>
								{getElementLabel(el)}
							</span>

							<button
								onClick={(e) => {
									e.stopPropagation();
									onToggleLock(el.id);
								}}
								className="text-xs leading-none px-1 rounded hover:opacity-75"
								style={{ color: isSelected ? "#ffffff" : "var(--color-text-muted, #888888)", background: "none", border: "none", cursor: "pointer" }}
								title={el.locked ? "Unlock" : "Lock"}
							>
								{el.locked ? "🔒" : "🔓"}
							</button>

							<button
								onClick={(e) => {
									e.stopPropagation();
									onDelete(el.id);
								}}
								className="text-xs leading-none px-1 rounded hover:opacity-75"
								style={{ color: isSelected ? "#ffffff" : "var(--color-text-muted, #888888)", background: "none", border: "none", cursor: "pointer" }}
								title="Delete"
							>
								✕
							</button>
						</div>
					);
				})}
			</div>
		</div>
	);
}
