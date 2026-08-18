import { useState, useCallback, useMemo } from "react";

// ── Types ──────────────────────────────────────────────────

export type SectionType = "intro" | "verse" | "chorus" | "bridge" | "drop" | "outro" | "break";

export interface ArrangementBlock {
	id: string;
	patternId: string;
	patternName: string;
	bars: number;
	section?: string;
	sectionType?: SectionType;
}

export const SECTION_COLORS: Record<SectionType, { bg: string; border: string; label: string }> = {
	intro:  { bg: "rgba(100,180,255,0.15)", border: "rgba(100,180,255,0.45)", label: "#64b4ff" },
	verse:  { bg: "rgba(138,100,220,0.15)", border: "rgba(138,100,220,0.45)", label: "#8a64dc" },
	chorus: { bg: "rgba(244,208,138,0.15)", border: "rgba(244,208,138,0.45)", label: "#f4d08a" },
	bridge: { bg: "rgba(72,199,142,0.15)",  border: "rgba(72,199,142,0.45)",  label: "#48c78e" },
	drop:   { bg: "rgba(255,80,80,0.15)",   border: "rgba(255,80,80,0.45)",   label: "#ff5050" },
	outro:  { bg: "rgba(160,160,180,0.15)", border: "rgba(160,160,180,0.45)", label: "#a0a0b4" },
	break:  { bg: "rgba(255,167,38,0.15)",  border: "rgba(255,167,38,0.45)",  label: "#ffa726" },
};

export const SECTION_TYPES: SectionType[] = ["intro", "verse", "chorus", "bridge", "drop", "outro", "break"];

let blockCounter = 1;

function makeBlockId(): string {
	return `blk-${Date.now()}-${blockCounter++}`;
}

// ── Hook ───────────────────────────────────────────────────

export function useArrangement() {
	const [blocks, setBlocks] = useState<ArrangementBlock[]>([]);
	const [playbackIndex, setPlaybackIndex] = useState(-1);
	const [isArranging, setIsArranging] = useState(false);

	const totalBars = useMemo(
		() => blocks.reduce((sum, b) => sum + b.bars, 0),
		[blocks],
	);

	// ── Callbacks ──────────────────────────────────────────

	const addBlock = useCallback((
		patternId: string,
		patternName: string,
		bars = 4,
		section?: string,
		sectionType?: SectionType,
	) => {
		const block: ArrangementBlock = {
			id: makeBlockId(),
			patternId,
			patternName,
			bars: Math.max(1, Math.min(64, bars)),
			section,
			sectionType,
		};
		setBlocks((prev) => [...prev, block]);
	}, []);

	const removeBlock = useCallback((blockId: string) => {
		setBlocks((prev) => prev.filter((b) => b.id !== blockId));
	}, []);

	const moveBlock = useCallback((fromIndex: number, toIndex: number) => {
		setBlocks((prev) => {
			if (
				fromIndex < 0 ||
				fromIndex >= prev.length ||
				toIndex < 0 ||
				toIndex >= prev.length ||
				fromIndex === toIndex
			) {
				return prev;
			}
			const next = [...prev];
			const [item] = next.splice(fromIndex, 1);
			next.splice(toIndex, 0, item);
			return next;
		});
	}, []);

	const setBlockBars = useCallback((blockId: string, bars: number) => {
		const clamped = Math.max(1, Math.min(64, bars));
		setBlocks((prev) =>
			prev.map((b) => (b.id === blockId ? { ...b, bars: clamped } : b)),
		);
	}, []);

	const setBlockSection = useCallback((blockId: string, section: string, sectionType: SectionType) => {
		setBlocks((prev) =>
			prev.map((b) => (b.id === blockId ? { ...b, section, sectionType } : b)),
		);
	}, []);

	const duplicateBlock = useCallback((blockId: string) => {
		setBlocks((prev) => {
			const idx = prev.findIndex((b) => b.id === blockId);
			if (idx === -1) return prev;
			const src = prev[idx];
			const copy: ArrangementBlock = { ...src, id: makeBlockId() };
			const next = [...prev];
			next.splice(idx + 1, 0, copy);
			return next;
		});
	}, []);

	const clearArrangement = useCallback(() => {
		setBlocks([]);
	}, []);

	const setBlocks_ = useCallback((newBlocks: ArrangementBlock[]) => {
		setBlocks(newBlocks);
	}, []);

	const toggleArranging = useCallback(() => {
		setIsArranging((v) => !v);
	}, []);

	const setArranging = useCallback((val: boolean) => {
		setIsArranging(val);
	}, []);

	return {
		blocks,
		playbackIndex,
		isArranging,
		totalBars,
		addBlock,
		removeBlock,
		moveBlock,
		setBlockBars,
		setBlockSection,
		duplicateBlock,
		clearArrangement,
		setBlocks: setBlocks_,
		setPlaybackIndex,
		toggleArranging,
		setArranging,
	};
}
