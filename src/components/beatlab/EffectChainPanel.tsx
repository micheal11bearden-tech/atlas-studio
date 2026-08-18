import { useRef, useState, useLayoutEffect, useCallback } from "react";
import { EFFECT_TYPES, type EffectType, type EffectConfig } from "../../lib/audio/effects";
import { TRACK_LABELS } from "../../lib/audio/drumSynth";
import { EffectModule } from "./EffectModule";

interface Props {
	track: number;
	chain: EffectConfig[];
	onAddEffect: (type: EffectType) => void;
	onRemoveEffect: (index: number) => void;
	onToggleEffect: (index: number) => void;
	onSetParam: (index: number, param: string, value: number) => void;
	onClose: () => void;
}

// Bezier cable path between two points
function cablePath(x1: number, y1: number, x2: number, y2: number): string {
	const cx = (x1 + x2) / 2;
	return `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
}

export function EffectChainPanel({
	track,
	chain,
	onAddEffect,
	onRemoveEffect,
	onToggleEffect,
	onSetParam,
	onClose,
}: Props) {
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const inNodeRef = useRef<HTMLDivElement>(null);
	const outNodeRef = useRef<HTMLDivElement>(null);
	const moduleRefs = useRef<(HTMLDivElement | null)[]>([]);
	const [cables, setCables] = useState<
		{ x1: number; y1: number; x2: number; y2: number; dashed: boolean }[]
	>([]);

	const trackName = TRACK_LABELS[track] ?? `Track ${track + 1}`;

	// Recompute cable positions whenever the chain or refs change
	const recomputeCables = useCallback(() => {
		if (!containerRef.current) return;

		const container = containerRef.current;
		const containerRect = container.getBoundingClientRect();

		// Collect all nodes in order: IN, ...modules, OUT
		const nodes: (HTMLDivElement | null)[] = [
			inNodeRef.current,
			...moduleRefs.current.slice(0, chain.length),
			outNodeRef.current,
		];

		const newCables: typeof cables = [];

		for (let i = 0; i < nodes.length - 1; i++) {
			const a = nodes[i];
			const b = nodes[i + 1];
			if (!a || !b) continue;

			const ra = a.getBoundingClientRect();
			const rb = b.getBoundingClientRect();

			// Right-center of a, left-center of b
			const x1 = ra.right - containerRect.left;
			const y1 = ra.top + ra.height / 2 - containerRect.top;
			const x2 = rb.left - containerRect.left;
			const y2 = rb.top + rb.height / 2 - containerRect.top;

			// Dashed if either connected module is disabled
			let dashed = false;
			// i corresponds to connection from nodes[i] to nodes[i+1]
			// nodes[0] = IN, nodes[1..n] = modules, nodes[n+1] = OUT
			const leftModIdx = i - 1; // index into chain for left module (-1 = IN node)
			const rightModIdx = i; // index into chain for right module (chain.length = OUT)
			if (leftModIdx >= 0 && leftModIdx < chain.length && !chain[leftModIdx].enabled) {
				dashed = true;
			}
			if (rightModIdx >= 0 && rightModIdx < chain.length && !chain[rightModIdx].enabled) {
				dashed = true;
			}

			newCables.push({ x1, y1, x2, y2, dashed });
		}

		setCables(newCables);
	}, [chain]);

	const chainKey = chain.map(c => `${c.type}:${c.enabled}`).join(",");
	useLayoutEffect(() => {
		recomputeCables();
	}, [chainKey, recomputeCables]);

	return (
		<div
			className="relative border-t"
			style={{
				height: 200,
				backgroundColor: "var(--color-panel)",
				borderColor: "var(--color-border)",
			}}
		>
			{/* ── Header ─────────────────────────────────────── */}
			<div
				className="flex items-center gap-3 px-3 py-1.5 border-b"
				style={{ borderColor: "var(--color-border)" }}
			>
				{/* FX Chain label */}
				<span
					className="text-[10px] font-bold uppercase tracking-widest"
					style={{ color: "var(--color-brand)" }}
				>
					FX Chain
				</span>

				{/* Track name */}
				<span
					className="text-[10px] font-semibold uppercase tracking-wider"
					style={{ color: "var(--color-text-muted)" }}
				>
					{trackName}
				</span>

				<div className="flex-1" />

				{/* + Effect dropdown */}
				<div className="relative">
					<button
						onClick={() => setDropdownOpen((v) => !v)}
						className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors hover:border-brand/60"
						style={{
							backgroundColor: "var(--color-card)",
							borderColor: "var(--color-border)",
							color: "var(--color-brand)",
						}}
					>
						<span>+ Effect</span>
						<span style={{ color: "var(--color-text-muted)" }}>▾</span>
					</button>

					{dropdownOpen && (
						<div
							className="absolute right-0 bottom-full mb-1 rounded-lg border overflow-hidden z-50 shadow-xl"
							style={{
								backgroundColor: "var(--color-panel-elevated)",
								borderColor: "var(--color-border)",
								minWidth: 110,
							}}
						>
							{EFFECT_TYPES.map((t) => (
								<button
									key={t}
									onClick={() => {
										onAddEffect(t);
										setDropdownOpen(false);
									}}
									className="w-full text-left px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider hover:bg-brand/10 transition-colors"
									style={{ color: "var(--color-text-secondary)" }}
								>
									{t}
								</button>
							))}
						</div>
					)}
				</div>

				{/* Close */}
				<button
					onClick={onClose}
					className="text-sm leading-none hover:text-text-primary transition-colors"
					style={{ color: "var(--color-text-muted)" }}
					title="Close FX panel"
				>
					×
				</button>
			</div>

			{/* ── Body ───────────────────────────────────────── */}
			<div
				ref={containerRef}
				className="relative flex items-center gap-3 px-3 overflow-x-auto"
				style={{ height: "calc(200px - 34px)" }}
			>
				{chain.length === 0 ? (
					/* Empty state */
					<div
						className="flex items-center justify-center w-full h-full"
					>
						<div
							className="border-dashed border rounded-lg px-6 py-4 text-center"
							style={{
								borderColor: "var(--color-border)",
								color: "var(--color-text-muted)",
							}}
						>
							<p className="text-[10px] font-medium">
								No effects — click + Effect to add
							</p>
						</div>
					</div>
				) : (
					<>
						{/* IN node */}
						<div
							ref={inNodeRef}
							className="flex flex-col items-center gap-1 shrink-0"
						>
							<div
								className="w-4 h-4 rounded-full"
								style={{ backgroundColor: "var(--color-accent)" }}
							/>
							<span
								className="text-[8px] font-bold uppercase tracking-widest"
								style={{ color: "var(--color-accent)" }}
							>
								IN
							</span>
						</div>

						{/* Effect modules */}
						{chain.map((config, i) => (
							<div
								key={i}
								ref={(el) => { moduleRefs.current[i] = el; }}
								className="shrink-0"
							>
								<EffectModule
									config={config}
									index={i}
									onToggle={() => onToggleEffect(i)}
									onRemove={() => onRemoveEffect(i)}
									onSetParam={(param, val) => onSetParam(i, param, val)}
								/>
							</div>
						))}

						{/* OUT node */}
						<div
							ref={outNodeRef}
							className="flex flex-col items-center gap-1 shrink-0"
						>
							<div
								className="w-4 h-4 rounded-full"
								style={{ backgroundColor: "var(--color-brand)" }}
							/>
							<span
								className="text-[8px] font-bold uppercase tracking-widest"
								style={{ color: "var(--color-brand)" }}
							>
								OUT
							</span>
						</div>

						{/* SVG cable overlay */}
						<svg
							className="absolute inset-0 pointer-events-none"
							style={{ width: "100%", height: "100%", overflow: "visible" }}
						>
							{cables.map((c, i) => (
								<path
									key={i}
									d={cablePath(c.x1, c.y1, c.x2, c.y2)}
									fill="none"
									stroke="var(--color-brand)"
									strokeWidth={2}
									strokeOpacity={0.4}
									strokeDasharray={c.dashed ? "4 4" : undefined}
								/>
							))}
						</svg>
					</>
				)}
			</div>
		</div>
	);
}
