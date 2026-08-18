import { useMemo } from "react";
import type { CaptionEntry, CaptionStyle } from "../lib/captions/types";

interface CaptionOverlayProps {
	entry: CaptionEntry | null;
	style: CaptionStyle;
	currentTimeMs: number;
	containerWidth: number;
	containerHeight: number;
}

function getPositionStyle(position: CaptionStyle["position"]): React.CSSProperties {
	switch (position) {
		case "top-center":
			return { top: "8%", left: "50%", transform: "translateX(-50%)", textAlign: "center" };
		case "middle-center":
			return { top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" };
		case "bottom-left":
			return { bottom: "8%", left: "5%", textAlign: "left" };
		case "bottom-right":
			return { bottom: "8%", right: "5%", textAlign: "right" };
		case "bottom-center":
		default:
			return { bottom: "8%", left: "50%", transform: "translateX(-50%)", textAlign: "center" };
	}
}

function getActiveWordIndex(entry: CaptionEntry, timeMs: number): number {
	if (entry.words.length === 0) return -1;
	for (let i = entry.words.length - 1; i >= 0; i--) {
		if (timeMs >= entry.words[i].startMs) return i;
	}
	return -1;
}

function WordHighlightRenderer({
	entry,
	style,
	currentTimeMs,
	scaledFontSize,
}: {
	entry: CaptionEntry;
	style: CaptionStyle;
	currentTimeMs: number;
	scaledFontSize: number;
}) {
	const activeIdx = getActiveWordIndex(entry, currentTimeMs);

	return (
		<>
			{entry.words.map((word, i) => {
				const isActive = i === activeIdx;
				const isFuture = i > activeIdx;

				let wordColor = style.color;
				let wordBg = "transparent";
				let wordScale = 1;
				let wordOpacity = 1;

				if (style.animation === "highlight") {
					if (isActive) {
						wordColor = style.highlightColor;
						wordBg = style.highlightBg;
					} else if (isFuture && style.color.endsWith("80")) {
						wordOpacity = 0.5;
					}
				} else if (style.animation === "pop") {
					if (isActive) {
						wordColor = style.highlightColor;
						wordBg = style.highlightBg;
						wordScale = 1.15;
					} else if (isFuture) {
						wordOpacity = 0.6;
					}
				} else if (style.animation === "typewriter") {
					if (isFuture) {
						wordOpacity = 0;
					}
				}

				return (
					<span
						key={`${word.startMs}-${i}`}
						style={{
							color: wordColor,
							backgroundColor: wordBg !== "transparent" ? wordBg : undefined,
							padding: wordBg !== "transparent"
								? `${style.bgPadding * 0.3}px ${style.bgPadding * 0.6}px`
								: undefined,
							borderRadius: wordBg !== "transparent"
								? `${style.bgBorderRadius}px`
								: undefined,
							transform: wordScale !== 1 ? `scale(${wordScale})` : undefined,
							opacity: wordOpacity,
							display: "inline-block",
							transition: "all 0.12s ease-out",
							marginRight: `${Math.max(4, scaledFontSize * 0.15)}px`,
						}}
					>
						{style.textTransform === "uppercase"
							? word.text.toUpperCase()
							: style.textTransform === "lowercase"
								? word.text.toLowerCase()
								: word.text}
					</span>
				);
			})}
		</>
	);
}

function PlainTextRenderer({
	entry,
	style,
}: {
	entry: CaptionEntry;
	style: CaptionStyle;
}) {
	let text = entry.text;
	if (style.textTransform === "uppercase") text = text.toUpperCase();
	else if (style.textTransform === "lowercase") text = text.toLowerCase();
	return <>{text}</>;
}

export function CaptionOverlay({
	entry,
	style,
	currentTimeMs,
	containerHeight,
}: CaptionOverlayProps) {
	if (!entry || containerHeight === 0) return null;

	const scaledFontSize = style.fontSize * (containerHeight / 1080);
	const positionStyle = useMemo(() => getPositionStyle(style.position), [style.position]);

	const hasWordTiming = entry.words.length > 0;
	const useWordRenderer = hasWordTiming && (
		style.animation === "highlight" ||
		style.animation === "pop" ||
		style.animation === "typewriter"
	);

	const containerStyle: React.CSSProperties = {
		position: "absolute",
		pointerEvents: "none",
		maxWidth: "85%",
		zIndex: 10,
		...positionStyle,
	};

	const textStyle: React.CSSProperties = {
		fontFamily: style.fontFamily,
		fontSize: `${scaledFontSize}px`,
		fontWeight: style.fontWeight,
		color: style.color,
		letterSpacing: `${style.letterSpacing}px`,
		lineHeight: style.lineHeight,
		textShadow: style.shadow !== "none" ? style.shadow : undefined,
		WebkitTextStroke: style.strokeWidth > 0
			? `${style.strokeWidth * (containerHeight / 1080)}px ${style.strokeColor}`
			: undefined,
		whiteSpace: "pre-wrap",
		wordBreak: "break-word",
	};

	const bgStyle: React.CSSProperties | undefined =
		style.backgroundColor !== "transparent"
			? {
				backgroundColor: style.backgroundColor,
				padding: `${style.bgPadding * (containerHeight / 1080)}px`,
				borderRadius: `${style.bgBorderRadius}px`,
				display: "inline-block",
			}
			: undefined;

	const fadeClass = style.animation === "fade" || style.animation === "slide-up"
		? "animate-[captionFadeIn_0.2s_ease-out]"
		: "";

	return (
		<div style={containerStyle}>
			<div style={bgStyle}>
				<div style={textStyle} className={fadeClass}>
					{useWordRenderer ? (
						<WordHighlightRenderer
							entry={entry}
							style={style}
							currentTimeMs={currentTimeMs}
							scaledFontSize={scaledFontSize}
						/>
					) : (
						<PlainTextRenderer entry={entry} style={style} />
					)}
				</div>
			</div>
		</div>
	);
}
