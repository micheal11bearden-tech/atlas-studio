export interface CaptionWord {
	text: string;
	startMs: number;
	endMs: number;
}

export interface CaptionEntry {
	id: string;
	text: string;
	startMs: number;
	endMs: number;
	words: CaptionWord[];
}

export type CaptionAnimation =
	| "none"
	| "fade"
	| "pop"
	| "typewriter"
	| "slide-up"
	| "highlight";

export type CaptionPosition =
	| "bottom-center"
	| "top-center"
	| "middle-center"
	| "bottom-left"
	| "bottom-right";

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
	position: CaptionPosition;
	animation: CaptionAnimation;
	textTransform: "none" | "uppercase" | "lowercase";
	letterSpacing: number;
	lineHeight: number;
	shadow: string;
	highlightColor: string;
	highlightBg: string;
	maxWordsPerLine: number;
}

export interface CaptionPreset {
	id: string;
	name: string;
	description: string;
	style: CaptionStyle;
}

export interface ClipCaptions {
	entries: CaptionEntry[];
}

export type TranscriptionStatus =
	| "idle"
	| "extracting-audio"
	| "transcribing"
	| "done"
	| "error";

export interface TranscriptionProgress {
	status: TranscriptionStatus;
	message: string;
}

export const DEFAULT_CAPTION_STYLE: CaptionStyle = {
	fontFamily: "Inter, sans-serif",
	fontSize: 48,
	fontWeight: 700,
	color: "#ffffff",
	strokeColor: "#000000",
	strokeWidth: 2,
	backgroundColor: "#00000080",
	bgPadding: 8,
	bgBorderRadius: 4,
	position: "bottom-center",
	animation: "none",
	textTransform: "none",
	letterSpacing: 0,
	lineHeight: 1.4,
	shadow: "0 2px 8px rgba(0,0,0,0.6)",
	highlightColor: "#facc15",
	highlightBg: "transparent",
	maxWordsPerLine: 6,
};

export const DEFAULT_CLIP_CAPTIONS: ClipCaptions = {
	entries: [],
};

export const CAPTION_PRESETS: CaptionPreset[] = [
	{
		id: "subtitle-classic",
		name: "Subtitle Classic",
		description: "Clean white text on dark bar",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 42,
			fontWeight: 400,
			color: "#ffffff",
			strokeColor: "transparent",
			strokeWidth: 0,
			backgroundColor: "#000000b3",
			bgPadding: 10,
			bgBorderRadius: 4,
			position: "bottom-center",
			animation: "fade",
			textTransform: "none",
			letterSpacing: 0,
			lineHeight: 1.4,
			shadow: "none",
			highlightColor: "#ffffff",
			highlightBg: "transparent",
			maxWordsPerLine: 8,
		},
	},
	{
		id: "tiktok-bold",
		name: "TikTok Bold",
		description: "Large bold text, word-by-word highlight",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 64,
			fontWeight: 900,
			color: "#ffffff",
			strokeColor: "#000000",
			strokeWidth: 4,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "middle-center",
			animation: "highlight",
			textTransform: "uppercase",
			letterSpacing: 1,
			lineHeight: 1.2,
			shadow: "0 4px 12px rgba(0,0,0,0.8)",
			highlightColor: "#facc15",
			highlightBg: "transparent",
			maxWordsPerLine: 4,
		},
	},
	{
		id: "karaoke",
		name: "Karaoke",
		description: "Words light up as they're spoken",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 56,
			fontWeight: 700,
			color: "#ffffff80",
			strokeColor: "#000000",
			strokeWidth: 2,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "bottom-center",
			animation: "highlight",
			textTransform: "none",
			letterSpacing: 0.5,
			lineHeight: 1.3,
			shadow: "0 2px 8px rgba(0,0,0,0.6)",
			highlightColor: "#38bdf8",
			highlightBg: "transparent",
			maxWordsPerLine: 5,
		},
	},
	{
		id: "meme-impact",
		name: "Meme Impact",
		description: "Classic meme font, all caps",
		style: {
			fontFamily: "Impact, sans-serif",
			fontSize: 72,
			fontWeight: 900,
			color: "#ffffff",
			strokeColor: "#000000",
			strokeWidth: 5,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "top-center",
			animation: "none",
			textTransform: "uppercase",
			letterSpacing: 2,
			lineHeight: 1.1,
			shadow: "none",
			highlightColor: "#ffffff",
			highlightBg: "transparent",
			maxWordsPerLine: 6,
		},
	},
	{
		id: "neon-glow",
		name: "Neon Glow",
		description: "Glowing colored text",
		style: {
			fontFamily: "'Courier New', monospace",
			fontSize: 48,
			fontWeight: 700,
			color: "#00ff88",
			strokeColor: "transparent",
			strokeWidth: 0,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "bottom-center",
			animation: "fade",
			textTransform: "none",
			letterSpacing: 2,
			lineHeight: 1.4,
			shadow: "0 0 10px #00ff88, 0 0 20px #00ff88, 0 0 40px #00ff8866",
			highlightColor: "#ffffff",
			highlightBg: "transparent",
			maxWordsPerLine: 6,
		},
	},
	{
		id: "minimal",
		name: "Minimal",
		description: "Small, clean, bottom-left",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 32,
			fontWeight: 400,
			color: "#ffffffcc",
			strokeColor: "transparent",
			strokeWidth: 0,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "bottom-left",
			animation: "fade",
			textTransform: "none",
			letterSpacing: 0,
			lineHeight: 1.5,
			shadow: "0 1px 4px rgba(0,0,0,0.5)",
			highlightColor: "#ffffff",
			highlightBg: "transparent",
			maxWordsPerLine: 10,
		},
	},
	{
		id: "boxed",
		name: "Boxed",
		description: "Active word in a colored box",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 52,
			fontWeight: 800,
			color: "#ffffff",
			strokeColor: "transparent",
			strokeWidth: 0,
			backgroundColor: "transparent",
			bgPadding: 6,
			bgBorderRadius: 8,
			position: "middle-center",
			animation: "pop",
			textTransform: "none",
			letterSpacing: 0,
			lineHeight: 1.3,
			shadow: "none",
			highlightColor: "#ffffff",
			highlightBg: "#e11d48",
			maxWordsPerLine: 4,
		},
	},
	{
		id: "typewriter",
		name: "Typewriter",
		description: "Monospace, character-by-character",
		style: {
			fontFamily: "'Courier New', monospace",
			fontSize: 40,
			fontWeight: 400,
			color: "#22c55e",
			strokeColor: "transparent",
			strokeWidth: 0,
			backgroundColor: "#000000e0",
			bgPadding: 12,
			bgBorderRadius: 4,
			position: "bottom-center",
			animation: "typewriter",
			textTransform: "none",
			letterSpacing: 1,
			lineHeight: 1.5,
			shadow: "none",
			highlightColor: "#4ade80",
			highlightBg: "transparent",
			maxWordsPerLine: 8,
		},
	},
	{
		id: "pop-color",
		name: "Pop Color",
		description: "Bold pink text with pop-in",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 60,
			fontWeight: 900,
			color: "#f472b6",
			strokeColor: "#000000",
			strokeWidth: 3,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "middle-center",
			animation: "pop",
			textTransform: "none",
			letterSpacing: 0,
			lineHeight: 1.2,
			shadow: "0 4px 16px rgba(0,0,0,0.7)",
			highlightColor: "#fbbf24",
			highlightBg: "transparent",
			maxWordsPerLine: 4,
		},
	},
	{
		id: "shadow-drama",
		name: "Shadow Drama",
		description: "Heavy shadow, cinematic look",
		style: {
			fontFamily: "Inter, sans-serif",
			fontSize: 56,
			fontWeight: 700,
			color: "#ffffff",
			strokeColor: "transparent",
			strokeWidth: 0,
			backgroundColor: "transparent",
			bgPadding: 0,
			bgBorderRadius: 0,
			position: "bottom-center",
			animation: "slide-up",
			textTransform: "none",
			letterSpacing: 1,
			lineHeight: 1.3,
			shadow: "4px 4px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000",
			highlightColor: "#ffffff",
			highlightBg: "transparent",
			maxWordsPerLine: 6,
		},
	},
];
