import type { CaptionEntry, CaptionWord } from "./subtitleParser";

export interface CaptionStyle {
	fontFamily: string;
	fontSize: number;
	fontWeight: number;
	color: string;
	strokeColor: string;
	strokeWidth: number;
	backgroundColor: string;
	bgPadding: number;
	bgBorderRadius: number;
	position: "bottom-center" | "top-center" | "middle-center" | "bottom-left" | "bottom-right";
	animation: "none" | "fade" | "pop" | "typewriter" | "slide-up" | "highlight";
	textTransform: "none" | "uppercase" | "lowercase";
	letterSpacing: number;
	lineHeight: number;
	shadow: string;
	highlightColor: string;
	highlightBg: string;
	maxWordsPerLine: number;
}

function hexToAssBgr(hex: string): string {
	const clean = hex.replace("#", "").replace(/[^0-9a-fA-F]/g, "");

	let r: number, g: number, b: number, a: number;

	if (clean.length === 8) {
		r = parseInt(clean.slice(0, 2), 16);
		g = parseInt(clean.slice(2, 4), 16);
		b = parseInt(clean.slice(4, 6), 16);
		a = parseInt(clean.slice(6, 8), 16);
	} else if (clean.length === 6) {
		r = parseInt(clean.slice(0, 2), 16);
		g = parseInt(clean.slice(2, 4), 16);
		b = parseInt(clean.slice(4, 6), 16);
		a = 0;
	} else {
		return "&H00FFFFFF";
	}

	const assAlpha = 255 - a;
	return (
		"&H" +
		assAlpha.toString(16).toUpperCase().padStart(2, "0") +
		b.toString(16).toUpperCase().padStart(2, "0") +
		g.toString(16).toUpperCase().padStart(2, "0") +
		r.toString(16).toUpperCase().padStart(2, "0")
	);
}

function hexToAssColor(hex: string): string {
	if (hex === "transparent" || hex === "none") return "&HFF000000";
	if (hex.startsWith("rgba")) {
		const match = hex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
		if (match) {
			const r = parseInt(match[1], 10);
			const g = parseInt(match[2], 10);
			const b = parseInt(match[3], 10);
			const a = match[4] ? Math.round(parseFloat(match[4]) * 255) : 255;
			const assAlpha = 255 - a;
			return (
				"&H" +
				assAlpha.toString(16).toUpperCase().padStart(2, "0") +
				b.toString(16).toUpperCase().padStart(2, "0") +
				g.toString(16).toUpperCase().padStart(2, "0") +
				r.toString(16).toUpperCase().padStart(2, "0")
			);
		}
	}
	return hexToAssBgr(hex);
}

function positionToAlignment(pos: CaptionStyle["position"]): number {
	switch (pos) {
		case "bottom-center": return 2;
		case "top-center": return 8;
		case "middle-center": return 5;
		case "bottom-left": return 1;
		case "bottom-right": return 3;
		default: return 2;
	}
}

function formatAssTimestamp(ms: number): string {
	const totalSec = Math.floor(ms / 1000);
	const h = Math.floor(totalSec / 3600);
	const m = Math.floor((totalSec % 3600) / 60);
	const s = totalSec % 60;
	const cs = Math.floor((ms % 1000) / 10);
	return (
		String(h) + ":" +
		String(m).padStart(2, "0") + ":" +
		String(s).padStart(2, "0") + "." +
		String(cs).padStart(2, "0")
	);
}

function scaleFontSize(fontSize: number, videoHeight: number): number {
	return Math.round(fontSize * (videoHeight / 1080));
}

function buildDialogueText(
	entry: CaptionEntry,
	style: CaptionStyle,
): string {
	let text = style.textTransform === "uppercase"
		? entry.text.toUpperCase()
		: style.textTransform === "lowercase"
			? entry.text.toLowerCase()
			: entry.text;

	text = text.replace(/\n/g, "\\N");

	if (style.animation === "highlight" && entry.words.length > 0) {
		return buildKaraokeText(entry.words, style);
	}

	if (style.animation === "pop") {
		const fadeIn = "{\\fad(100,0)\\t(0,150,\\fscx110\\fscy110)\\t(150,250,\\fscx100\\fscy100)}";
		return fadeIn + text;
	}

	if (style.animation === "fade") {
		return "{\\fad(200,200)}" + text;
	}

	if (style.animation === "slide-up") {
		return "{\\fad(150,150)\\move(0,20,0,0,0,200)}" + text;
	}

	if (style.animation === "typewriter" && entry.words.length > 0) {
		return buildTypewriterText(entry.words, style);
	}

	return text;
}

function buildKaraokeText(words: CaptionWord[], style: CaptionStyle): string {
	const parts: string[] = [];
	for (const word of words) {
		const durationCs = Math.max(1, Math.round((word.endMs - word.startMs) / 10));
		let transformed = style.textTransform === "uppercase"
			? word.text.toUpperCase()
			: style.textTransform === "lowercase"
				? word.text.toLowerCase()
				: word.text;
		const hlColor = hexToAssColor(style.highlightColor);
		parts.push(`{\\kf${durationCs}\\1c${hlColor}}${transformed} `);
	}
	return parts.join("").trimEnd();
}

function buildTypewriterText(words: CaptionWord[], style: CaptionStyle): string {
	const parts: string[] = [];
	for (const word of words) {
		const durationCs = Math.max(1, Math.round((word.endMs - word.startMs) / 10));
		let transformed = style.textTransform === "uppercase"
			? word.text.toUpperCase()
			: style.textTransform === "lowercase"
				? word.text.toLowerCase()
				: word.text;
		parts.push(`{\\k${durationCs}}${transformed} `);
	}
	return parts.join("").trimEnd();
}

export function generateAssFile(
	entries: CaptionEntry[],
	style: CaptionStyle,
	videoWidth: number,
	videoHeight: number,
): string {
	const fontSize = scaleFontSize(style.fontSize, videoHeight);
	const alignment = positionToAlignment(style.position);
	const primaryColor = hexToAssColor(style.color);
	const outlineColor = hexToAssColor(style.strokeColor);
	const bgColor = hexToAssColor(style.backgroundColor);
	const bold = style.fontWeight >= 700 ? -1 : 0;
	const fontName = style.fontFamily.split(",")[0].replace(/['"]/g, "").trim();
	const hasBgBox = style.backgroundColor !== "transparent" && !style.backgroundColor.endsWith("00");
	const borderStyle = hasBgBox ? 3 : 1;
	const shadowDepth = style.shadow && style.shadow !== "none" ? 2 : 0;

	const lines: string[] = [];

	lines.push("[Script Info]");
	lines.push("ScriptType: v4.00+");
	lines.push(`PlayResX: ${videoWidth}`);
	lines.push(`PlayResY: ${videoHeight}`);
	lines.push("WrapStyle: 0");
	lines.push("ScaledBorderAndShadow: yes");
	lines.push("");

	lines.push("[V4+ Styles]");
	lines.push("Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding");
	lines.push(
		`Style: Default,${fontName},${fontSize},${primaryColor},${primaryColor},${outlineColor},${bgColor},${bold},0,0,0,100,100,${style.letterSpacing},0,${borderStyle},${style.strokeWidth},${shadowDepth},${alignment},40,40,40,1`,
	);
	lines.push("");

	lines.push("[Events]");
	lines.push("Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text");

	for (const entry of entries) {
		const start = formatAssTimestamp(entry.startMs);
		const end = formatAssTimestamp(entry.endMs);
		const text = buildDialogueText(entry, style);
		lines.push(`Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`);
	}

	lines.push("");
	return lines.join("\n");
}
