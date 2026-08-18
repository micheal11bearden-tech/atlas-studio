import { useRef, useEffect, useCallback, useState } from "react";
import type { TransitionScene, MaskShapeNode } from "../../lib/video/transitions/types";
import { createMaskShapeNode, createTextMaskNode } from "../../lib/video/transitions/types";
import { addNode, nextNodeName, findNode, updateNode, flattenNodes } from "../../lib/video/transitions/sceneGraph";
import { renderTransitionFrame } from "../../lib/video/transitions/renderer";
import { smoothPath, type Point } from "../../lib/video/transitions/pathSmoothing";
import { circlePath, rectanglePath, starPath, polygonPath } from "../../lib/video/transitions/pathGenerators";

type DrawTool = "select" | "pen" | "freehand" | "rectangle" | "circle" | "star" | "polygon" | "text";
type DragMode = "none" | "moving" | "drawing-shape" | "drawing-freehand" | "panning" | "resizing" | "rotating" | "pen-drawing";
type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "rotate";

interface TransitionCanvasProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	activeTool: DrawTool;
	selectedNodeId?: string | null;
	onSelectNode: (id: string | null) => void;
	timeMs: number;
	clipA: CanvasImageSource | null;
	clipB: CanvasImageSource | null;
}

interface Camera {
	panX: number;
	panY: number;
	zoom: number;
}

function canvasCoords(
	e: React.MouseEvent<HTMLCanvasElement> | MouseEvent,
	canvas: HTMLCanvasElement,
	camera: Camera,
): Point {
	const rect = canvas.getBoundingClientRect();
	const rawX = ((e.clientX - rect.left) / rect.width) * canvas.width;
	const rawY = ((e.clientY - rect.top) / rect.height) * canvas.height;
	return {
		x: (rawX - camera.panX) / camera.zoom,
		y: (rawY - camera.panY) / camera.zoom,
	};
}

function screenCoords(
	e: React.MouseEvent<HTMLCanvasElement> | MouseEvent,
	canvas: HTMLCanvasElement,
): Point {
	const rect = canvas.getBoundingClientRect();
	return {
		x: ((e.clientX - rect.left) / rect.width) * canvas.width,
		y: ((e.clientY - rect.top) / rect.height) * canvas.height,
	};
}

function hitTestNodes(
	ctx: CanvasRenderingContext2D,
	scene: TransitionScene,
	point: Point,
): string | null {
	const nodes = flattenNodes(scene);
	for (let i = nodes.length - 1; i >= 0; i--) {
		const node = nodes[i];
		if (!node.visible || node.locked) continue;
		if (node.type === "mask_shape") {
			try {
				const path = new Path2D(node.path);
				const tx = node.transform3d;
				ctx.save();
				ctx.translate(tx.x, tx.y);
				ctx.scale(tx.scale, tx.scale);
				ctx.rotate((tx.rotateZ * Math.PI) / 180);
				if (ctx.isPointInPath(path, point.x - tx.x, point.y - tx.y)) {
					ctx.restore();
					return node.id;
				}
				ctx.restore();
			} catch {
				continue;
			}
		}
	}
	return null;
}

function getPathBounds(pathStr: string): { x: number; y: number; w: number; h: number } | null {
	const segments = pathStr.match(/[MLHVCSQTAZ][^MLHVCSQTAZ]*/gi);
	if (!segments) return null;

	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	let cx = 0, cy = 0;

	for (const seg of segments) {
		const cmd = seg[0];
		const nums = seg.slice(1).trim().split(/[\s,]+/).map(Number).filter((n) => !isNaN(n));

		switch (cmd.toUpperCase()) {
			case "M":
			case "L":
				for (let i = 0; i < nums.length; i += 2) {
					cx = nums[i]; cy = nums[i + 1];
					minX = Math.min(minX, cx); minY = Math.min(minY, cy);
					maxX = Math.max(maxX, cx); maxY = Math.max(maxY, cy);
				}
				break;
			case "H":
				cx = nums[0];
				minX = Math.min(minX, cx); maxX = Math.max(maxX, cx);
				break;
			case "V":
				cy = nums[0];
				minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
				break;
			case "C":
				for (let i = 0; i < nums.length; i += 6) {
					for (let j = 0; j < 6; j += 2) {
						minX = Math.min(minX, nums[i + j]);
						minY = Math.min(minY, nums[i + j + 1]);
						maxX = Math.max(maxX, nums[i + j]);
						maxY = Math.max(maxY, nums[i + j + 1]);
					}
					cx = nums[i + 4]; cy = nums[i + 5];
				}
				break;
			case "S":
				for (let i = 0; i < nums.length; i += 4) {
					minX = Math.min(minX, nums[i], nums[i + 2]);
					minY = Math.min(minY, nums[i + 1], nums[i + 3]);
					maxX = Math.max(maxX, nums[i], nums[i + 2]);
					maxY = Math.max(maxY, nums[i + 1], nums[i + 3]);
					cx = nums[i + 2]; cy = nums[i + 3];
				}
				break;
			case "Q":
				for (let i = 0; i < nums.length; i += 4) {
					minX = Math.min(minX, nums[i], nums[i + 2]);
					minY = Math.min(minY, nums[i + 1], nums[i + 3]);
					maxX = Math.max(maxX, nums[i], nums[i + 2]);
					maxY = Math.max(maxY, nums[i + 1], nums[i + 3]);
					cx = nums[i + 2]; cy = nums[i + 3];
				}
				break;
			case "T":
				for (let i = 0; i < nums.length; i += 2) {
					cx = nums[i]; cy = nums[i + 1];
					minX = Math.min(minX, cx); minY = Math.min(minY, cy);
					maxX = Math.max(maxX, cx); maxY = Math.max(maxY, cy);
				}
				break;
			case "A":
				for (let i = 0; i < nums.length; i += 7) {
					const endX = nums[i + 5], endY = nums[i + 6];
					const r = Math.max(nums[i], nums[i + 1]);
					minX = Math.min(minX, endX - r, cx - r);
					minY = Math.min(minY, endY - r, cy - r);
					maxX = Math.max(maxX, endX + r, cx + r);
					maxY = Math.max(maxY, endY + r, cy + r);
					cx = endX; cy = endY;
				}
				break;
			case "Z":
				break;
		}
	}

	if (!isFinite(minX)) return null;
	return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

interface HandleDef {
	id: HandleId;
	getPos: (b: { x: number; y: number; w: number; h: number }) => [number, number];
	cursor: string;
}

const HANDLES: HandleDef[] = [
	{ id: "nw", getPos: (b) => [b.x, b.y], cursor: "nwse-resize" },
	{ id: "n", getPos: (b) => [b.x + b.w / 2, b.y], cursor: "ns-resize" },
	{ id: "ne", getPos: (b) => [b.x + b.w, b.y], cursor: "nesw-resize" },
	{ id: "e", getPos: (b) => [b.x + b.w, b.y + b.h / 2], cursor: "ew-resize" },
	{ id: "se", getPos: (b) => [b.x + b.w, b.y + b.h], cursor: "nwse-resize" },
	{ id: "s", getPos: (b) => [b.x + b.w / 2, b.y + b.h], cursor: "ns-resize" },
	{ id: "sw", getPos: (b) => [b.x, b.y + b.h], cursor: "nesw-resize" },
	{ id: "w", getPos: (b) => [b.x, b.y + b.h / 2], cursor: "ew-resize" },
];

function hitTestHandles(
	point: Point,
	node: MaskShapeNode,
	camera: Camera,
): HandleId | null {
	const bounds = getPathBounds(node.path);
	if (!bounds) return null;

	const tx = node.transform3d;
	const handleRadius = 7 / camera.zoom;

	// Check rotation handle first (above top-center)
	const rotateX = tx.x + (bounds.x + bounds.w / 2) * tx.scale;
	const rotateY = tx.y + (bounds.y - 25 / camera.zoom) * tx.scale;
	const rdx = point.x - rotateX;
	const rdy = point.y - rotateY;
	if (Math.sqrt(rdx * rdx + rdy * rdy) < handleRadius) return "rotate";

	for (const h of HANDLES) {
		const [hx, hy] = h.getPos(bounds);
		const wx = tx.x + hx * tx.scale;
		const wy = tx.y + hy * tx.scale;
		const dx = point.x - wx;
		const dy = point.y - wy;
		if (Math.sqrt(dx * dx + dy * dy) < handleRadius) return h.id;
	}

	return null;
}

function drawBoundingBox(
	ctx: CanvasRenderingContext2D,
	node: MaskShapeNode,
	camera: Camera,
) {
	const bounds = getPathBounds(node.path);
	if (!bounds) return;

	const tx = node.transform3d;
	ctx.save();
	ctx.translate(tx.x, tx.y);
	ctx.scale(tx.scale, tx.scale);

	ctx.strokeStyle = "#3b82f6";
	ctx.lineWidth = 1.5 / (tx.scale * camera.zoom);
	ctx.setLineDash([6 / (tx.scale * camera.zoom), 4 / (tx.scale * camera.zoom)]);
	ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
	ctx.setLineDash([]);

	const handleSize = 6 / (tx.scale * camera.zoom);
	ctx.fillStyle = "#ffffff";
	ctx.strokeStyle = "#3b82f6";
	ctx.lineWidth = 1.5 / (tx.scale * camera.zoom);

	for (const h of HANDLES) {
		const [hx, hy] = h.getPos(bounds);
		ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
		ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
	}

	// Rotation handle
	const rotCx = bounds.x + bounds.w / 2;
	const rotCy = bounds.y - 25 / (tx.scale * camera.zoom);
	ctx.beginPath();
	ctx.moveTo(bounds.x + bounds.w / 2, bounds.y);
	ctx.lineTo(rotCx, rotCy);
	ctx.strokeStyle = "#3b82f6";
	ctx.lineWidth = 1 / (tx.scale * camera.zoom);
	ctx.stroke();

	ctx.beginPath();
	ctx.arc(rotCx, rotCy, handleSize / 2 + 1, 0, Math.PI * 2);
	ctx.fillStyle = "#ffffff";
	ctx.fill();
	ctx.strokeStyle = "#3b82f6";
	ctx.stroke();

	ctx.restore();
}

interface PenPoint {
	x: number;
	y: number;
	cp1x?: number;
	cp1y?: number;
	cp2x?: number;
	cp2y?: number;
}

function penPointsToPath(points: PenPoint[], closed: boolean): string {
	if (points.length === 0) return "";
	let d = `M ${r(points[0].x)} ${r(points[0].y)}`;
	for (let i = 1; i < points.length; i++) {
		const prev = points[i - 1];
		const curr = points[i];
		const hasCp1 = prev.cp2x !== undefined && prev.cp2y !== undefined;
		const hasCp2 = curr.cp1x !== undefined && curr.cp1y !== undefined;
		if (hasCp1 || hasCp2) {
			const c1x = hasCp1 ? prev.cp2x! : prev.x;
			const c1y = hasCp1 ? prev.cp2y! : prev.y;
			const c2x = hasCp2 ? curr.cp1x! : curr.x;
			const c2y = hasCp2 ? curr.cp1y! : curr.y;
			d += ` C ${r(c1x)} ${r(c1y)} ${r(c2x)} ${r(c2y)} ${r(curr.x)} ${r(curr.y)}`;
		} else {
			d += ` L ${r(curr.x)} ${r(curr.y)}`;
		}
	}
	if (closed) d += " Z";
	return d;
}

function r(n: number): number {
	return Math.round(n * 100) / 100;
}

const SNAP_THRESHOLD = 8;
const GRID_SIZE = 50;

interface SnapResult {
	x: number;
	y: number;
	guides: { axis: "x" | "y"; pos: number }[];
}

function computeSnapPoints(scene: TransitionScene, excludeId: string | null): { x: number[]; y: number[] } {
	const xs: number[] = [0, 960, 1920];
	const ys: number[] = [0, 540, 1080];
	const nodes = flattenNodes(scene);
	for (const node of nodes) {
		if (node.id === excludeId) continue;
		if (node.type !== "mask_shape") continue;
		const bounds = getPathBounds(node.path);
		if (!bounds) continue;
		const tx = node.transform3d;
		xs.push(tx.x + bounds.x * tx.scale);
		xs.push(tx.x + (bounds.x + bounds.w / 2) * tx.scale);
		xs.push(tx.x + (bounds.x + bounds.w) * tx.scale);
		ys.push(tx.y + bounds.y * tx.scale);
		ys.push(tx.y + (bounds.y + bounds.h / 2) * tx.scale);
		ys.push(tx.y + (bounds.y + bounds.h) * tx.scale);
	}
	return { x: xs, y: ys };
}

function snapPosition(
	x: number, y: number,
	snapPoints: { x: number[]; y: number[] },
	nodeW: number, nodeH: number,
	threshold: number,
): SnapResult {
	const result: SnapResult = { x, y, guides: [] };
	const checkPoints = [
		{ offset: 0, label: "left/top" },
		{ offset: 0.5, label: "center" },
		{ offset: 1, label: "right/bottom" },
	];

	for (const cp of checkPoints) {
		const testX = x + nodeW * cp.offset;
		for (const sx of snapPoints.x) {
			if (Math.abs(testX - sx) < threshold) {
				result.x = sx - nodeW * cp.offset;
				result.guides.push({ axis: "x", pos: sx });
				break;
			}
		}
	}

	for (const cp of checkPoints) {
		const testY = y + nodeH * cp.offset;
		for (const sy of snapPoints.y) {
			if (Math.abs(testY - sy) < threshold) {
				result.y = sy - nodeH * cp.offset;
				result.guides.push({ axis: "y", pos: sy });
				break;
			}
		}
	}

	return result;
}

function drawGuides(ctx: CanvasRenderingContext2D, guides: { axis: "x" | "y"; pos: number }[]) {
	ctx.save();
	ctx.strokeStyle = "#f472b6";
	ctx.lineWidth = 1;
	ctx.setLineDash([4, 4]);
	for (const g of guides) {
		ctx.beginPath();
		if (g.axis === "x") {
			ctx.moveTo(g.pos, 0);
			ctx.lineTo(g.pos, 1080);
		} else {
			ctx.moveTo(0, g.pos);
			ctx.lineTo(1920, g.pos);
		}
		ctx.stroke();
	}
	ctx.setLineDash([]);
	ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D, gridSize: number) {
	ctx.save();
	ctx.strokeStyle = "rgba(255,255,255,0.04)";
	ctx.lineWidth = 1;
	for (let x = 0; x <= 1920; x += gridSize) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, 1080);
		ctx.stroke();
	}
	for (let y = 0; y <= 1080; y += gridSize) {
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(1920, y);
		ctx.stroke();
	}
	ctx.restore();
}

const TOOL_CURSORS: Record<DrawTool, string> = {
	select: "default",
	pen: "crosshair",
	freehand: "crosshair",
	rectangle: "crosshair",
	circle: "crosshair",
	star: "crosshair",
	polygon: "crosshair",
	text: "text",
};

export function TransitionCanvas({
	scene,
	onSceneChange,
	activeTool,
	selectedNodeId,
	onSelectNode,
	timeMs,
	clipA,
	clipB,
}: TransitionCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [dragMode, setDragMode] = useState<DragMode>("none");
	const [drawPoints, setDrawPoints] = useState<Point[]>([]);
	const [smoothing, setSmoothing] = useState(0.5);
	const [camera, setCamera] = useState<Camera>({ panX: 0, panY: 0, zoom: 1 });
	const [penPoints, setPenPoints] = useState<PenPoint[]>([]);
	const [penDragPoint, setPenDragPoint] = useState<Point | null>(null);

	const dragStartRef = useRef<Point>({ x: 0, y: 0 });
	const dragOriginRef = useRef<Point>({ x: 0, y: 0 });
	const panStartRef = useRef<Point>({ x: 0, y: 0 });
	const panOriginRef = useRef<Camera>({ panX: 0, panY: 0, zoom: 1 });
	const shapePreviewRef = useRef<{ center: Point; current: Point } | null>(null);
	const [shapePreview, setShapePreview] = useState<{ center: Point; current: Point } | null>(null);
	const activeHandleRef = useRef<HandleId | null>(null);
	const resizeOriginRef = useRef<{ bounds: { x: number; y: number; w: number; h: number }; scale: number }>({ bounds: { x: 0, y: 0, w: 0, h: 0 }, scale: 1 });
	const shiftHeldRef = useRef(false);
	const spaceHeldRef = useRef(false);
	const [overrideCursor, setOverrideCursor] = useState<string | null>(null);
	const [guides, setGuides] = useState<{ axis: "x" | "y"; pos: number }[]>([]);
	const [showGrid, setShowGrid] = useState(false);
	const [multiSelect, setMultiSelect] = useState<Set<string>>(new Set());
	const [rubberBand, setRubberBand] = useState<{ start: Point; current: Point } | null>(null);
	const [dragTooltip, setDragTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
	const snapPointsRef = useRef<{ x: number[]; y: number[] }>({ x: [], y: [] });

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Shift") shiftHeldRef.current = true;
			if (e.key === " ") {
				spaceHeldRef.current = true;
				setOverrideCursor("grab");
			}
		};
		const onKeyUp = (e: KeyboardEvent) => {
			if (e.key === "Shift") shiftHeldRef.current = false;
			if (e.key === " ") {
				spaceHeldRef.current = false;
				setOverrideCursor(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("keyup", onKeyUp);
		};
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		ctx.clearRect(0, 0, canvas.width, canvas.height);

		ctx.save();
		ctx.translate(camera.panX, camera.panY);
		ctx.scale(camera.zoom, camera.zoom);

		renderTransitionFrame(ctx, scene, timeMs, clipA, clipB);

		// Freehand preview
		if (dragMode === "drawing-freehand" && drawPoints.length > 1) {
			ctx.save();
			ctx.beginPath();
			ctx.moveTo(drawPoints[0].x, drawPoints[0].y);
			for (let i = 1; i < drawPoints.length; i++) {
				ctx.lineTo(drawPoints[i].x, drawPoints[i].y);
			}
			ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
			ctx.lineWidth = 2 / camera.zoom;
			ctx.lineCap = "round";
			ctx.lineJoin = "round";
			ctx.stroke();
			ctx.restore();
		}

		// Shape preview
		if (dragMode === "drawing-shape" && shapePreview) {
			const { center, current } = shapePreview;
			let dx = Math.abs(current.x - center.x);
			let dy = Math.abs(current.y - center.y);
			if (shiftHeldRef.current) {
				const size = Math.max(dx, dy);
				dx = size;
				dy = size;
			}
			const radius = Math.sqrt(dx * dx + dy * dy);
			if (radius > 5) {
				ctx.save();
				ctx.strokeStyle = "rgba(59, 130, 246, 0.8)";
				ctx.lineWidth = 2 / camera.zoom;
				ctx.setLineDash([6 / camera.zoom, 4 / camera.zoom]);
				let previewPath: string | null = null;
				if (activeTool === "circle") {
					previewPath = shiftHeldRef.current
						? circlePath(center.x, center.y, Math.max(dx, dy))
						: circlePath(center.x, center.y, radius);
				} else if (activeTool === "rectangle") {
					const w = dx * 2, h = shiftHeldRef.current ? dx * 2 : dy * 2;
					previewPath = rectanglePath(center.x - dx, center.y - (shiftHeldRef.current ? dx : dy), w, h);
				} else if (activeTool === "star") {
					previewPath = starPath(center.x, center.y, radius, radius * 0.45, 5);
				} else if (activeTool === "polygon") {
					previewPath = polygonPath(center.x, center.y, radius, 6);
				}
				if (previewPath) {
					const p = new Path2D(previewPath);
					ctx.stroke(p);
				}
				ctx.setLineDash([]);
				ctx.restore();
			}
		}

		// Pen tool preview
		if (penPoints.length > 0) {
			ctx.save();
			ctx.strokeStyle = "rgba(59, 130, 246, 0.9)";
			ctx.lineWidth = 2 / camera.zoom;
			ctx.setLineDash([]);

			if (penPoints.length > 1) {
				const previewPath = penPointsToPath(penPoints, false);
				try {
					const p = new Path2D(previewPath);
					ctx.stroke(p);
				} catch { /* ignore invalid paths */ }
			}

			// Draw anchor points
			const ptSize = 4 / camera.zoom;
			for (const pt of penPoints) {
				ctx.fillStyle = "#ffffff";
				ctx.strokeStyle = "#3b82f6";
				ctx.lineWidth = 1.5 / camera.zoom;
				ctx.fillRect(pt.x - ptSize / 2, pt.y - ptSize / 2, ptSize, ptSize);
				ctx.strokeRect(pt.x - ptSize / 2, pt.y - ptSize / 2, ptSize, ptSize);

				// Draw control handles
				if (pt.cp1x !== undefined && pt.cp1y !== undefined) {
					ctx.beginPath();
					ctx.moveTo(pt.x, pt.y);
					ctx.lineTo(pt.cp1x, pt.cp1y);
					ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
					ctx.stroke();
					ctx.beginPath();
					ctx.arc(pt.cp1x, pt.cp1y, ptSize / 2, 0, Math.PI * 2);
					ctx.fillStyle = "#3b82f6";
					ctx.fill();
				}
				if (pt.cp2x !== undefined && pt.cp2y !== undefined) {
					ctx.beginPath();
					ctx.moveTo(pt.x, pt.y);
					ctx.lineTo(pt.cp2x, pt.cp2y);
					ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
					ctx.stroke();
					ctx.beginPath();
					ctx.arc(pt.cp2x, pt.cp2y, ptSize / 2, 0, Math.PI * 2);
					ctx.fillStyle = "#3b82f6";
					ctx.fill();
				}
			}

			// Line from last point to current drag
			if (penDragPoint && penPoints.length > 0) {
				const last = penPoints[penPoints.length - 1];
				ctx.beginPath();
				ctx.moveTo(last.x, last.y);
				ctx.lineTo(penDragPoint.x, penDragPoint.y);
				ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
				ctx.lineWidth = 1 / camera.zoom;
				ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
				ctx.stroke();
				ctx.setLineDash([]);
			}

			ctx.restore();
		}

		// Grid overlay
		if (showGrid) {
			drawGrid(ctx, GRID_SIZE);
		}

		// Alignment guides
		if (guides.length > 0) {
			drawGuides(ctx, guides);
		}

		// Selection bounding box + handles
		if (selectedNodeId) {
			const node = findNode(scene, selectedNodeId);
			if (node && node.type === "mask_shape") {
				drawBoundingBox(ctx, node, camera);
			}
		}

		// Multi-select outlines
		for (const id of multiSelect) {
			if (id === selectedNodeId) continue;
			const node = findNode(scene, id);
			if (node && node.type === "mask_shape") {
				const bounds = getPathBounds(node.path);
				if (bounds) {
					const tx = node.transform3d;
					ctx.save();
					ctx.translate(tx.x, tx.y);
					ctx.scale(tx.scale, tx.scale);
					ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
					ctx.lineWidth = 1.5 / (tx.scale * camera.zoom);
					ctx.setLineDash([4 / (tx.scale * camera.zoom), 4 / (tx.scale * camera.zoom)]);
					ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
					ctx.setLineDash([]);
					ctx.restore();
				}
			}
		}

		// Rubber-band selection rectangle
		if (rubberBand) {
			ctx.save();
			ctx.strokeStyle = "rgba(59, 130, 246, 0.8)";
			ctx.fillStyle = "rgba(59, 130, 246, 0.1)";
			ctx.lineWidth = 1 / camera.zoom;
			ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
			const rx = Math.min(rubberBand.start.x, rubberBand.current.x);
			const ry = Math.min(rubberBand.start.y, rubberBand.current.y);
			const rw = Math.abs(rubberBand.current.x - rubberBand.start.x);
			const rh = Math.abs(rubberBand.current.y - rubberBand.start.y);
			ctx.fillRect(rx, ry, rw, rh);
			ctx.strokeRect(rx, ry, rw, rh);
			ctx.setLineDash([]);
			ctx.restore();
		}

		ctx.restore();
	}, [scene, timeMs, clipA, clipB, dragMode, drawPoints, selectedNodeId, shapePreview, activeTool, camera, penPoints, penDragPoint, showGrid, guides, multiSelect, rubberBand]);

	const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		// Space+drag = pan
		if (spaceHeldRef.current) {
			setDragMode("panning");
			const screen = screenCoords(e, canvas);
			panStartRef.current = screen;
			panOriginRef.current = { ...camera };
			setOverrideCursor("grabbing");
			return;
		}

		const pt = canvasCoords(e, canvas, camera);

		if (activeTool === "select") {
			// Check handles on selected node first
			if (selectedNodeId) {
				const node = findNode(scene, selectedNodeId);
				if (node && node.type === "mask_shape") {
					const handleId = hitTestHandles(pt, node, camera);
					if (handleId) {
						if (handleId === "rotate") {
							setDragMode("rotating");
							activeHandleRef.current = handleId;
							dragStartRef.current = pt;
							dragOriginRef.current = { x: node.transform3d.rotateZ, y: 0 };
							const bounds = getPathBounds(node.path);
							if (bounds) {
								resizeOriginRef.current = { bounds, scale: node.transform3d.scale };
							}
							return;
						}
						setDragMode("resizing");
						activeHandleRef.current = handleId;
						dragStartRef.current = pt;
						const bounds = getPathBounds(node.path);
						if (bounds) {
							resizeOriginRef.current = { bounds, scale: node.transform3d.scale };
						}
						return;
					}
				}
			}

			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			const hitId = hitTestNodes(ctx, scene, pt);

			if (shiftHeldRef.current && hitId) {
				setMultiSelect((prev) => {
					const next = new Set(prev);
					if (next.has(hitId)) next.delete(hitId);
					else next.add(hitId);
					return next;
				});
				return;
			}

			if (!hitId) {
				onSelectNode(null);
				setMultiSelect(new Set());
				setRubberBand({ start: pt, current: pt });
				setDragMode("none");
				return;
			}

			onSelectNode(hitId);
			setMultiSelect(new Set());
			const node = findNode(scene, hitId);
			if (node && !node.locked) {
				setDragMode("moving");
				dragStartRef.current = pt;
				dragOriginRef.current = { x: node.transform3d.x, y: node.transform3d.y };
				snapPointsRef.current = computeSnapPoints(scene, hitId);
			}
			return;
		}

		if (activeTool === "pen") {
			// Click = add corner point. If click near first point, close path.
			if (penPoints.length >= 3) {
				const first = penPoints[0];
				const dist = Math.sqrt((pt.x - first.x) ** 2 + (pt.y - first.y) ** 2);
				if (dist < 10 / camera.zoom) {
					const path = penPointsToPath(penPoints, true);
					const node = createMaskShapeNode(path, nextNodeName(scene, "Pen"));
					onSceneChange(addNode(scene, node));
					onSelectNode(node.id);
					setPenPoints([]);
					setPenDragPoint(null);
					return;
				}
			}
			setDragMode("pen-drawing");
			setPenPoints((prev) => [...prev, { x: pt.x, y: pt.y }]);
			dragStartRef.current = pt;
			return;
		}

		if (activeTool === "text") {
			const node = createTextMaskNode("Text", nextNodeName(scene, "Text"));
			node.transform3d = { ...node.transform3d, x: pt.x - 100, y: pt.y - 60 };
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
			return;
		}

		if (activeTool === "freehand") {
			setDragMode("drawing-freehand");
			setDrawPoints([pt]);
			return;
		}

		if (["circle", "rectangle", "star", "polygon"].includes(activeTool)) {
			setDragMode("drawing-shape");
			const preview = { center: pt, current: pt };
			shapePreviewRef.current = preview;
			setShapePreview(preview);
			return;
		}
	}, [activeTool, scene, onSelectNode, camera, selectedNodeId, penPoints, onSceneChange]);

	const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		if (dragMode === "panning") {
			const screen = screenCoords(e, canvas);
			setCamera({
				...panOriginRef.current,
				panX: panOriginRef.current.panX + (screen.x - panStartRef.current.x),
				panY: panOriginRef.current.panY + (screen.y - panStartRef.current.y),
			});
			return;
		}

		const pt = canvasCoords(e, canvas, camera);

		// Update cursor for handle hover
		if (activeTool === "select" && dragMode === "none" && selectedNodeId) {
			const node = findNode(scene, selectedNodeId);
			if (node && node.type === "mask_shape") {
				const handleId = hitTestHandles(pt, node, camera);
				if (handleId === "rotate") {
					setOverrideCursor("crosshair");
				} else if (handleId) {
					const h = HANDLES.find((h) => h.id === handleId);
					setOverrideCursor(h?.cursor ?? null);
				} else {
					setOverrideCursor(null);
				}
			}
		}

		if (dragMode === "pen-drawing" && penPoints.length > 0) {
			// Dragging after click = create bezier handles
			const lastIdx = penPoints.length - 1;
			const anchor = penPoints[lastIdx];
			const dx = pt.x - anchor.x;
			const dy = pt.y - anchor.y;
			if (Math.sqrt(dx * dx + dy * dy) > 3) {
				setPenPoints((prev) => {
					const updated = [...prev];
					updated[lastIdx] = {
						...updated[lastIdx],
						cp1x: anchor.x - dx,
						cp1y: anchor.y - dy,
						cp2x: pt.x,
						cp2y: pt.y,
					};
					return updated;
				});
			}
			return;
		}

		if (activeTool === "pen" && dragMode === "none") {
			setPenDragPoint(pt);
			return;
		}

		if (dragMode === "resizing" && selectedNodeId && activeHandleRef.current) {
			const node = findNode(scene, selectedNodeId);
			if (!node) return;
			const dx = pt.x - dragStartRef.current.x;
			const dy = pt.y - dragStartRef.current.y;
			const { bounds, scale: origScale } = resizeOriginRef.current;
			const handle = activeHandleRef.current;

			let scaleX = 1, scaleY = 1;
			if (handle.includes("e")) scaleX = 1 + dx / (bounds.w * origScale);
			if (handle.includes("w")) scaleX = 1 - dx / (bounds.w * origScale);
			if (handle.includes("s")) scaleY = 1 + dy / (bounds.h * origScale);
			if (handle.includes("n")) scaleY = 1 - dy / (bounds.h * origScale);

			let newScale: number;
			if (shiftHeldRef.current || handle === "n" || handle === "s" || handle === "e" || handle === "w") {
				newScale = origScale * Math.max(0.1, (scaleX + scaleY) / 2);
			} else {
				newScale = origScale * Math.max(0.1, Math.max(scaleX, scaleY));
			}

			const updated = updateNode(scene, selectedNodeId, {
				transform3d: { ...node.transform3d, scale: newScale },
			});
			onSceneChange(updated);
			return;
		}

		if (dragMode === "rotating" && selectedNodeId) {
			const node = findNode(scene, selectedNodeId);
			if (!node) return;
			const { bounds } = resizeOriginRef.current;
			const centerX = node.transform3d.x + (bounds.x + bounds.w / 2) * node.transform3d.scale;
			const centerY = node.transform3d.y + (bounds.y + bounds.h / 2) * node.transform3d.scale;
			const startAngle = Math.atan2(dragStartRef.current.y - centerY, dragStartRef.current.x - centerX);
			const currentAngle = Math.atan2(pt.y - centerY, pt.x - centerX);
			let angleDeg = ((currentAngle - startAngle) * 180) / Math.PI + dragOriginRef.current.x;
			if (shiftHeldRef.current) {
				angleDeg = Math.round(angleDeg / 15) * 15;
			}
			const updated = updateNode(scene, selectedNodeId, {
				transform3d: { ...node.transform3d, rotateZ: angleDeg },
			});
			onSceneChange(updated);
			return;
		}

		if (dragMode === "moving" && selectedNodeId) {
			const dx = pt.x - dragStartRef.current.x;
			const dy = pt.y - dragStartRef.current.y;
			const node = findNode(scene, selectedNodeId);
			if (node) {
				let newX = dragOriginRef.current.x + dx;
				let newY = dragOriginRef.current.y + dy;

				const bounds = node.type === "mask_shape" ? getPathBounds(node.path) : null;
				const nodeW = bounds ? bounds.w * node.transform3d.scale : 0;
				const nodeH = bounds ? bounds.h * node.transform3d.scale : 0;

				const snap = snapPosition(newX, newY, snapPointsRef.current, nodeW, nodeH, SNAP_THRESHOLD / camera.zoom);
				newX = snap.x;
				newY = snap.y;
				setGuides(snap.guides);

				setDragTooltip({
					x: pt.x,
					y: pt.y - 20,
					text: `${Math.round(newX)}, ${Math.round(newY)}`,
				});

				const updated = updateNode(scene, selectedNodeId, {
					transform3d: { ...node.transform3d, x: newX, y: newY },
				});
				onSceneChange(updated);
			}
			return;
		}

		// Rubber-band selection
		if (rubberBand && activeTool === "select") {
			setRubberBand({ start: rubberBand.start, current: pt });
			return;
		}

		if (dragMode === "drawing-freehand") {
			setDrawPoints((prev) => [...prev, pt]);
			return;
		}

		if (dragMode === "drawing-shape" && shapePreviewRef.current) {
			const preview = { center: shapePreviewRef.current.center, current: pt };
			shapePreviewRef.current = preview;
			setShapePreview(preview);
			return;
		}
	}, [dragMode, selectedNodeId, scene, onSceneChange, camera, activeTool, penPoints]);

	const handleMouseUp = useCallback(() => {
		if (dragMode === "panning") {
			setDragMode("none");
			setOverrideCursor(spaceHeldRef.current ? "grab" : null);
			return;
		}

		if (dragMode === "resizing" || dragMode === "rotating") {
			setDragMode("none");
			activeHandleRef.current = null;
			return;
		}

		if (dragMode === "pen-drawing") {
			setDragMode("none");
			return;
		}

		if (dragMode === "moving") {
			setDragMode("none");
			setGuides([]);
			setDragTooltip(null);
			return;
		}

		// Finalize rubber-band selection
		if (rubberBand) {
			const rx = Math.min(rubberBand.start.x, rubberBand.current.x);
			const ry = Math.min(rubberBand.start.y, rubberBand.current.y);
			const rw = Math.abs(rubberBand.current.x - rubberBand.start.x);
			const rh = Math.abs(rubberBand.current.y - rubberBand.start.y);

			if (rw > 5 && rh > 5) {
				const nodes = flattenNodes(scene);
				const selected = new Set<string>();
				for (const node of nodes) {
					if (node.type !== "mask_shape") continue;
					const bounds = getPathBounds(node.path);
					if (!bounds) continue;
					const tx = node.transform3d;
					const nx = tx.x + bounds.x * tx.scale;
					const ny = tx.y + bounds.y * tx.scale;
					const nw = bounds.w * tx.scale;
					const nh = bounds.h * tx.scale;
					if (nx + nw > rx && nx < rx + rw && ny + nh > ry && ny < ry + rh) {
						selected.add(node.id);
					}
				}
				setMultiSelect(selected);
				if (selected.size === 1) {
					onSelectNode([...selected][0]);
				}
			}

			setRubberBand(null);
			return;
		}

		if (dragMode === "drawing-freehand") {
			setDragMode("none");
			if (drawPoints.length > 2) {
				const path = smoothPath(drawPoints, smoothing);
				const node = createMaskShapeNode(path, nextNodeName(scene, "Freehand"));
				node.pathSmoothing = smoothing;
				onSceneChange(addNode(scene, node));
				onSelectNode(node.id);
			}
			setDrawPoints([]);
			return;
		}

		if (dragMode === "drawing-shape" && shapePreviewRef.current) {
			setDragMode("none");
			const { center, current } = shapePreviewRef.current;
			let dx = Math.abs(current.x - center.x);
			let dy = Math.abs(current.y - center.y);
			if (shiftHeldRef.current) {
				const size = Math.max(dx, dy);
				dx = size;
				dy = size;
			}
			const radius = Math.sqrt(dx * dx + dy * dy);

			if (radius < 10) {
				shapePreviewRef.current = null;
				setShapePreview(null);
				return;
			}

			let path: string | undefined;
			let namePrefix = "Shape";

			if (activeTool === "circle") {
				path = shiftHeldRef.current
					? circlePath(center.x, center.y, Math.max(dx, dy))
					: circlePath(center.x, center.y, radius);
				namePrefix = "Circle";
			} else if (activeTool === "rectangle") {
				const w = dx * 2, h = shiftHeldRef.current ? dx * 2 : dy * 2;
				path = rectanglePath(center.x - dx, center.y - (shiftHeldRef.current ? dx : dy), w, h);
				namePrefix = "Rectangle";
			} else if (activeTool === "star") {
				path = starPath(center.x, center.y, radius, radius * 0.45, 5);
				namePrefix = "Star";
			} else if (activeTool === "polygon") {
				path = polygonPath(center.x, center.y, radius, 6);
				namePrefix = "Polygon";
			}

			if (path) {
				const node = createMaskShapeNode(path, nextNodeName(scene, namePrefix));
				onSceneChange(addNode(scene, node));
				onSelectNode(node.id);
			}

			shapePreviewRef.current = null;
			setShapePreview(null);
			return;
		}

		setDragMode("none");
	}, [dragMode, activeTool, drawPoints, smoothing, scene, onSceneChange, onSelectNode]);

	const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
		e.preventDefault();
		const canvas = canvasRef.current;
		if (!canvas) return;

		const rect = canvas.getBoundingClientRect();
		const mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
		const mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;

		const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
		const newZoom = Math.max(0.1, Math.min(5, camera.zoom * zoomFactor));

		setCamera({
			zoom: newZoom,
			panX: mouseX - (mouseX - camera.panX) * (newZoom / camera.zoom),
			panY: mouseY - (mouseY - camera.panY) * (newZoom / camera.zoom),
		});
	}, [camera]);

	const handleDoubleClick = useCallback((_e: React.MouseEvent<HTMLCanvasElement>) => {
		if (activeTool === "pen" && penPoints.length >= 2) {
			const path = penPointsToPath(penPoints, false);
			const node = createMaskShapeNode(path, nextNodeName(scene, "Pen"));
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
			setPenPoints([]);
			setPenDragPoint(null);
		}
	}, [activeTool, penPoints, scene, onSceneChange, onSelectNode]);

	const getCursor = (): string => {
		if (overrideCursor) return overrideCursor;
		if (dragMode === "moving") return "grabbing";
		if (dragMode === "panning") return "grabbing";
		if (dragMode === "rotating") return "crosshair";
		if (dragMode === "resizing") return "nwse-resize";
		return TOOL_CURSORS[activeTool] ?? "default";
	};

	return (
		<div className="relative flex-1 bg-zinc-900">
			{activeTool === "freehand" && (
				<div className="absolute top-2 right-2 z-10 flex items-center gap-2 bg-zinc-800 rounded px-3 py-1.5 text-xs">
					<span className="text-zinc-400">Smoothing</span>
					<input
						type="range"
						min={0}
						max={1}
						step={0.05}
						value={smoothing}
						onChange={(e) => setSmoothing(Number(e.target.value))}
						className="w-24"
					/>
					<span className="text-zinc-300 w-8">{Math.round(smoothing * 100)}%</span>
				</div>
			)}

			{penPoints.length > 0 && (
				<div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 bg-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-400">
					<span>{penPoints.length} points</span>
					<span className="text-zinc-600">|</span>
					<span>Click near first point to close, or double-click to finish open path</span>
					<button
						onClick={() => { setPenPoints([]); setPenDragPoint(null); }}
						className="text-red-400 hover:text-red-300 ml-1"
					>
						Cancel
					</button>
				</div>
			)}

			<div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 bg-zinc-800 rounded px-2 py-1 text-xs text-zinc-400">
				{camera.zoom !== 1 && (
					<>
						<span>{Math.round(camera.zoom * 100)}%</span>
						<button
							onClick={() => setCamera({ panX: 0, panY: 0, zoom: 1 })}
							className="text-zinc-500 hover:text-zinc-300"
						>
							Reset
						</button>
						<span className="text-zinc-700 mx-0.5">|</span>
					</>
				)}
				<button
					onClick={() => setShowGrid(!showGrid)}
					className={`px-1 ${showGrid ? "text-blue-400" : "text-zinc-500 hover:text-zinc-300"}`}
					title="Toggle grid"
				>
					<svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5">
						<rect x="1" y="1" width="14" height="14" />
						<line x1="5.5" y1="1" x2="5.5" y2="15" />
						<line x1="10.5" y1="1" x2="10.5" y2="15" />
						<line x1="1" y1="5.5" x2="15" y2="5.5" />
						<line x1="1" y1="10.5" x2="15" y2="10.5" />
					</svg>
				</button>
			</div>

			{/* Drag tooltip */}
			{dragTooltip && (
				<div
					className="absolute z-20 pointer-events-none bg-zinc-900/90 border border-zinc-700 rounded px-1.5 py-0.5 text-[10px] text-zinc-300 tabular-nums"
					style={{
						left: `${(dragTooltip.x * camera.zoom + camera.panX) / 1920 * 100}%`,
						top: `${(dragTooltip.y * camera.zoom + camera.panY) / 1080 * 100}%`,
					}}
				>
					{dragTooltip.text}
				</div>
			)}

			<canvas
				ref={canvasRef}
				width={1920}
				height={1080}
				className="w-full h-full object-contain"
				style={{ cursor: getCursor() }}
				onMouseDown={handleMouseDown}
				onMouseMove={handleMouseMove}
				onMouseUp={handleMouseUp}
				onMouseLeave={handleMouseUp}
				onWheel={handleWheel}
				onDoubleClick={handleDoubleClick}
			/>
		</div>
	);
}
