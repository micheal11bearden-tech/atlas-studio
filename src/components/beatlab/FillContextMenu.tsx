import { useEffect, useRef, useState } from "react";
import type { FillConfig, HumanizeConfig, VariationConfig } from "../../lib/beatlab/fillGenerator";

interface Props {
	x: number;
	y: number;
	trackId: string;
	trackName: string;
	onClose: () => void;
	onGenerateFill: (trackId: string, config: FillConfig) => void;
	onHumanize: (trackId: string, config: HumanizeConfig) => void;
	onVariation: (trackId: string, config: VariationConfig) => void;
}

const FILL_ITEMS: { label: string; type: FillConfig["type"] }[] = [
	{ label: "Snare Roll", type: "snareRoll" },
	{ label: "Tom Cascade", type: "tomCascade" },
	{ label: "Buildup", type: "buildup" },
	{ label: "Breakdown", type: "breakdown" },
	{ label: "Stutter Kick", type: "stutterKick" },
];

const VARIATION_ITEMS: { label: string; type: VariationConfig["type"]; extra?: Partial<VariationConfig> }[] = [
	{ label: "Halftime", type: "halftime" },
	{ label: "Double-time", type: "doubletime" },
	{ label: "Ghost Notes", type: "ghostNotes", extra: { density: 50 } },
	{ label: "Strip Down", type: "stripDown", extra: { density: 50 } },
	{ label: "Invert", type: "invert" },
	{ label: "Shift +1", type: "shift", extra: { shiftAmount: 1 } },
	{ label: "Accent", type: "accent" },
];

export function FillContextMenu({
	x,
	y,
	trackId,
	trackName,
	onClose,
	onGenerateFill,
	onHumanize,
	onVariation,
}: Props) {
	const menuRef = useRef<HTMLDivElement>(null);
	const [openSub, setOpenSub] = useState<"fill" | "variation" | null>(null);

	// Close on outside click
	useEffect(() => {
		const handler = (e: MouseEvent) => {
			if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
				onClose();
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [onClose]);

	// Close on Escape
	useEffect(() => {
		const handler = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("keydown", handler);
		return () => document.removeEventListener("keydown", handler);
	}, [onClose]);

	const handleFill = (type: FillConfig["type"]) => {
		onGenerateFill(trackId, { type, length: 1, intensity: 80, target: "selected" });
		onClose();
	};

	const handleHumanize = () => {
		onHumanize(trackId, { timingJitter: 30, velocityJitter: 25, driftBias: 0 });
		onClose();
	};

	const handleVariation = (type: VariationConfig["type"], extra?: Partial<VariationConfig>) => {
		onVariation(trackId, { type, ...extra });
		onClose();
	};

	return (
		<div
			ref={menuRef}
			className="fixed z-50"
			style={{ left: x, top: y }}
		>
			{/* Main menu */}
			<div className="bg-card border border-border rounded shadow-lg py-1 text-xs min-w-[160px]">
				{/* Track name header */}
				<div className="px-3 py-1 text-[10px] text-text-muted/60 border-b border-border/50 mb-1 uppercase tracking-wider truncate">
					{trackName || "Track"}
				</div>

				{/* Generate Fill ▸ */}
				<div
					className="relative"
					onMouseEnter={() => setOpenSub("fill")}
					onMouseLeave={() => setOpenSub(null)}
				>
					<div className="flex items-center justify-between px-3 py-1.5 hover:bg-border cursor-pointer select-none">
						<span>Generate Fill</span>
						<span className="ml-4 text-text-muted/60">▸</span>
					</div>

					{openSub === "fill" && (
						<div
							className="absolute left-full top-0 bg-card border border-border rounded shadow-lg py-1 min-w-[140px]"
							onMouseEnter={() => setOpenSub("fill")}
						>
							{FILL_ITEMS.map((item) => (
								<div
									key={item.type}
									className="px-3 py-1.5 hover:bg-border cursor-pointer select-none"
									onMouseDown={(e) => {
										e.preventDefault();
										handleFill(item.type);
									}}
								>
									{item.label}
								</div>
							))}
						</div>
					)}
				</div>

				{/* Humanize — direct action */}
				<div
					className="px-3 py-1.5 hover:bg-border cursor-pointer select-none"
					onMouseDown={(e) => {
						e.preventDefault();
						handleHumanize();
					}}
				>
					Humanize
				</div>

				{/* Create Variation ▸ */}
				<div
					className="relative"
					onMouseEnter={() => setOpenSub("variation")}
					onMouseLeave={() => setOpenSub(null)}
				>
					<div className="flex items-center justify-between px-3 py-1.5 hover:bg-border cursor-pointer select-none">
						<span>Create Variation</span>
						<span className="ml-4 text-text-muted/60">▸</span>
					</div>

					{openSub === "variation" && (
						<div
							className="absolute left-full top-0 bg-card border border-border rounded shadow-lg py-1 min-w-[140px]"
							onMouseEnter={() => setOpenSub("variation")}
						>
							{VARIATION_ITEMS.map((item) => (
								<div
									key={item.type}
									className="px-3 py-1.5 hover:bg-border cursor-pointer select-none"
									onMouseDown={(e) => {
										e.preventDefault();
										handleVariation(item.type, item.extra);
									}}
								>
									{item.label}
								</div>
							))}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
