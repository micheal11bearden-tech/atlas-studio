import { useState, useCallback, useRef } from "react";
import type { ArrangementBlock, SectionType } from "../../hooks/useArrangement";
import { SECTION_COLORS, SECTION_TYPES } from "../../hooks/useArrangement";
import type { Scene } from "../../lib/beatlab/scenes";

// ── Fallback colors (when no section type is set) ─────────

const PATTERN_COLORS = [
	{ bg: "rgba(244,208,138,0.15)", border: "rgba(244,208,138,0.40)" },
	{ bg: "rgba(0,120,212,0.15)",   border: "rgba(0,120,212,0.40)" },
	{ bg: "rgba(138,100,220,0.15)", border: "rgba(138,100,220,0.40)" },
	{ bg: "rgba(72,199,142,0.15)",  border: "rgba(72,199,142,0.40)" },
	{ bg: "rgba(220,80,80,0.15)",   border: "rgba(220,80,80,0.40)" },
	{ bg: "rgba(255,167,38,0.15)",  border: "rgba(255,167,38,0.40)" },
];

// ── Props ──────────────────────────────────────────────────

interface Props {
	blocks: ArrangementBlock[];
	scenes: Scene[];
	playbackIndex: number;
	totalBars: number;
	onAddBlock: (sceneId: string, sceneName: string, bars?: number, section?: string, sectionType?: SectionType) => void;
	onRemoveBlock: (blockId: string) => void;
	onDuplicateBlock: (blockId: string) => void;
	onSetBlockBars: (blockId: string, bars: number) => void;
	onSetBlockSection?: (blockId: string, section: string, sectionType: SectionType) => void;
	onMoveBlock?: (fromIndex: number, toIndex: number) => void;
	onClearArrangement?: () => void;
	onPlayArrangement?: () => void;
	playing?: boolean;
}

// ── Component ──────────────────────────────────────────────

export function ArrangementView({
	blocks,
	scenes,
	playbackIndex,
	totalBars,
	onAddBlock,
	onRemoveBlock,
	onDuplicateBlock,
	onSetBlockBars,
	onSetBlockSection,
	onMoveBlock,
	onClearArrangement,
	onPlayArrangement,
	playing,
}: Props) {
	const [hoveredId, setHoveredId] = useState<string | null>(null);
	const [dragIndex, setDragIndex] = useState<number | null>(null);
	const [dropTarget, setDropTarget] = useState<number | null>(null);
	const containerRef = useRef<HTMLDivElement>(null);

	const patternColorMap: Record<string, number> = {};
	let colorIdx = 0;
	for (const block of blocks) {
		if (!(block.patternId in patternColorMap)) {
			patternColorMap[block.patternId] = colorIdx % PATTERN_COLORS.length;
			colorIdx++;
		}
	}

	function getBlockColor(block: ArrangementBlock, idx: number) {
		if (block.sectionType && SECTION_COLORS[block.sectionType]) {
			return SECTION_COLORS[block.sectionType];
		}
		const ci = patternColorMap[block.patternId] ?? idx % PATTERN_COLORS.length;
		return { ...PATTERN_COLORS[ci], label: "var(--color-text-secondary)" };
	}

	// ── Drag handlers ─────────────────────────────────────

	const handleDragStart = useCallback((idx: number) => {
		setDragIndex(idx);
	}, []);

	const handleDragOver = useCallback((e: React.DragEvent, idx: number) => {
		e.preventDefault();
		setDropTarget(idx);
	}, []);

	const handleDrop = useCallback((idx: number) => {
		if (dragIndex !== null && dragIndex !== idx && onMoveBlock) {
			onMoveBlock(dragIndex, idx);
		}
		setDragIndex(null);
		setDropTarget(null);
	}, [dragIndex, onMoveBlock]);

	const handleDragEnd = useCallback(() => {
		setDragIndex(null);
		setDropTarget(null);
	}, []);

	return (
		<div
			className="flex flex-col"
			style={{
				height: "100%",
				background: "var(--color-panel)",
			}}
		>
			{/* Header */}
			<div
				className="flex items-center gap-3 px-3 py-1.5 border-b shrink-0"
				style={{ borderColor: "var(--color-border)" }}
			>
				<span
					className="text-[10px] font-semibold uppercase tracking-widest"
					style={{ color: "var(--color-accent-soft)" }}
				>
					Arrangement
				</span>
				<span className="text-[9px]" style={{ color: "var(--color-text-muted)" }}>
					{totalBars} bar{totalBars !== 1 ? "s" : ""}
					{" · "}
					{blocks.length} block{blocks.length !== 1 ? "s" : ""}
				</span>

				<div className="w-px h-3.5" style={{ background: "var(--color-border)" }} />

				{/* Per-scene add buttons */}
				<div className="flex items-center gap-1 flex-wrap">
					{scenes.map((scene, i) => {
						const ci = patternColorMap[scene.id] ?? i % PATTERN_COLORS.length;
						const c = PATTERN_COLORS[ci];
						return (
							<button
								key={scene.id}
								onClick={() => onAddBlock(scene.id, scene.name)}
								className="px-2 py-0.5 rounded text-[9px] font-semibold transition-all hover:brightness-125 active:scale-95"
								style={{
									background: c.bg,
									border: `1px solid ${c.border}`,
									color: "var(--color-text-secondary)",
								}}
								title={`Add ${scene.name} to arrangement`}
							>
								+ {scene.name}
							</button>
						);
					})}
				</div>

				<div className="flex-1" />

				{/* Play arrangement */}
				{blocks.length > 0 && onPlayArrangement && (
					<button
						onClick={onPlayArrangement}
						className={`text-[9px] font-semibold px-2 py-0.5 rounded transition-colors ${
							playing
								? "bg-red-500/80 hover:bg-red-500 text-white"
								: "bg-accent/80 hover:bg-accent text-white"
						}`}
						title={playing ? "Stop arrangement" : "Play arrangement"}
					>
						{playing ? "■ Stop" : "▶ Play"}
					</button>
				)}

				{/* Clear all */}
				{blocks.length > 0 && onClearArrangement && (
					<button
						onClick={onClearArrangement}
						className="text-[9px] font-medium px-1.5 py-0.5 rounded transition-colors"
						style={{ color: "var(--color-text-muted)", background: "var(--color-card)" }}
						title="Clear arrangement"
					>
						Clear
					</button>
				)}
			</div>

			{/* Block strip */}
			<div
				ref={containerRef}
				className="flex items-stretch gap-1 px-3 overflow-x-auto flex-1"
				style={{ paddingTop: 8, paddingBottom: 8 }}
			>
				{blocks.length === 0 ? (
					<div
						className="flex-1 flex items-center justify-center rounded-lg border-dashed border-2 text-[9px]"
						style={{
							borderColor: "var(--color-border)",
							color: "var(--color-text-tertiary)",
						}}
					>
						Add scenes above to build your arrangement
					</div>
				) : (
					blocks.map((block, idx) => {
						const c = getBlockColor(block, idx);
						const isPlaying = idx === playbackIndex;
						const isHovered = hoveredId === block.id;
						const isDragTarget = dropTarget === idx && dragIndex !== idx;
						const minWidth = Math.max(block.bars * 40, 60);

						return (
							<div
								key={block.id}
								draggable={!!onMoveBlock}
								onDragStart={() => handleDragStart(idx)}
								onDragOver={(e) => handleDragOver(e, idx)}
								onDrop={() => handleDrop(idx)}
								onDragEnd={handleDragEnd}
								className="relative rounded-md flex flex-col items-center justify-center shrink-0 transition-all duration-100"
								style={{
									minWidth,
									background: c.bg,
									border: `1px solid ${isDragTarget ? "var(--color-accent)" : isPlaying ? "var(--color-accent)" : c.border}`,
									boxShadow: isPlaying ? "0 0 6px rgba(0,120,212,0.5)" : isDragTarget ? "0 0 4px rgba(0,120,212,0.3)" : undefined,
									opacity: dragIndex === idx ? 0.5 : 1,
									cursor: onMoveBlock ? "grab" : "default",
								}}
								onMouseEnter={() => setHoveredId(block.id)}
								onMouseLeave={() => setHoveredId(null)}
							>
								{/* Section label */}
								{block.section && (
									<span
										className="absolute top-0.5 left-1 text-[7px] font-bold uppercase tracking-wider"
										style={{ color: "label" in c ? c.label : "var(--color-text-muted)" }}
									>
										{block.section}
									</span>
								)}

								{/* Block content */}
								<span
									className="font-semibold leading-tight truncate px-1 text-center"
									style={{
										fontSize: 10,
										color: "var(--color-text-primary)",
										maxWidth: minWidth - 8,
										marginTop: block.section ? 8 : 0,
									}}
								>
									{block.patternName}
								</span>
								<span
									className="leading-none"
									style={{ fontSize: 8, color: "var(--color-text-muted)" }}
								>
									{block.bars} bar{block.bars !== 1 ? "s" : ""}
								</span>

								{/* Hover actions */}
								{isHovered && (
									<div
										className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 rounded-md"
										style={{ background: "rgba(0,0,0,0.55)" }}
									>
										{/* Section type selector */}
										{onSetBlockSection && (
											<select
												className="bg-card text-[8px] font-semibold rounded px-1 py-0.5 border border-border outline-none"
												style={{ color: "var(--color-text-primary)" }}
												value={block.sectionType ?? ""}
												onChange={(e) => {
													const type = e.target.value as SectionType;
													onSetBlockSection(block.id, type, type);
												}}
												onClick={(e) => e.stopPropagation()}
											>
												<option value="">No section</option>
												{SECTION_TYPES.map((st) => (
													<option key={st} value={st}>{st}</option>
												))}
											</select>
										)}

										{/* Bar controls */}
										<div className="flex items-center gap-1">
											<button
												className="w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center transition-colors hover:brightness-125"
												style={{
													background: "var(--color-card)",
													color: "var(--color-text-primary)",
												}}
												onClick={() => onSetBlockBars(block.id, block.bars - 1)}
												title="Decrease bars"
											>
												-
											</button>
											<span
												className="text-[9px] font-semibold"
												style={{ color: "var(--color-text-primary)", minWidth: 20, textAlign: "center" }}
											>
												{block.bars}b
											</span>
											<button
												className="w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center transition-colors hover:brightness-125"
												style={{
													background: "var(--color-card)",
													color: "var(--color-text-primary)",
												}}
												onClick={() => onSetBlockBars(block.id, block.bars + 1)}
												title="Increase bars"
											>
												+
											</button>
										</div>

										{/* Duplicate + Remove */}
										<div className="flex items-center gap-1">
											<button
												className="px-1 h-4 rounded text-[8px] font-semibold transition-colors hover:brightness-125"
												style={{
													background: "var(--color-card)",
													color: "var(--color-accent-soft)",
												}}
												onClick={() => onDuplicateBlock(block.id)}
												title="Duplicate block"
											>
												Dup
											</button>
											<button
												className="px-1 h-4 rounded text-[8px] font-semibold transition-colors hover:brightness-125"
												style={{
													background: "var(--color-card)",
													color: "#f87171",
												}}
												onClick={() => onRemoveBlock(block.id)}
												title="Remove block"
											>
												x
											</button>
										</div>
									</div>
								)}
							</div>
						);
					})
				)}
			</div>
		</div>
	);
}
