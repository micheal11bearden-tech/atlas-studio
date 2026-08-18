import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import type { TransitionScene, TransitionNode } from "../../lib/video/transitions/types";

interface TransitionNodeGraphProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSelectNode: (nodeId: string | null) => void;
	onSceneChange: (scene: TransitionScene) => void;
}

interface NodePosition {
	x: number;
	y: number;
}

interface Port {
	id: string;
	type: "input" | "output";
	label: string;
}

interface GraphNode {
	id: string;
	name: string;
	type: string;
	ports: Port[];
	color: string;
}

interface Wire {
	fromNodeId: string;
	fromPortId: string;
	toNodeId: string;
	toPortId: string;
}

const NODE_W = 140;
const NODE_H = 60;
const PORT_R = 5;
const GRID = 20;

const TYPE_COLORS: Record<string, string> = {
	mask_shape: "#3b82f6",
	text_mask: "#a855f7",
	particle_emitter: "#f59e0b",
	effect_layer: "#10b981",
	group: "#6b7280",
};

function buildGraphNodes(nodes: TransitionNode[]): GraphNode[] {
	return nodes.map((n) => {
		const ports: Port[] = [{ id: "out", type: "output", label: "Out" }];

		if (n.type === "particle_emitter") {
			ports.unshift({ id: "source", type: "input", label: "Src" });
		}
		if (n.type === "effect_layer") {
			ports.unshift({ id: "in", type: "input", label: "In" });
		}
		if (n.type === "group" || (n.type === "mask_shape" && n.children.length > 0)) {
			ports.push({ id: "children", type: "output", label: "Child" });
		}

		return {
			id: n.id,
			name: n.name,
			type: n.type,
			ports,
			color: TYPE_COLORS[n.type] ?? "#6b7280",
		};
	});
}

function buildWires(nodes: TransitionNode[]): Wire[] {
	const wires: Wire[] = [];
	for (const node of nodes) {
		if (node.type === "particle_emitter" && node.sourceNodeId) {
			wires.push({
				fromNodeId: node.sourceNodeId,
				fromPortId: "out",
				toNodeId: node.id,
				toPortId: "source",
			});
		}
		if (node.type === "mask_shape" && node.children.length > 0) {
			for (const child of node.children) {
				wires.push({
					fromNodeId: node.id,
					fromPortId: "children",
					toNodeId: child.id,
					toPortId: "in",
				});
			}
		}
	}
	return wires;
}

function autoLayout(nodes: GraphNode[]): Map<string, NodePosition> {
	const positions = new Map<string, NodePosition>();
	const cols = Math.ceil(Math.sqrt(nodes.length));
	nodes.forEach((n, i) => {
		const col = i % cols;
		const row = Math.floor(i / cols);
		positions.set(n.id, {
			x: 60 + col * (NODE_W + 60),
			y: 60 + row * (NODE_H + 50),
		});
	});
	return positions;
}

function getPortPosition(
	nodePos: NodePosition,
	port: Port,
	allPorts: Port[],
): { x: number; y: number } {
	const inputPorts = allPorts.filter((p) => p.type === "input");
	const outputPorts = allPorts.filter((p) => p.type === "output");

	if (port.type === "input") {
		const idx = inputPorts.indexOf(port);
		const spacing = NODE_H / (inputPorts.length + 1);
		return { x: nodePos.x, y: nodePos.y + spacing * (idx + 1) };
	} else {
		const idx = outputPorts.indexOf(port);
		const spacing = NODE_H / (outputPorts.length + 1);
		return { x: nodePos.x + NODE_W, y: nodePos.y + spacing * (idx + 1) };
	}
}

export function TransitionNodeGraph({
	scene,
	selectedNodeId,
	onSelectNode,
}: TransitionNodeGraphProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [positions, setPositions] = useState<Map<string, NodePosition>>(new Map());
	const [pan, setPan] = useState({ x: 0, y: 0 });
	const [isPanning, setIsPanning] = useState(false);
	const [dragNodeId, setDragNodeId] = useState<string | null>(null);
	const dragStartRef = useRef<{ x: number; y: number; nodeX: number; nodeY: number } | null>(null);
	const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

	const allNodes = useMemo(() => {
		const flat: TransitionNode[] = [];
		const collect = (nodes: TransitionNode[]) => {
			for (const n of nodes) {
				flat.push(n);
				if (n.type === "mask_shape" && n.children) collect(n.children);
				if (n.type === "group" && n.children) collect(n.children);
			}
		};
		collect(scene.nodes);
		return flat;
	}, [scene.nodes]);

	const graphNodes = useMemo(() => buildGraphNodes(allNodes), [allNodes]);
	const wires = useMemo(() => buildWires(allNodes), [allNodes]);

	useEffect(() => {
		if (positions.size === 0 && graphNodes.length > 0) {
			setPositions(autoLayout(graphNodes));
		}
	}, [graphNodes, positions.size]);

	const handleNodeMouseDown = useCallback((e: React.MouseEvent, nodeId: string) => {
		e.stopPropagation();
		onSelectNode(nodeId);
		setDragNodeId(nodeId);
		const pos = positions.get(nodeId) ?? { x: 0, y: 0 };
		dragStartRef.current = { x: e.clientX, y: e.clientY, nodeX: pos.x, nodeY: pos.y };
	}, [positions, onSelectNode]);

	const handleBackgroundMouseDown = useCallback((e: React.MouseEvent) => {
		if (e.button === 1 || (e.button === 0 && e.altKey)) {
			setIsPanning(true);
			panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
		} else {
			onSelectNode(null);
		}
	}, [pan, onSelectNode]);

	useEffect(() => {
		if (!dragNodeId && !isPanning) return;

		const handleMouseMove = (e: MouseEvent) => {
			if (dragNodeId && dragStartRef.current) {
				const dx = e.clientX - dragStartRef.current.x;
				const dy = e.clientY - dragStartRef.current.y;
				const newX = Math.round((dragStartRef.current.nodeX + dx) / GRID) * GRID;
				const newY = Math.round((dragStartRef.current.nodeY + dy) / GRID) * GRID;
				setPositions((prev) => {
					const next = new Map(prev);
					next.set(dragNodeId, { x: newX, y: newY });
					return next;
				});
			}
			if (isPanning && panStartRef.current) {
				const dx = e.clientX - panStartRef.current.x;
				const dy = e.clientY - panStartRef.current.y;
				setPan({ x: panStartRef.current.panX + dx, y: panStartRef.current.panY + dy });
			}
		};

		const handleMouseUp = () => {
			setDragNodeId(null);
			setIsPanning(false);
			dragStartRef.current = null;
			panStartRef.current = null;
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);
		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, [dragNodeId, isPanning]);

	const renderWire = useCallback((wire: Wire, index: number) => {
		const fromNode = graphNodes.find((n) => n.id === wire.fromNodeId);
		const toNode = graphNodes.find((n) => n.id === wire.toNodeId);
		if (!fromNode || !toNode) return null;

		const fromPos = positions.get(wire.fromNodeId);
		const toPos = positions.get(wire.toNodeId);
		if (!fromPos || !toPos) return null;

		const fromPort = fromNode.ports.find((p) => p.id === wire.fromPortId);
		const toPort = toNode.ports.find((p) => p.id === wire.toPortId);
		if (!fromPort || !toPort) return null;

		const start = getPortPosition(fromPos, fromPort, fromNode.ports);
		const end = getPortPosition(toPos, toPort, toNode.ports);

		const dx = Math.abs(end.x - start.x) * 0.5;
		const d = `M${start.x},${start.y} C${start.x + dx},${start.y} ${end.x - dx},${end.y} ${end.x},${end.y}`;

		return (
			<path
				key={index}
				d={d}
				fill="none"
				stroke="#4b5563"
				strokeWidth={2}
				className="pointer-events-none"
			/>
		);
	}, [graphNodes, positions]);

	return (
		<div
			ref={containerRef}
			className="relative w-full h-full overflow-hidden bg-zinc-950"
			onMouseDown={handleBackgroundMouseDown}
			style={{ cursor: isPanning ? "grabbing" : "default" }}
		>
			{/* Grid pattern */}
			<svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
				<defs>
					<pattern id="nodeGridPattern" width={GRID} height={GRID} patternUnits="userSpaceOnUse" x={pan.x % GRID} y={pan.y % GRID}>
						<circle cx={GRID / 2} cy={GRID / 2} r="0.5" fill="#4b5563" />
					</pattern>
				</defs>
				<rect width="100%" height="100%" fill="url(#nodeGridPattern)" />
			</svg>

			{/* Wires layer */}
			<svg
				className="absolute inset-0 w-full h-full pointer-events-none"
				style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}
			>
				{wires.map((w, i) => renderWire(w, i))}
			</svg>

			{/* Nodes layer */}
			<div
				className="absolute inset-0"
				style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}
			>
				{graphNodes.map((gn) => {
					const pos = positions.get(gn.id);
					if (!pos) return null;
					const isSelected = gn.id === selectedNodeId;

					return (
						<div
							key={gn.id}
							className={`absolute select-none rounded shadow-lg border ${
								isSelected ? "border-blue-500 ring-1 ring-blue-500/50" : "border-zinc-700"
							}`}
							style={{
								left: pos.x,
								top: pos.y,
								width: NODE_W,
								height: NODE_H,
								cursor: dragNodeId === gn.id ? "grabbing" : "grab",
							}}
							onMouseDown={(e) => handleNodeMouseDown(e, gn.id)}
						>
							{/* Header */}
							<div
								className="h-5 rounded-t flex items-center px-2"
								style={{ backgroundColor: gn.color }}
							>
								<span className="text-[9px] font-bold text-white uppercase tracking-wider truncate">
									{gn.type.replace("_", " ")}
								</span>
							</div>
							{/* Body */}
							<div className="bg-zinc-900 rounded-b px-2 py-1 h-[calc(100%-20px)] flex items-center">
								<span className="text-[11px] text-zinc-300 truncate">{gn.name}</span>
							</div>
							{/* Input ports */}
							{gn.ports.filter((p) => p.type === "input").map((port, pi) => {
								const portPos = getPortPosition(pos, port, gn.ports);
								return (
									<div
										key={port.id}
										className="absolute w-2.5 h-2.5 rounded-full bg-zinc-600 border border-zinc-500 -translate-x-1/2 -translate-y-1/2"
										style={{ left: 0, top: portPos.y - pos.y }}
										title={port.label}
									/>
								);
							})}
							{/* Output ports */}
							{gn.ports.filter((p) => p.type === "output").map((port) => {
								const portPos = getPortPosition(pos, port, gn.ports);
								return (
									<div
										key={port.id}
										className="absolute w-2.5 h-2.5 rounded-full bg-zinc-400 border border-zinc-300 -translate-x-1/2 -translate-y-1/2"
										style={{ left: NODE_W, top: portPos.y - pos.y }}
										title={port.label}
									/>
								);
							})}
						</div>
					);
				})}
			</div>

			{/* Legend */}
			<div className="absolute bottom-2 left-2 flex gap-2 bg-zinc-900/80 rounded px-2 py-1">
				{Object.entries(TYPE_COLORS).map(([type, color]) => (
					<div key={type} className="flex items-center gap-1">
						<div className="w-2 h-2 rounded-sm" style={{ backgroundColor: color }} />
						<span className="text-[9px] text-zinc-500">{type.replace("_", " ")}</span>
					</div>
				))}
			</div>

			{/* Controls hint */}
			<div className="absolute top-2 right-2 text-[9px] text-zinc-600 bg-zinc-900/80 rounded px-2 py-1">
				Alt+Drag = Pan | Drag nodes to reposition
			</div>
		</div>
	);
}
