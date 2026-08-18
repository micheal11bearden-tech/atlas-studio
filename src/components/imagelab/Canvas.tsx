import { useRef, useState, useCallback, type MouseEvent } from "react";
import type {
	ImageLabProject,
	CanvasElement,
} from "../../lib/imagelab/types";
import { isTextElement, isShapeElement, isImageElement, isStickerElement, createTextElement, createShapeElement } from "../../lib/imagelab/types";

export interface CanvasProps {
	project: ImageLabProject;
	selectedElementId: string | null;
	zoom: number;
	panOffset: { x: number; y: number };
	toolMode: "select" | "text" | "shape" | "image";
	onSelectElement: (id: string | null) => void;
	onMoveElement: (id: string, x: number, y: number) => void;
	onResizeElement: (id: string, width: number, height: number) => void;
	onUpdateElement: (id: string, changes: Partial<CanvasElement>) => void;
	onAddElement: (element: CanvasElement) => void;
}

const GRID_SIZE = 10;
const HANDLE_SIZE = 8;

type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

function snapToGrid(value: number): number {
	return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

function getElementStyle(el: CanvasElement): React.CSSProperties {
	return {
		position: "absolute",
		left: el.x,
		top: el.y,
		width: el.width,
		height: el.height,
		transform: el.rotation !== 0 ? `rotate(${el.rotation}deg)` : undefined,
		opacity: el.opacity,
		pointerEvents: el.locked ? "none" : "auto",
		cursor: "move",
	};
}

function renderElementContent(el: CanvasElement): React.ReactNode {
	if (isTextElement(el)) {
		return (
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: el.textAlign === "center" ? "center" : "flex-start",
					justifyContent:
						el.textAlign === "left" ? "flex-start" :
							el.textAlign === "right" ? "flex-end" : "center",
					fontFamily: el.fontFamily,
					fontSize: el.fontSize,
					fontWeight: el.fontWeight,
					color: el.color,
					textAlign: el.textAlign,
					letterSpacing: el.letterSpacing,
					lineHeight: el.lineHeight,
					textShadow: el.shadowColor
						? `0 0 ${el.shadowBlur}px ${el.shadowColor}`
						: undefined,
					WebkitTextStroke: el.strokeColor
						? `${el.strokeWidth}px ${el.strokeColor}`
						: undefined,
					overflow: "hidden",
					userSelect: "none",
				}}
			>
				{el.text}
			</div>
		);
	}

	if (isImageElement(el)) {
		return (
			<img
				src={el.src}
				alt=""
				draggable={false}
				style={{
					width: "100%",
					height: "100%",
					objectFit: "cover",
					filter: buildCssFilter(el.filters),
					pointerEvents: "none",
				}}
			/>
		);
	}

	if (isShapeElement(el)) {
		if (el.shape === "circle") {
			return (
				<div
					style={{
						width: "100%",
						height: "100%",
						borderRadius: "50%",
						backgroundColor: el.fillColor,
						border: el.strokeWidth > 0
							? `${el.strokeWidth}px solid ${el.strokeColor}`
							: undefined,
					}}
				/>
			);
		}
		return (
			<div
				style={{
					width: "100%",
					height: "100%",
					backgroundColor: el.fillColor,
					borderRadius: el.cornerRadius,
					border: el.strokeWidth > 0
						? `${el.strokeWidth}px solid ${el.strokeColor}`
						: undefined,
				}}
			/>
		);
	}

	if (isStickerElement(el)) {
		return (
			<img
				src={el.src}
				alt=""
				draggable={false}
				style={{
					width: "100%",
					height: "100%",
					objectFit: "contain",
					pointerEvents: "none",
				}}
			/>
		);
	}

	return null;
}

function buildCssFilter(filters: { brightness: number; contrast: number; saturation: number; blur: number; grayscale: number; sepia: number }): string {
	const parts: string[] = [];
	if (filters.brightness !== 100) parts.push(`brightness(${filters.brightness}%)`);
	if (filters.contrast !== 100) parts.push(`contrast(${filters.contrast}%)`);
	if (filters.saturation !== 100) parts.push(`saturate(${filters.saturation}%)`);
	if (filters.blur > 0) parts.push(`blur(${filters.blur}px)`);
	if (filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale}%)`);
	if (filters.sepia > 0) parts.push(`sepia(${filters.sepia}%)`);
	return parts.length > 0 ? parts.join(" ") : "none";
}

export function Canvas({
	project,
	selectedElementId,
	zoom,
	panOffset,
	toolMode,
	onSelectElement,
	onMoveElement,
	onResizeElement,
	onUpdateElement,
	onAddElement,
}: CanvasProps) {
	const artboardRef = useRef<HTMLDivElement>(null);

	const [dragging, setDragging] = useState<{ id: string; startX: number; startY: number; elX: number; elY: number } | null>(null);
	const [resizing, setResizing] = useState<{ id: string; handle: ResizeHandle; startX: number; startY: number; elX: number; elY: number; elW: number; elH: number } | null>(null);
	const [hoveredId, setHoveredId] = useState<string | null>(null);
	const [editingTextId, setEditingTextId] = useState<string | null>(null);

	const { canvas, elements } = project;
	const sortedElements = [...elements].sort((a, b) => a.zIndex - b.zIndex);

	const handleArtboardClick = useCallback((e: MouseEvent) => {
		if (e.target !== e.currentTarget) return;

		if (toolMode === "text") {
			const rect = artboardRef.current?.getBoundingClientRect();
			if (!rect) return;
			const x = snapToGrid((e.clientX - rect.left) / zoom);
			const y = snapToGrid((e.clientY - rect.top) / zoom);
			onAddElement(createTextElement({ x, y }));
			return;
		}

		if (toolMode === "shape") {
			const rect = artboardRef.current?.getBoundingClientRect();
			if (!rect) return;
			const x = snapToGrid((e.clientX - rect.left) / zoom);
			const y = snapToGrid((e.clientY - rect.top) / zoom);
			onAddElement(createShapeElement({ x, y }));
			return;
		}

		onSelectElement(null);
		setEditingTextId(null);
	}, [toolMode, zoom, onSelectElement, onAddElement]);

	const handleElementMouseDown = useCallback((e: MouseEvent, el: CanvasElement) => {
		if (el.locked) return;
		e.stopPropagation();
		onSelectElement(el.id);
		setDragging({
			id: el.id,
			startX: e.clientX,
			startY: e.clientY,
			elX: el.x,
			elY: el.y,
		});
	}, [onSelectElement]);

	const handleElementDoubleClick = useCallback((e: MouseEvent, el: CanvasElement) => {
		if (isTextElement(el)) {
			e.stopPropagation();
			setEditingTextId(el.id);
		}
	}, []);

	const handleMouseMove = useCallback((e: MouseEvent) => {
		if (dragging) {
			const dx = (e.clientX - dragging.startX) / zoom;
			const dy = (e.clientY - dragging.startY) / zoom;
			const newX = snapToGrid(dragging.elX + dx);
			const newY = snapToGrid(dragging.elY + dy);
			onMoveElement(dragging.id, newX, newY);
			return;
		}

		if (resizing) {
			const dx = (e.clientX - resizing.startX) / zoom;
			const dy = (e.clientY - resizing.startY) / zoom;
			let newW = resizing.elW;
			let newH = resizing.elH;
			let newX = resizing.elX;
			let newY = resizing.elY;

			switch (resizing.handle) {
				case "e":
					newW = snapToGrid(resizing.elW + dx);
					break;
				case "w":
					newW = snapToGrid(resizing.elW - dx);
					newX = snapToGrid(resizing.elX + dx);
					break;
				case "s":
					newH = snapToGrid(resizing.elH + dy);
					break;
				case "n":
					newH = snapToGrid(resizing.elH - dy);
					newY = snapToGrid(resizing.elY + dy);
					break;
				case "se":
					newW = snapToGrid(resizing.elW + dx);
					newH = snapToGrid(resizing.elH + dy);
					break;
				case "sw":
					newW = snapToGrid(resizing.elW - dx);
					newX = snapToGrid(resizing.elX + dx);
					newH = snapToGrid(resizing.elH + dy);
					break;
				case "ne":
					newW = snapToGrid(resizing.elW + dx);
					newH = snapToGrid(resizing.elH - dy);
					newY = snapToGrid(resizing.elY + dy);
					break;
				case "nw":
					newW = snapToGrid(resizing.elW - dx);
					newX = snapToGrid(resizing.elX + dx);
					newH = snapToGrid(resizing.elH - dy);
					newY = snapToGrid(resizing.elY + dy);
					break;
			}

			newW = Math.max(GRID_SIZE, newW);
			newH = Math.max(GRID_SIZE, newH);

			onMoveElement(resizing.id, newX, newY);
			onResizeElement(resizing.id, newW, newH);
		}
	}, [dragging, resizing, zoom, onMoveElement, onResizeElement]);

	const handleMouseUp = useCallback(() => {
		setDragging(null);
		setResizing(null);
	}, []);

	const handleResizeMouseDown = useCallback((e: MouseEvent, el: CanvasElement, handle: ResizeHandle) => {
		e.stopPropagation();
		setResizing({
			id: el.id,
			handle,
			startX: e.clientX,
			startY: e.clientY,
			elX: el.x,
			elY: el.y,
			elW: el.width,
			elH: el.height,
		});
	}, []);

	const handleTextBlur = useCallback((id: string, text: string) => {
		setEditingTextId(null);
		onUpdateElement(id, { text } as Partial<CanvasElement>);
	}, [onUpdateElement]);

	const renderResizeHandles = (el: CanvasElement) => {
		const handles: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
		const positions: Record<ResizeHandle, { top: string; left: string; cursor: string }> = {
			nw: { top: "-4px", left: "-4px", cursor: "nw-resize" },
			n: { top: "-4px", left: "50%", cursor: "n-resize" },
			ne: { top: "-4px", left: "calc(100% - 4px)", cursor: "ne-resize" },
			e: { top: "50%", left: "calc(100% - 4px)", cursor: "e-resize" },
			se: { top: "calc(100% - 4px)", left: "calc(100% - 4px)", cursor: "se-resize" },
			s: { top: "calc(100% - 4px)", left: "50%", cursor: "s-resize" },
			sw: { top: "calc(100% - 4px)", left: "-4px", cursor: "sw-resize" },
			w: { top: "50%", left: "-4px", cursor: "w-resize" },
		};

		return handles.map((handle) => (
			<div
				key={handle}
				onMouseDown={(e) => handleResizeMouseDown(e, el, handle)}
				style={{
					position: "absolute",
					top: positions[handle].top,
					left: positions[handle].left,
					width: HANDLE_SIZE,
					height: HANDLE_SIZE,
					backgroundColor: "#ffffff",
					border: "1px solid #0078d4",
					cursor: positions[handle].cursor,
					transform: "translate(-50%, -50%)",
					zIndex: 9999,
				}}
			/>
		));
	};

	return (
		<div
			className="relative w-full h-full overflow-hidden"
			style={{ backgroundColor: "#2d2d2d" }}
			onMouseMove={handleMouseMove}
			onMouseUp={handleMouseUp}
			onMouseLeave={handleMouseUp}
		>
			<div
				style={{
					transform: `scale(${zoom}) translate(${panOffset.x}px, ${panOffset.y}px)`,
					transformOrigin: "center center",
					position: "absolute",
					top: "50%",
					left: "50%",
					marginTop: -(canvas.height / 2),
					marginLeft: -(canvas.width / 2),
				}}
			>
				<div
					ref={artboardRef}
					onClick={handleArtboardClick}
					style={{
						width: canvas.width,
						height: canvas.height,
						backgroundColor: canvas.backgroundColor,
						backgroundImage: canvas.backgroundImage
							? `url(${canvas.backgroundImage})`
							: undefined,
						backgroundSize: "cover",
						backgroundPosition: "center",
						position: "relative",
						boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
					}}
				>
					{sortedElements.map((el) => {
						const isSelected = el.id === selectedElementId;
						const isHovered = el.id === hoveredId && !isSelected;
						const isEditing = el.id === editingTextId;

						return (
							<div
								key={el.id}
								style={{
									...getElementStyle(el),
									outline: isSelected
										? "2px solid #0078d4"
										: isHovered
											? "1px solid rgba(0, 120, 212, 0.5)"
											: "none",
									zIndex: el.zIndex,
								}}
								onMouseDown={(e) => handleElementMouseDown(e, el)}
								onDoubleClick={(e) => handleElementDoubleClick(e, el)}
								onMouseEnter={() => setHoveredId(el.id)}
								onMouseLeave={() => setHoveredId(null)}
							>
								{isEditing && isTextElement(el) ? (
									<div
										contentEditable
										suppressContentEditableWarning
										onBlur={(e) => handleTextBlur(el.id, e.currentTarget.textContent ?? "")}
										style={{
											width: "100%",
											height: "100%",
											fontFamily: el.fontFamily,
											fontSize: el.fontSize,
											fontWeight: el.fontWeight,
											color: el.color,
											textAlign: el.textAlign,
											outline: "none",
											cursor: "text",
											letterSpacing: el.letterSpacing,
											lineHeight: el.lineHeight,
										}}
									>
										{el.text}
									</div>
								) : (
									renderElementContent(el)
								)}
								{isSelected && renderResizeHandles(el)}
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}
