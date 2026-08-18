import { useCallback, useState, useEffect, useRef } from "react";
import type { TransitionScene, TransitionNode, ColorLabel } from "../../lib/video/transitions/types";
import {
	createMaskShapeNode,
	createTextMaskNode,
	createParticleEmitterNode,
	createEffectLayerNode,
	createGroupNode,
} from "../../lib/video/transitions/types";
import { removeNode, updateNode, duplicateNode, moveNode, addNode, nextNodeName } from "../../lib/video/transitions/sceneGraph";
import { circlePath } from "../../lib/video/transitions/pathGenerators";

interface TransitionLayerPanelProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSelectNode: (id: string | null) => void;
	onSceneChange: (scene: TransitionScene) => void;
}

interface ContextMenuState {
	nodeId: string;
	x: number;
	y: number;
}

const NODE_ICONS: Record<string, React.ReactNode> = {
	mask_shape: (
		<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
			<path d="M8 1L14.93 5.5V12.5L8 15L1.07 12.5V5.5L8 1Z" />
		</svg>
	),
	text_mask: (
		<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
			<path d="M3 3V5H7V13H9V5H13V3H3Z" />
		</svg>
	),
	particle_emitter: (
		<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
			<circle cx="8" cy="8" r="2" />
			<circle cx="4" cy="4" r="1.2" />
			<circle cx="12" cy="4" r="1.5" />
			<circle cx="3" cy="11" r="1" />
			<circle cx="13" cy="10" r="1.3" />
			<circle cx="8" cy="2" r="0.8" />
		</svg>
	),
	effect_layer: (
		<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
			<circle cx="8" cy="8" r="5.5" />
			<circle cx="8" cy="8" r="2.5" />
		</svg>
	),
	group: (
		<svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
			<rect x="2" y="4" width="5" height="5" rx="0.5" />
			<rect x="9" y="7" width="5" height="5" rx="0.5" />
		</svg>
	),
};

const EyeIcon = ({ visible }: { visible: boolean }) => (
	<svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5">
		{visible ? (
			<>
				<path d="M1 8C2.5 4.5 5 3 8 3C11 3 13.5 4.5 15 8C13.5 11.5 11 13 8 13C5 13 2.5 11.5 1 8Z" />
				<circle cx="8" cy="8" r="2" />
			</>
		) : (
			<>
				<path d="M1 8C2.5 4.5 5 3 8 3C11 3 13.5 4.5 15 8" opacity="0.4" />
				<line x1="2" y1="2" x2="14" y2="14" />
			</>
		)}
	</svg>
);

const LockIcon = ({ locked }: { locked: boolean }) => (
	<svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5">
		{locked ? (
			<>
				<rect x="3" y="7" width="10" height="7" rx="1" fill="currentColor" />
				<path d="M5 7V5C5 3.34 6.34 2 8 2C9.66 2 11 3.34 11 5V7" />
			</>
		) : (
			<>
				<rect x="3" y="7" width="10" height="7" rx="1" />
				<path d="M5 7V5C5 3.34 6.34 2 8 2C9.66 2 11 3.34 11 5" />
			</>
		)}
	</svg>
);

const GripIcon = () => (
	<svg viewBox="0 0 8 14" className="w-2 h-3.5 text-zinc-600 group-hover:text-zinc-400 cursor-grab" fill="currentColor">
		<circle cx="2.5" cy="2" r="1" />
		<circle cx="5.5" cy="2" r="1" />
		<circle cx="2.5" cy="5.5" r="1" />
		<circle cx="5.5" cy="5.5" r="1" />
		<circle cx="2.5" cy="9" r="1" />
		<circle cx="5.5" cy="9" r="1" />
		<circle cx="2.5" cy="12.5" r="1" />
		<circle cx="5.5" cy="12.5" r="1" />
	</svg>
);

const ChevronIcon = ({ expanded }: { expanded: boolean }) => (
	<svg
		viewBox="0 0 16 16"
		className={`w-3 h-3 transition-transform ${expanded ? "rotate-90" : ""}`}
		fill="currentColor"
	>
		<path d="M6 4L10 8L6 12Z" />
	</svg>
);

type AddLayerType = "shape" | "text" | "particle" | "effect" | "group";

export function TransitionLayerPanel({
	scene,
	selectedNodeId,
	onSelectNode,
	onSceneChange,
}: TransitionLayerPanelProps) {
	const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
	const [editName, setEditName] = useState("");
	const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
	const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
	const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
	const [showAddMenu, setShowAddMenu] = useState(false);
	const [soloNodeId, setSoloNodeId] = useState<string | null>(null);
	const [_colorMenuNodeId, _setColorMenuNodeId] = useState<string | null>(null);
	const dragNodeIdRef = useRef<string | null>(null);
	const editInputRef = useRef<HTMLInputElement>(null);
	const contextMenuRef = useRef<HTMLDivElement>(null);
	const addMenuRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (editingNodeId && editInputRef.current) {
			editInputRef.current.focus();
			editInputRef.current.select();
		}
	}, [editingNodeId]);

	useEffect(() => {
		if (!contextMenu && !showAddMenu) return;
		const handleClick = (e: MouseEvent) => {
			if (contextMenu && contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
				setContextMenu(null);
			}
			if (showAddMenu && addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
				setShowAddMenu(false);
			}
		};
		window.addEventListener("mousedown", handleClick);
		return () => window.removeEventListener("mousedown", handleClick);
	}, [contextMenu, showAddMenu]);

	const handleToggleVisibility = useCallback((nodeId: string, visible: boolean) => {
		onSceneChange(updateNode(scene, nodeId, { visible: !visible }));
	}, [scene, onSceneChange]);

	const handleToggleLock = useCallback((nodeId: string, locked: boolean) => {
		onSceneChange(updateNode(scene, nodeId, { locked: !locked }));
	}, [scene, onSceneChange]);

	const handleDelete = useCallback((nodeId: string) => {
		onSceneChange(removeNode(scene, nodeId));
		if (selectedNodeId === nodeId) onSelectNode(null);
	}, [scene, onSceneChange, selectedNodeId, onSelectNode]);

	const handleDuplicate = useCallback((nodeId: string) => {
		onSceneChange(duplicateNode(scene, nodeId));
	}, [scene, onSceneChange]);

	const startRename = useCallback((nodeId: string, currentName: string) => {
		setEditingNodeId(nodeId);
		setEditName(currentName);
		setContextMenu(null);
	}, []);

	const commitRename = useCallback(() => {
		if (editingNodeId && editName.trim()) {
			onSceneChange(updateNode(scene, editingNodeId, { name: editName.trim() }));
		}
		setEditingNodeId(null);
	}, [editingNodeId, editName, scene, onSceneChange]);

	const toggleCollapse = useCallback((nodeId: string) => {
		setCollapsedGroups((prev) => {
			const next = new Set(prev);
			if (next.has(nodeId)) next.delete(nodeId);
			else next.add(nodeId);
			return next;
		});
	}, []);

	const handleContextMenu = useCallback((e: React.MouseEvent, nodeId: string) => {
		e.preventDefault();
		setContextMenu({ nodeId, x: e.clientX, y: e.clientY });
	}, []);

	const handleDragStart = useCallback((nodeId: string) => {
		dragNodeIdRef.current = nodeId;
	}, []);

	const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
		e.preventDefault();
		setDragOverIndex(index);
	}, []);

	const handleDrop = useCallback((dropIndex: number) => {
		const nodeId = dragNodeIdRef.current;
		if (nodeId) {
			onSceneChange(moveNode(scene, nodeId, dropIndex));
		}
		dragNodeIdRef.current = null;
		setDragOverIndex(null);
	}, [scene, onSceneChange]);

	const handleDragEnd = useCallback(() => {
		dragNodeIdRef.current = null;
		setDragOverIndex(null);
	}, []);

	const handleAddLayer = useCallback((type: AddLayerType) => {
		setShowAddMenu(false);
		let updated: TransitionScene;
		switch (type) {
			case "shape": {
				const node = createMaskShapeNode(
					circlePath(960, 540, 100),
					nextNodeName(scene, "Circle"),
				);
				updated = addNode(scene, node);
				onSelectNode(node.id);
				break;
			}
			case "text": {
				const node = createTextMaskNode("Text", nextNodeName(scene, "Text"));
				updated = addNode(scene, node);
				onSelectNode(node.id);
				break;
			}
			case "particle": {
				const node = createParticleEmitterNode("point", "", nextNodeName(scene, "Particles"));
				updated = addNode(scene, node);
				onSelectNode(node.id);
				break;
			}
			case "effect": {
				const node = createEffectLayerNode("blur", nextNodeName(scene, "Effect"));
				updated = addNode(scene, node);
				onSelectNode(node.id);
				break;
			}
			case "group": {
				const node = createGroupNode(nextNodeName(scene, "Group"));
				updated = addNode(scene, node);
				onSelectNode(node.id);
				break;
			}
		}
		onSceneChange(updated!);
	}, [scene, onSceneChange, onSelectNode]);

	const COLOR_LABEL_CLASSES: Record<string, string> = {
		none: "border-transparent",
		red: "border-red-500",
		orange: "border-orange-500",
		yellow: "border-yellow-500",
		green: "border-green-500",
		blue: "border-blue-500",
		purple: "border-purple-500",
		pink: "border-pink-500",
	};

	function renderNode(node: TransitionNode, index: number, depth = 0) {
		const isSelected = node.id === selectedNodeId;
		const isEditing = node.id === editingNodeId;
		const isSolo = soloNodeId === node.id;
		const isMutedBySolo = soloNodeId !== null && soloNodeId !== node.id;
		const hasChildren = (node.type === "group" || node.type === "mask_shape") &&
			"children" in node && Array.isArray(node.children) && node.children.length > 0;
		const isCollapsed = collapsedGroups.has(node.id);
		const colorLabel = node.colorLabel ?? "none";
		const borderColor = isSelected ? "border-blue-500" : COLOR_LABEL_CLASSES[colorLabel] ?? "border-transparent";

		return (
			<div key={node.id}>
				<div
					className={`group flex items-center gap-1 px-1 py-1.5 text-xs cursor-pointer border-l-2 transition-colors ${
						isSelected
							? `bg-zinc-800 text-white ${borderColor}`
							: `${isMutedBySolo ? "text-zinc-600 opacity-50" : "text-zinc-400"} ${borderColor} hover:bg-zinc-800/50`
					} ${isSolo ? "ring-1 ring-amber-500/50" : ""} ${dragOverIndex === index ? "border-t-2 border-t-blue-400" : ""}`}
					style={{ paddingLeft: `${depth * 14 + 4}px` }}
					onClick={() => onSelectNode(node.id)}
					onContextMenu={(e) => handleContextMenu(e, node.id)}
					draggable
					onDragStart={() => handleDragStart(node.id)}
					onDragOver={(e) => handleDragOver(e, index)}
					onDrop={() => handleDrop(index)}
					onDragEnd={handleDragEnd}
				>
					<span className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
						<GripIcon />
					</span>

					{hasChildren ? (
						<button
							onClick={(e) => { e.stopPropagation(); toggleCollapse(node.id); }}
							className="flex-shrink-0 text-zinc-500 hover:text-zinc-300"
						>
							<ChevronIcon expanded={!isCollapsed} />
						</button>
					) : (
						<span className="w-3 flex-shrink-0" />
					)}

					<span className="flex-shrink-0 text-zinc-500">
						{NODE_ICONS[node.type] ?? "?"}
					</span>

					{isEditing ? (
						<input
							ref={editInputRef}
							value={editName}
							onChange={(e) => setEditName(e.target.value)}
							onBlur={commitRename}
							onKeyDown={(e) => {
								if (e.key === "Enter") commitRename();
								if (e.key === "Escape") setEditingNodeId(null);
							}}
							className="flex-1 min-w-0 bg-zinc-700 border border-zinc-600 rounded px-1 py-0 text-xs text-white outline-none"
							onClick={(e) => e.stopPropagation()}
						/>
					) : (
						<span
							className="flex-1 truncate"
							onDoubleClick={(e) => { e.stopPropagation(); startRename(node.id, node.name); }}
						>
							{node.name}
						</span>
					)}

					<button
						onClick={(e) => { e.stopPropagation(); handleToggleVisibility(node.id, node.visible); }}
						className={`flex-shrink-0 w-5 h-5 flex items-center justify-center rounded hover:bg-zinc-700 ${
							node.visible ? "text-zinc-400" : "text-zinc-600"
						}`}
					>
						<EyeIcon visible={node.visible} />
					</button>
					<button
						onClick={(e) => { e.stopPropagation(); handleToggleLock(node.id, node.locked); }}
						className={`flex-shrink-0 w-5 h-5 flex items-center justify-center rounded hover:bg-zinc-700 ${
							node.locked ? "text-amber-400" : "text-zinc-600"
						}`}
					>
						<LockIcon locked={node.locked} />
					</button>
				</div>
				{hasChildren && !isCollapsed &&
					(node as { children: TransitionNode[] }).children.map((child, ci) =>
						renderNode(child, index + ci + 1, depth + 1)
					)
				}
			</div>
		);
	}

	return (
		<div className="w-56 border-r border-zinc-800 flex flex-col">
			<div className="flex items-center justify-between px-3 py-2 border-b border-zinc-800">
				<span className="text-xs font-medium uppercase tracking-wider text-zinc-400">Layers</span>
				<div className="relative">
					<button
						onClick={() => setShowAddMenu(!showAddMenu)}
						className="w-5 h-5 flex items-center justify-center text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 rounded text-sm"
						title="Add Layer"
					>
						+
					</button>
					{showAddMenu && (
						<div
							ref={addMenuRef}
							className="absolute right-0 top-full mt-1 z-50 bg-zinc-800 border border-zinc-700 rounded shadow-xl py-1 min-w-[140px]"
						>
							{([
								["shape", "Shape Mask", NODE_ICONS.mask_shape],
								["text", "Text Mask", NODE_ICONS.text_mask],
								["particle", "Particles", NODE_ICONS.particle_emitter],
								["effect", "Effect", NODE_ICONS.effect_layer],
								["group", "Group", NODE_ICONS.group],
							] as [AddLayerType, string, React.ReactNode][]).map(([type, label, icon]) => (
								<button
									key={type}
									onClick={() => handleAddLayer(type)}
									className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
								>
									<span className="text-zinc-500">{icon}</span>
									{label}
								</button>
							))}
						</div>
					)}
				</div>
			</div>
			<div className="flex-1 overflow-y-auto">
				{scene.nodes.length === 0 ? (
					<p className="text-xs text-zinc-600 px-3 py-4 text-center">
						No layers yet. Use the drawing tools or click + to add layers.
					</p>
				) : (
					scene.nodes.map((node, i) => renderNode(node, i))
				)}
			</div>

			{selectedNodeId && (
				<div className="flex border-t border-zinc-800 p-2 gap-1">
					<button
						onClick={() => handleDuplicate(selectedNodeId)}
						className="flex-1 text-xs py-1 bg-zinc-800 hover:bg-zinc-700 rounded"
					>
						Duplicate
					</button>
					<button
						onClick={() => handleDelete(selectedNodeId)}
						className="flex-1 text-xs py-1 bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded"
					>
						Delete
					</button>
				</div>
			)}

			{contextMenu && (
				<div
					ref={contextMenuRef}
					className="fixed z-50 bg-zinc-800 border border-zinc-700 rounded shadow-xl py-1 min-w-[150px]"
					style={{ left: contextMenu.x, top: contextMenu.y }}
				>
					<button
						onClick={() => {
							const node = scene.nodes.find((n) => n.id === contextMenu.nodeId) ??
								scene.nodes.flatMap((n) => "children" in n ? (n as { children: TransitionNode[] }).children : [])
									.find((n) => n.id === contextMenu.nodeId);
							if (node) startRename(node.id, node.name);
						}}
						className="w-full text-left px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
					>
						Rename
					</button>
					<button
						onClick={() => { handleDuplicate(contextMenu.nodeId); setContextMenu(null); }}
						className="w-full text-left px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
					>
						Duplicate
					</button>
					<button
						onClick={() => {
							const node = scene.nodes.find((n) => n.id === contextMenu.nodeId);
							if (node) {
								handleToggleLock(node.id, node.locked);
							}
							setContextMenu(null);
						}}
						className="w-full text-left px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
					>
						{scene.nodes.find((n) => n.id === contextMenu.nodeId)?.locked ? "Unlock" : "Lock"}
					</button>
					<button
						onClick={() => {
							setSoloNodeId(soloNodeId === contextMenu.nodeId ? null : contextMenu.nodeId);
							setContextMenu(null);
						}}
						className="w-full text-left px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
					>
						{soloNodeId === contextMenu.nodeId ? "Unsolo" : "Solo"}
					</button>
					<div className="border-t border-zinc-700 my-1" />
					<div className="px-3 py-1.5">
						<span className="text-[10px] text-zinc-500 uppercase">Color Label</span>
						<div className="flex gap-1 mt-1">
							{(["none", "red", "orange", "yellow", "green", "blue", "purple", "pink"] as ColorLabel[]).map((color) => (
								<button
									key={color}
									onClick={() => {
										onSceneChange(updateNode(scene, contextMenu.nodeId, { colorLabel: color }));
										setContextMenu(null);
									}}
									className={`w-4 h-4 rounded-full border border-zinc-600 ${
										color === "none" ? "bg-zinc-700" :
										color === "red" ? "bg-red-500" :
										color === "orange" ? "bg-orange-500" :
										color === "yellow" ? "bg-yellow-500" :
										color === "green" ? "bg-green-500" :
										color === "blue" ? "bg-blue-500" :
										color === "purple" ? "bg-purple-500" :
										"bg-pink-500"
									}`}
									title={color}
								/>
							))}
						</div>
					</div>
					<div className="border-t border-zinc-700 my-1" />
					<button
						onClick={() => { handleDelete(contextMenu.nodeId); setContextMenu(null); }}
						className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-zinc-700"
					>
						Delete
					</button>
				</div>
			)}
		</div>
	);
}
