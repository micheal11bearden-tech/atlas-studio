import { useRef, useCallback, useEffect, useState, type ReactNode } from "react";

interface Props {
	direction: "horizontal" | "vertical";
	initialSize: number;
	minSize: number;
	maxSize: number;
	storageKey?: string;
	side: "first" | "second";
	first: ReactNode;
	second: ReactNode;
	collapsed?: boolean;
	onCollapse?: (collapsed: boolean) => void;
	collapseThreshold?: number;
	className?: string;
}

export function ResizableSplit({
	direction,
	initialSize,
	minSize,
	maxSize,
	storageKey,
	side,
	first,
	second,
	collapsed = false,
	onCollapse,
	collapseThreshold = 0,
	className = "",
}: Props) {
	const [size, setSize] = useState(() => {
		if (storageKey) {
			const saved = localStorage.getItem(`beatlab-split-${storageKey}`);
			if (saved) return Math.max(minSize, Math.min(maxSize, Number(saved)));
		}
		return initialSize;
	});
	const dragging = useRef(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const startPos = useRef(0);
	const startSize = useRef(0);

	useEffect(() => {
		if (storageKey) {
			localStorage.setItem(`beatlab-split-${storageKey}`, String(size));
		}
	}, [size, storageKey]);

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		dragging.current = true;
		startPos.current = direction === "horizontal" ? e.clientX : e.clientY;
		startSize.current = size;
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
		document.body.style.cursor = direction === "horizontal" ? "col-resize" : "row-resize";
		document.body.style.userSelect = "none";

		const container = containerRef.current;
		if (container) {
			const iframes = container.querySelectorAll("iframe, canvas");
			iframes.forEach((el) => {
				(el as HTMLElement).style.pointerEvents = "none";
			});
		}
	}, [direction, size]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (!dragging.current) return;
		const pos = direction === "horizontal" ? e.clientX : e.clientY;
		const delta = pos - startPos.current;
		const multiplier = side === "first" ? 1 : -1;
		const newSize = Math.max(minSize, Math.min(maxSize, startSize.current + delta * multiplier));

		if (collapseThreshold > 0 && newSize <= minSize + collapseThreshold) {
			onCollapse?.(true);
		} else if (collapsed) {
			onCollapse?.(false);
		}

		requestAnimationFrame(() => setSize(newSize));
	}, [direction, side, minSize, maxSize, collapseThreshold, collapsed, onCollapse]);

	const handlePointerUp = useCallback(() => {
		dragging.current = false;
		document.body.style.cursor = "";
		document.body.style.userSelect = "";

		const container = containerRef.current;
		if (container) {
			const iframes = container.querySelectorAll("iframe, canvas");
			iframes.forEach((el) => {
				(el as HTMLElement).style.pointerEvents = "";
			});
		}
	}, []);

	const isHoriz = direction === "horizontal";
	const dividerClass = isHoriz
		? "w-1 cursor-col-resize hover:bg-accent/30 active:bg-accent/50 transition-colors flex-shrink-0"
		: "h-1 cursor-row-resize hover:bg-accent/30 active:bg-accent/50 transition-colors flex-shrink-0";

	const firstStyle = side === "first"
		? { [isHoriz ? "width" : "height"]: collapsed ? 0 : size, flexShrink: 0, overflow: "hidden" }
		: { flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" };

	const secondStyle = side === "second"
		? { [isHoriz ? "width" : "height"]: collapsed ? 0 : size, flexShrink: 0, overflow: "hidden" }
		: { flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" };

	return (
		<div
			ref={containerRef}
			className={`flex ${isHoriz ? "flex-row" : "flex-col"} ${className}`}
			style={{ width: "100%", height: "100%" }}
		>
			<div style={firstStyle}>{first}</div>
			<div
				className={dividerClass}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				style={{ background: "var(--color-border)" }}
			/>
			<div style={secondStyle}>{second}</div>
		</div>
	);
}
