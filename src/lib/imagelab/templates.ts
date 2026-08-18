import {
	type ImageLabTemplate,
	type TemplateCategory,
	createTextElement,
	createShapeElement,
	createImageElement,
	CANVAS_PRESETS,
} from "./types";

function squareCanvas(bg: string) {
	return { ...CANVAS_PRESETS.instagram, backgroundColor: bg, backgroundImage: null };
}

function wideCanvas(bg: string) {
	return { ...CANVAS_PRESETS.youtube, backgroundColor: bg, backgroundImage: null };
}

function tallCanvas(bg: string) {
	return { ...CANVAS_PRESETS.story, backgroundColor: bg, backgroundImage: null };
}

export const TEMPLATES: ImageLabTemplate[] = [
	// ─── MEME ─────────────────────────────────────────────────────────────────
	{
		id: "meme-classic-top-bottom",
		name: "Classic Top / Bottom",
		category: "meme",
		previewThumbnail: null,
		canvas: squareCanvas("#000000"),
		elements: [
			createImageElement("", {
				x: 0, y: 0, width: 1080, height: 1080, zIndex: 0,
			}),
			createTextElement({
				text: "TOP TEXT",
				x: 40, y: 30, width: 1000, height: 140,
				fontSize: 100, fontFamily: "Impact", fontWeight: 900,
				color: "#ffffff", textAlign: "center",
				strokeColor: "#000000", strokeWidth: 4,
				zIndex: 1,
			}),
			createTextElement({
				text: "BOTTOM TEXT",
				x: 40, y: 910, width: 1000, height: 140,
				fontSize: 100, fontFamily: "Impact", fontWeight: 900,
				color: "#ffffff", textAlign: "center",
				strokeColor: "#000000", strokeWidth: 4,
				zIndex: 2,
			}),
		],
	},
	{
		id: "meme-drake",
		name: "Drake",
		category: "meme",
		previewThumbnail: null,
		canvas: squareCanvas("#ffffff"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 540, height: 540, fillColor: "#e8e8e8", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 0, y: 540, width: 540, height: 540, fillColor: "#d8d8d8", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({
				text: "No thanks",
				x: 560, y: 180, width: 480, height: 180,
				fontSize: 60, fontFamily: "Inter", fontWeight: 700,
				color: "#1a1a1a", textAlign: "left", zIndex: 1,
			}),
			createTextElement({
				text: "Yes please",
				x: 560, y: 720, width: 480, height: 180,
				fontSize: 60, fontFamily: "Inter", fontWeight: 700,
				color: "#1a1a1a", textAlign: "left", zIndex: 1,
			}),
		],
	},
	{
		id: "meme-expanding-brain",
		name: "Expanding Brain",
		category: "meme",
		previewThumbnail: null,
		canvas: squareCanvas("#f5f5f5"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 540, height: 270, fillColor: "#cccccc", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 0, y: 270, width: 540, height: 270, fillColor: "#b0b0b0", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 0, y: 540, width: 540, height: 270, fillColor: "#8888ff", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 0, y: 810, width: 540, height: 270, fillColor: "#ffdd44", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "Small brain idea", x: 560, y: 100, width: 480, height: 70, fontSize: 44, fontFamily: "Inter", fontWeight: 600, color: "#222", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "Slightly bigger idea", x: 560, y: 370, width: 480, height: 70, fontSize: 44, fontFamily: "Inter", fontWeight: 600, color: "#222", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "Galaxy brain idea", x: 560, y: 640, width: 480, height: 70, fontSize: 44, fontFamily: "Inter", fontWeight: 600, color: "#222", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "ULTRA BIG BRAIN", x: 560, y: 910, width: 480, height: 70, fontSize: 44, fontFamily: "Impact", fontWeight: 900, color: "#ff4400", textAlign: "left", zIndex: 1 }),
		],
	},
	{
		id: "meme-change-my-mind",
		name: "Change My Mind",
		category: "meme",
		previewThumbnail: null,
		canvas: squareCanvas("#ffffff"),
		elements: [
			createShapeElement({ x: 100, y: 400, width: 880, height: 300, fillColor: "#eeeeee", cornerRadius: 12, strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({
				text: "Your opinion here.\nChange my mind.",
				x: 140, y: 450, width: 800, height: 200,
				fontSize: 64, fontFamily: "Inter", fontWeight: 700,
				color: "#111111", textAlign: "center", zIndex: 1,
			}),
			createTextElement({
				text: "🪑  Debate me",
				x: 300, y: 800, width: 480, height: 80,
				fontSize: 48, fontFamily: "Inter", fontWeight: 500,
				color: "#555555", textAlign: "center", zIndex: 1,
			}),
		],
	},
	{
		id: "meme-distracted-boyfriend",
		name: "Distracted Boyfriend",
		category: "meme",
		previewThumbnail: null,
		canvas: squareCanvas("#ffffff"),
		elements: [
			createImageElement("", { x: 0, y: 0, width: 1080, height: 800, zIndex: 0 }),
			createShapeElement({ x: 20, y: 620, width: 380, height: 80, fillColor: "#ff3333", cornerRadius: 6, strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "New thing", x: 30, y: 628, width: 360, height: 64, fontSize: 42, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 2 }),
			createShapeElement({ x: 680, y: 440, width: 380, height: 80, fillColor: "#3366ff", cornerRadius: 6, strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "Boring old thing", x: 690, y: 448, width: 360, height: 64, fontSize: 38, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 2 }),
		],
	},

	// ─── INSTAGRAM ────────────────────────────────────────────────────────────
	{
		id: "instagram-clean-quote",
		name: "Clean Quote Post",
		category: "instagram",
		previewThumbnail: null,
		canvas: { ...CANVAS_PRESETS.instagram, backgroundColor: "#1a1a2e", backgroundImage: null },
		elements: [
			createShapeElement({ x: 90, y: 90, width: 900, height: 900, fillColor: "#16213e", cornerRadius: 20, strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({
				text: "“Your quote goes here.”",
				x: 120, y: 340, width: 840, height: 280,
				fontSize: 72, fontFamily: "Georgia", fontWeight: 400,
				color: "#e0e0ff", textAlign: "center",
				lineHeight: 1.3, zIndex: 1,
			}),
			createTextElement({
				text: "— Author Name",
				x: 120, y: 700, width: 840, height: 80,
				fontSize: 42, fontFamily: "Inter", fontWeight: 400,
				color: "#9090cc", textAlign: "center", zIndex: 2,
			}),
		],
	},
	{
		id: "instagram-announcement",
		name: "Announcement Post",
		category: "instagram",
		previewThumbnail: null,
		canvas: squareCanvas("#0078d4"),
		elements: [
			createShapeElement({ x: 60, y: 60, width: 960, height: 960, fillColor: "#005a9e", cornerRadius: 16, strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "ANNOUNCEMENT", x: 80, y: 200, width: 920, height: 120, fontSize: 60, fontFamily: "Inter", fontWeight: 900, color: "#ffdd44", textAlign: "center", letterSpacing: 4, zIndex: 1 }),
			createTextElement({ text: "Big News Headline", x: 80, y: 380, width: 920, height: 180, fontSize: 96, fontFamily: "Inter", fontWeight: 800, color: "#ffffff", textAlign: "center", zIndex: 2 }),
			createTextElement({ text: "More details about the announcement go here.", x: 120, y: 620, width: 840, height: 120, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "#c0deff", textAlign: "center", zIndex: 3 }),
		],
	},
	{
		id: "instagram-photo-overlay",
		name: "Photo Overlay",
		category: "instagram",
		previewThumbnail: null,
		canvas: squareCanvas("#333333"),
		elements: [
			createImageElement("", { x: 0, y: 0, width: 1080, height: 1080, zIndex: 0 }),
			createShapeElement({ x: 0, y: 700, width: 1080, height: 380, fillColor: "rgba(0,0,0,0.6)", strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "Your Caption Here", x: 60, y: 760, width: 960, height: 120, fontSize: 72, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "left", zIndex: 2 }),
			createTextElement({ text: "@yourhandle", x: 60, y: 920, width: 960, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "#aaaaaa", textAlign: "left", zIndex: 3 }),
		],
	},
	{
		id: "instagram-carousel-slide",
		name: "Carousel Slide",
		category: "instagram",
		previewThumbnail: null,
		canvas: squareCanvas("#f8f8f8"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 8, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "Slide Title", x: 80, y: 120, width: 920, height: 140, fontSize: 88, fontFamily: "Inter", fontWeight: 800, color: "#111111", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "Supporting text goes here. Keep it concise and easy to read on mobile screens.", x: 80, y: 320, width: 920, height: 200, fontSize: 52, fontFamily: "Inter", fontWeight: 400, color: "#444444", textAlign: "left", lineHeight: 1.4, zIndex: 2 }),
			createShapeElement({ x: 80, y: 1000, width: 60, height: 60, shape: "circle", fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createShapeElement({ x: 160, y: 1010, width: 40, height: 40, shape: "circle", fillColor: "#cccccc", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createShapeElement({ x: 220, y: 1010, width: 40, height: 40, shape: "circle", fillColor: "#cccccc", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
		],
	},

	// ─── YOUTUBE THUMBNAIL ────────────────────────────────────────────────────
	{
		id: "yt-face-text",
		name: "Face + Text",
		category: "youtube-thumbnail",
		previewThumbnail: null,
		canvas: wideCanvas("#1a1a1a"),
		elements: [
			createImageElement("", { x: 960, y: 0, width: 960, height: 1080, zIndex: 0 }),
			createTextElement({ text: "BIG BOLD TITLE", x: 60, y: 200, width: 840, height: 300, fontSize: 144, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "left", strokeColor: "#000000", strokeWidth: 5, zIndex: 1 }),
			createShapeElement({ x: 60, y: 540, width: 500, height: 10, fillColor: "#ff0000", strokeColor: "transparent", strokeWidth: 0, zIndex: 2 }),
			createTextElement({ text: "Subtitle or episode number", x: 60, y: 600, width: 800, height: 100, fontSize: 64, fontFamily: "Inter", fontWeight: 600, color: "#cccccc", textAlign: "left", zIndex: 3 }),
		],
	},
	{
		id: "yt-clickbait",
		name: "Clickbait Style",
		category: "youtube-thumbnail",
		previewThumbnail: null,
		canvas: wideCanvas("#ffcc00"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1920, height: 1080, fillColor: "#ff0000", cornerRadius: 0, strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 40, y: 40, width: 1840, height: 1000, fillColor: "#ffcc00", cornerRadius: 0, strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "YOU WON'T BELIEVE THIS!", x: 80, y: 120, width: 1760, height: 360, fontSize: 200, fontFamily: "Impact", fontWeight: 900, color: "#ff0000", textAlign: "center", strokeColor: "#000000", strokeWidth: 8, zIndex: 2 }),
			createTextElement({ text: "😱  Shocking Content Inside  😱", x: 80, y: 640, width: 1760, height: 200, fontSize: 96, fontFamily: "Inter", fontWeight: 700, color: "#111111", textAlign: "center", zIndex: 3 }),
		],
	},
	{
		id: "yt-tutorial",
		name: "Tutorial Style",
		category: "youtube-thumbnail",
		previewThumbnail: null,
		canvas: wideCanvas("#0f0f23"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1920, height: 1080, fillColor: "#0f0f23", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 60, y: 60, width: 420, height: 420, shape: "rectangle", fillColor: "#0078d4", cornerRadius: 20, strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "How To", x: 540, y: 140, width: 1320, height: 140, fontSize: 80, fontFamily: "Inter", fontWeight: 400, color: "#8888aa", textAlign: "left", zIndex: 2 }),
			createTextElement({ text: "Master Any Skill in 30 Days", x: 540, y: 300, width: 1320, height: 480, fontSize: 128, fontFamily: "Inter", fontWeight: 800, color: "#ffffff", textAlign: "left", lineHeight: 1.1, zIndex: 3 }),
			createShapeElement({ x: 540, y: 820, width: 280, height: 8, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 4 }),
		],
	},
	{
		id: "yt-versus",
		name: "Versus / Comparison",
		category: "youtube-thumbnail",
		previewThumbnail: null,
		canvas: wideCanvas("#111111"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 900, height: 1080, fillColor: "#003a8c", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 1020, y: 0, width: 900, height: 1080, fillColor: "#8c0000", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "VS", x: 760, y: 380, width: 400, height: 320, fontSize: 240, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", strokeColor: "#000000", strokeWidth: 6, zIndex: 2 }),
			createTextElement({ text: "Option A", x: 80, y: 400, width: 760, height: 200, fontSize: 120, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", zIndex: 1 }),
			createTextElement({ text: "Option B", x: 1080, y: 400, width: 760, height: 200, fontSize: 120, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", zIndex: 1 }),
		],
	},

	// ─── STORY ────────────────────────────────────────────────────────────────
	{
		id: "story-text-centered",
		name: "Story Text",
		category: "story",
		previewThumbnail: null,
		canvas: tallCanvas("#6600cc"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1920, fillColor: "#440088", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "Your Story Goes Here", x: 80, y: 760, width: 920, height: 400, fontSize: 100, fontFamily: "Inter", fontWeight: 800, color: "#ffffff", textAlign: "center", lineHeight: 1.2, zIndex: 1 }),
			createTextElement({ text: "Swipe up for more ↑", x: 80, y: 1740, width: 920, height: 100, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "rgba(255,255,255,0.7)", textAlign: "center", zIndex: 2 }),
		],
	},
	{
		id: "story-qa-prompt",
		name: "Q&A Prompt",
		category: "story",
		previewThumbnail: null,
		canvas: tallCanvas("#ff6b35"),
		elements: [
			createShapeElement({ x: 140, y: 700, width: 800, height: 500, fillColor: "#ffffff", cornerRadius: 24, strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "Ask Me\nAnything", x: 80, y: 200, width: 920, height: 320, fontSize: 110, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", lineHeight: 1.1, zIndex: 2 }),
			createTextElement({ text: "Type your question...", x: 180, y: 840, width: 720, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "#aaaaaa", textAlign: "left", zIndex: 3 }),
		],
	},
	{
		id: "story-this-or-that",
		name: "This or That",
		category: "story",
		previewThumbnail: null,
		canvas: tallCanvas("#111111"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 960, fillColor: "#e63946", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 0, y: 960, width: 1080, height: 960, fillColor: "#457b9d", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "This", x: 80, y: 380, width: 920, height: 200, fontSize: 160, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", strokeColor: "#000000", strokeWidth: 5, zIndex: 1 }),
			createTextElement({ text: "or That?", x: 80, y: 1340, width: 920, height: 200, fontSize: 160, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", strokeColor: "#000000", strokeWidth: 5, zIndex: 1 }),
			createTextElement({ text: "OR", x: 440, y: 880, width: 200, height: 160, fontSize: 80, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", zIndex: 2 }),
		],
	},
	{
		id: "story-poll",
		name: "Poll Style",
		category: "story",
		previewThumbnail: null,
		canvas: tallCanvas("#1d3557"),
		elements: [
			createTextElement({ text: "Quick Poll!", x: 80, y: 300, width: 920, height: 160, fontSize: 110, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", zIndex: 1 }),
			createTextElement({ text: "What do you prefer?", x: 80, y: 520, width: 920, height: 120, fontSize: 64, fontFamily: "Inter", fontWeight: 400, color: "#a8dadc", textAlign: "center", zIndex: 2 }),
			createShapeElement({ x: 100, y: 820, width: 880, height: 160, fillColor: "#457b9d", cornerRadius: 80, strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Option A", x: 100, y: 850, width: 880, height: 100, fontSize: 64, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 4 }),
			createShapeElement({ x: 100, y: 1040, width: 880, height: 160, fillColor: "#e63946", cornerRadius: 80, strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Option B", x: 100, y: 1070, width: 880, height: 100, fontSize: 64, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 4 }),
		],
	},

	// ─── QUOTE CARD ───────────────────────────────────────────────────────────
	{
		id: "quote-minimal",
		name: "Minimal Quote",
		category: "quote-card",
		previewThumbnail: null,
		canvas: squareCanvas("#fafafa"),
		elements: [
			createShapeElement({ x: 80, y: 400, width: 8, height: 280, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "“The secret of getting ahead is getting started.”", x: 120, y: 380, width: 860, height: 320, fontSize: 68, fontFamily: "Georgia", fontWeight: 400, color: "#111111", textAlign: "left", lineHeight: 1.4, zIndex: 1 }),
			createTextElement({ text: "Mark Twain", x: 120, y: 730, width: 860, height: 80, fontSize: 44, fontFamily: "Inter", fontWeight: 600, color: "#555555", textAlign: "left", zIndex: 2 }),
		],
	},
	{
		id: "quote-gradient",
		name: "Gradient Quote",
		category: "quote-card",
		previewThumbnail: null,
		canvas: squareCanvas("#7b2ff7"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1080, fillColor: "#f97316", strokeColor: "transparent", strokeWidth: 0, zIndex: 0, opacity: 0.5 }),
			createTextElement({ text: "“Do what you can, with what you have, where you are.”", x: 80, y: 300, width: 920, height: 400, fontSize: 78, fontFamily: "Georgia", fontWeight: 400, color: "#ffffff", textAlign: "center", lineHeight: 1.3, zIndex: 1 }),
			createShapeElement({ x: 440, y: 760, width: 200, height: 4, fillColor: "#ffffff", strokeColor: "transparent", strokeWidth: 0, zIndex: 2 }),
			createTextElement({ text: "Theodore Roosevelt", x: 80, y: 790, width: 920, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 500, color: "rgba(255,255,255,0.85)", textAlign: "center", zIndex: 3 }),
		],
	},
	{
		id: "quote-book-style",
		name: "Book-Style Quote",
		category: "quote-card",
		previewThumbnail: null,
		canvas: squareCanvas("#2c1810"),
		elements: [
			createShapeElement({ x: 60, y: 60, width: 960, height: 960, fillColor: "#3d2414", cornerRadius: 8, strokeColor: "#7a5230", strokeWidth: 3, zIndex: 0 }),
			createTextElement({ text: "“", x: 100, y: 180, width: 200, height: 200, fontSize: 200, fontFamily: "Georgia", fontWeight: 400, color: "#c09040", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "In the middle of difficulty lies opportunity.", x: 120, y: 300, width: 840, height: 320, fontSize: 68, fontFamily: "Georgia", fontWeight: 400, color: "#f0e0c0", textAlign: "center", lineHeight: 1.4, zIndex: 2 }),
			createShapeElement({ x: 300, y: 710, width: 480, height: 2, fillColor: "#c09040", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Albert Einstein", x: 120, y: 740, width: 840, height: 80, fontSize: 48, fontFamily: "Georgia", fontWeight: 400, color: "#c09040", textAlign: "center", zIndex: 4 }),
		],
	},

	// ─── ANNOUNCEMENT ─────────────────────────────────────────────────────────
	{
		id: "announcement-event",
		name: "Event Announcement",
		category: "announcement",
		previewThumbnail: null,
		canvas: squareCanvas("#0a0a0a"),
		elements: [
			createShapeElement({ x: 60, y: 60, width: 960, height: 960, fillColor: "#111111", cornerRadius: 16, strokeColor: "#333333", strokeWidth: 2, zIndex: 0 }),
			createTextElement({ text: "JUNE 15, 2026", x: 80, y: 180, width: 920, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 600, color: "#0078d4", textAlign: "center", letterSpacing: 6, zIndex: 1 }),
			createShapeElement({ x: 300, y: 290, width: 480, height: 2, fillColor: "#333333", strokeColor: "transparent", strokeWidth: 0, zIndex: 2 }),
			createTextElement({ text: "Event Name", x: 80, y: 330, width: 920, height: 260, fontSize: 120, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", lineHeight: 1.0, zIndex: 3 }),
			createTextElement({ text: "Location · City, Country", x: 80, y: 640, width: 920, height: 80, fontSize: 52, fontFamily: "Inter", fontWeight: 400, color: "#888888", textAlign: "center", zIndex: 4 }),
			createShapeElement({ x: 300, y: 760, width: 480, height: 80, fillColor: "#0078d4", cornerRadius: 40, strokeColor: "transparent", strokeWidth: 0, zIndex: 5 }),
			createTextElement({ text: "Get Tickets", x: 300, y: 770, width: 480, height: 60, fontSize: 40, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 6 }),
		],
	},
	{
		id: "announcement-sale",
		name: "Sale / Promo",
		category: "announcement",
		previewThumbnail: null,
		canvas: squareCanvas("#ff3333"),
		elements: [
			createTextElement({ text: "50%", x: 80, y: 140, width: 920, height: 380, fontSize: 340, fontFamily: "Impact", fontWeight: 900, color: "#ffdd00", textAlign: "center", strokeColor: "#000000", strokeWidth: 8, zIndex: 1 }),
			createTextElement({ text: "OFF", x: 80, y: 500, width: 920, height: 200, fontSize: 180, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", strokeColor: "#000000", strokeWidth: 6, zIndex: 2 }),
			createShapeElement({ x: 100, y: 740, width: 880, height: 4, fillColor: "#ffdd00", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Limited Time Only · Use Code: SALE50", x: 80, y: 780, width: 920, height: 80, fontSize: 44, fontFamily: "Inter", fontWeight: 600, color: "#ffffff", textAlign: "center", zIndex: 4 }),
		],
	},
	{
		id: "announcement-coming-soon",
		name: "Coming Soon",
		category: "announcement",
		previewThumbnail: null,
		canvas: squareCanvas("#050505"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1080, fillColor: "#050505", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "COMING", x: 80, y: 280, width: 920, height: 220, fontSize: 180, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", letterSpacing: 20, zIndex: 1 }),
			createTextElement({ text: "SOON", x: 80, y: 480, width: 920, height: 220, fontSize: 180, fontFamily: "Inter", fontWeight: 900, color: "#0078d4", textAlign: "center", letterSpacing: 20, zIndex: 2 }),
			createShapeElement({ x: 240, y: 740, width: 600, height: 2, fillColor: "#333333", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Something big is on its way.", x: 80, y: 780, width: 920, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 300, color: "#666666", textAlign: "center", zIndex: 4 }),
			createTextElement({ text: "Stay tuned.", x: 80, y: 880, width: 920, height: 80, fontSize: 44, fontFamily: "Inter", fontWeight: 400, color: "#444444", textAlign: "center", zIndex: 5 }),
		],
	},

	// ─── EXTRA INSTAGRAM ─────────────────────────────────────────────────────
	{
		id: "instagram-gradient-text",
		name: "Gradient Text",
		category: "instagram",
		previewThumbnail: null,
		canvas: squareCanvas("#667eea"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1080, fillColor: "#764ba2", strokeColor: "transparent", strokeWidth: 0, zIndex: 0, opacity: 0.7 }),
			createTextElement({ text: "YOUR\nMESSAGE\nHERE", x: 80, y: 240, width: 920, height: 480, fontSize: 140, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", lineHeight: 1.1, zIndex: 1 }),
			createTextElement({ text: "A subtitle to provide context.", x: 80, y: 780, width: 920, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "rgba(255,255,255,0.8)", textAlign: "center", zIndex: 2 }),
		],
	},

	// ─── EXTRA STORY ─────────────────────────────────────────────────────────
	{
		id: "story-countdown",
		name: "Countdown",
		category: "story",
		previewThumbnail: null,
		canvas: tallCanvas("#0a0a0a"),
		elements: [
			createTextElement({ text: "DROPS IN", x: 80, y: 400, width: 920, height: 100, fontSize: 56, fontFamily: "Inter", fontWeight: 300, color: "#888888", textAlign: "center", letterSpacing: 12, zIndex: 1 }),
			createTextElement({ text: "3", x: 80, y: 600, width: 920, height: 500, fontSize: 400, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", zIndex: 2 }),
			createTextElement({ text: "DAYS", x: 80, y: 1100, width: 920, height: 120, fontSize: 80, fontFamily: "Inter", fontWeight: 700, color: "#0078d4", textAlign: "center", letterSpacing: 16, zIndex: 3 }),
			createShapeElement({ x: 340, y: 1300, width: 400, height: 4, fillColor: "#333333", strokeColor: "transparent", strokeWidth: 0, zIndex: 4 }),
			createTextElement({ text: "Stay tuned for something big.", x: 80, y: 1380, width: 920, height: 80, fontSize: 44, fontFamily: "Inter", fontWeight: 400, color: "#555555", textAlign: "center", zIndex: 5 }),
		],
	},

	// ─── MUSIC COVER ─────────────────────────────────────────────────────────
	{
		id: "music-cover-minimal",
		name: "Minimal Album Art",
		category: "music-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#0a0a0a"),
		elements: [
			createShapeElement({ x: 240, y: 240, width: 600, height: 600, fillColor: "#1a1a1a", cornerRadius: 12, strokeColor: "#333333", strokeWidth: 2, zIndex: 0 }),
			createTextElement({ text: "ALBUM TITLE", x: 80, y: 380, width: 920, height: 160, fontSize: 88, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "center", letterSpacing: 6, zIndex: 1 }),
			createTextElement({ text: "Artist Name", x: 80, y: 560, width: 920, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 300, color: "#666666", textAlign: "center", zIndex: 2 }),
			createShapeElement({ x: 440, y: 700, width: 200, height: 3, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
		],
	},
	{
		id: "music-cover-neon",
		name: "Neon Vibes",
		category: "music-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#0d001a"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1080, fillColor: "#0d001a", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 140, y: 140, width: 800, height: 800, fillColor: "transparent", cornerRadius: 400, strokeColor: "#ff00ff", strokeWidth: 4, zIndex: 1 }),
			createShapeElement({ x: 240, y: 240, width: 600, height: 600, fillColor: "transparent", cornerRadius: 300, strokeColor: "#00ffff", strokeWidth: 3, zIndex: 2 }),
			createTextElement({ text: "TRACK NAME", x: 80, y: 420, width: 920, height: 140, fontSize: 80, fontFamily: "Inter", fontWeight: 800, color: "#ff00ff", textAlign: "center", zIndex: 3 }),
			createTextElement({ text: "ARTIST", x: 80, y: 560, width: 920, height: 80, fontSize: 52, fontFamily: "Inter", fontWeight: 300, color: "#00ffff", textAlign: "center", zIndex: 4 }),
		],
	},
	{
		id: "music-cover-retro-wave",
		name: "Retrowave",
		category: "music-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#1a0033"),
		elements: [
			createShapeElement({ x: 0, y: 540, width: 1080, height: 540, fillColor: "#0a001a", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 340, y: 100, width: 400, height: 400, shape: "circle", fillColor: "#ff6600", strokeColor: "#ff0066", strokeWidth: 6, zIndex: 1 }),
			createTextElement({ text: "SYNTHWAVE", x: 80, y: 600, width: 920, height: 160, fontSize: 100, fontFamily: "Impact", fontWeight: 900, color: "#ff0066", textAlign: "center", zIndex: 2 }),
			createTextElement({ text: "D R E A M S", x: 80, y: 780, width: 920, height: 80, fontSize: 56, fontFamily: "Inter", fontWeight: 300, color: "#ff9900", textAlign: "center", letterSpacing: 16, zIndex: 3 }),
		],
	},
	{
		id: "music-cover-grunge",
		name: "Grunge Texture",
		category: "music-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#1c1c1c"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1080, fillColor: "#2a2a2a", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 40, y: 40, width: 1000, height: 1000, fillColor: "transparent", strokeColor: "#555555", strokeWidth: 3, zIndex: 1 }),
			createTextElement({ text: "TRACK", x: 80, y: 300, width: 920, height: 220, fontSize: 200, fontFamily: "Impact", fontWeight: 900, color: "#e0e0e0", textAlign: "center", zIndex: 2 }),
			createTextElement({ text: "TITLE", x: 80, y: 500, width: 920, height: 220, fontSize: 200, fontFamily: "Impact", fontWeight: 900, color: "#cc0000", textAlign: "center", zIndex: 3 }),
			createTextElement({ text: "by artist name", x: 80, y: 800, width: 920, height: 80, fontSize: 44, fontFamily: "Inter", fontWeight: 400, color: "#888888", textAlign: "center", zIndex: 4 }),
		],
	},
	{
		id: "music-cover-lofi",
		name: "Lo-Fi Aesthetic",
		category: "music-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#2d1b4e"),
		elements: [
			createShapeElement({ x: 80, y: 80, width: 920, height: 920, fillColor: "#1a1030", cornerRadius: 24, strokeColor: "#5a3d7a", strokeWidth: 2, zIndex: 0 }),
			createShapeElement({ x: 300, y: 200, width: 480, height: 480, fillColor: "#3d2060", cornerRadius: 240, strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "lo-fi", x: 80, y: 720, width: 920, height: 100, fontSize: 72, fontFamily: "Georgia", fontWeight: 400, color: "#c0a0e0", textAlign: "center", zIndex: 2 }),
			createTextElement({ text: "beats to relax to", x: 80, y: 830, width: 920, height: 60, fontSize: 36, fontFamily: "Inter", fontWeight: 300, color: "#8060a0", textAlign: "center", zIndex: 3 }),
		],
	},

	// ─── PODCAST COVER ───────────────────────────────────────────────────────
	{
		id: "podcast-cover-bold",
		name: "Bold Podcast Cover",
		category: "podcast-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#1a1a2e"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 400, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "THE\nPODCAST", x: 60, y: 60, width: 960, height: 300, fontSize: 140, fontFamily: "Inter", fontWeight: 900, color: "#ffffff", textAlign: "left", lineHeight: 1.0, zIndex: 1 }),
			createShapeElement({ x: 60, y: 480, width: 600, height: 4, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 2 }),
			createTextElement({ text: "A tagline about your show that hooks listeners.", x: 60, y: 540, width: 960, height: 160, fontSize: 56, fontFamily: "Inter", fontWeight: 400, color: "#cccccc", textAlign: "left", lineHeight: 1.3, zIndex: 3 }),
			createShapeElement({ x: 60, y: 900, width: 180, height: 60, fillColor: "#0078d4", cornerRadius: 30, strokeColor: "transparent", strokeWidth: 0, zIndex: 4 }),
			createTextElement({ text: "NEW EP", x: 60, y: 910, width: 180, height: 40, fontSize: 28, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 5 }),
		],
	},
	{
		id: "podcast-cover-mic",
		name: "Mic Spotlight",
		category: "podcast-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#0a0a0a"),
		elements: [
			createShapeElement({ x: 440, y: 200, width: 200, height: 400, fillColor: "#222222", cornerRadius: 100, strokeColor: "#444444", strokeWidth: 3, zIndex: 0 }),
			createShapeElement({ x: 510, y: 600, width: 60, height: 200, fillColor: "#333333", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 400, y: 780, width: 280, height: 20, fillColor: "#333333", cornerRadius: 10, strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "PODCAST NAME", x: 80, y: 860, width: 920, height: 100, fontSize: 72, fontFamily: "Inter", fontWeight: 800, color: "#ffffff", textAlign: "center", letterSpacing: 4, zIndex: 1 }),
			createTextElement({ text: "with Host Name", x: 80, y: 960, width: 920, height: 60, fontSize: 40, fontFamily: "Inter", fontWeight: 300, color: "#888888", textAlign: "center", zIndex: 2 }),
		],
	},
	{
		id: "podcast-cover-minimal-text",
		name: "Minimal Text",
		category: "podcast-cover",
		previewThumbnail: null,
		canvas: squareCanvas("#f5f0e8"),
		elements: [
			createTextElement({ text: "the", x: 100, y: 200, width: 880, height: 100, fontSize: 64, fontFamily: "Georgia", fontWeight: 400, color: "#333333", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "Creative\nHour", x: 100, y: 300, width: 880, height: 380, fontSize: 160, fontFamily: "Georgia", fontWeight: 700, color: "#111111", textAlign: "left", lineHeight: 1.0, zIndex: 2 }),
			createShapeElement({ x: 100, y: 720, width: 120, height: 4, fillColor: "#cc4400", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Conversations about art, design, and making things.", x: 100, y: 760, width: 700, height: 120, fontSize: 40, fontFamily: "Inter", fontWeight: 400, color: "#555555", textAlign: "left", lineHeight: 1.4, zIndex: 4 }),
		],
	},

	// ─── TWITTER ──────────────────────────────────────────────────────────────
	{
		id: "twitter-thread-header",
		name: "Thread Header",
		category: "twitter",
		previewThumbnail: null,
		canvas: wideCanvas("#0f1419"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1920, height: 1080, fillColor: "#0f1419", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 80, y: 80, width: 8, height: 920, fillColor: "#1d9bf0", strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "🧵 Thread:", x: 120, y: 100, width: 1720, height: 100, fontSize: 56, fontFamily: "Inter", fontWeight: 400, color: "#8b98a5", textAlign: "left", zIndex: 2 }),
			createTextElement({ text: "Your thread title that grabs attention", x: 120, y: 260, width: 1720, height: 400, fontSize: 120, fontFamily: "Inter", fontWeight: 800, color: "#e7e9ea", textAlign: "left", lineHeight: 1.1, zIndex: 3 }),
			createTextElement({ text: "@yourhandle", x: 120, y: 860, width: 1720, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "#1d9bf0", textAlign: "left", zIndex: 4 }),
		],
	},
	{
		id: "twitter-hot-take",
		name: "Hot Take",
		category: "twitter",
		previewThumbnail: null,
		canvas: wideCanvas("#ffffff"),
		elements: [
			createShapeElement({ x: 60, y: 60, width: 1800, height: 960, fillColor: "#ffffff", cornerRadius: 16, strokeColor: "#e0e0e0", strokeWidth: 2, zIndex: 0 }),
			createTextElement({ text: "🔥 Hot Take", x: 120, y: 120, width: 600, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 700, color: "#ff4400", textAlign: "left", zIndex: 1 }),
			createTextElement({ text: "Your controversial opinion goes here. Make it spicy.", x: 120, y: 300, width: 1680, height: 400, fontSize: 96, fontFamily: "Inter", fontWeight: 700, color: "#0f1419", textAlign: "left", lineHeight: 1.2, zIndex: 2 }),
			createTextElement({ text: "Agree or disagree? ↓", x: 120, y: 800, width: 1680, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 400, color: "#536471", textAlign: "left", zIndex: 3 }),
		],
	},
	{
		id: "twitter-stat-card",
		name: "Stat Card",
		category: "twitter",
		previewThumbnail: null,
		canvas: wideCanvas("#1a1a2e"),
		elements: [
			createShapeElement({ x: 60, y: 60, width: 1800, height: 960, fillColor: "#16213e", cornerRadius: 20, strokeColor: "#1d9bf0", strokeWidth: 2, zIndex: 0 }),
			createTextElement({ text: "247%", x: 120, y: 180, width: 1680, height: 360, fontSize: 300, fontFamily: "Inter", fontWeight: 900, color: "#1d9bf0", textAlign: "center", zIndex: 1 }),
			createTextElement({ text: "increase in something impressive", x: 120, y: 560, width: 1680, height: 120, fontSize: 64, fontFamily: "Inter", fontWeight: 400, color: "#8b98a5", textAlign: "center", zIndex: 2 }),
			createShapeElement({ x: 660, y: 740, width: 600, height: 4, fillColor: "#1d9bf0", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "Source: Your Research", x: 120, y: 800, width: 1680, height: 60, fontSize: 36, fontFamily: "Inter", fontWeight: 400, color: "#536471", textAlign: "center", zIndex: 4 }),
		],
	},

	// ─── FLYER ────────────────────────────────────────────────────────────────
	{
		id: "flyer-party",
		name: "Party Flyer",
		category: "flyer",
		previewThumbnail: null,
		canvas: tallCanvas("#0a0014"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1920, fillColor: "#0a0014", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createTextElement({ text: "SAT\nNIGHT", x: 80, y: 200, width: 920, height: 400, fontSize: 180, fontFamily: "Impact", fontWeight: 900, color: "#ff00ff", textAlign: "center", lineHeight: 1.0, zIndex: 1 }),
			createShapeElement({ x: 200, y: 650, width: 680, height: 680, shape: "circle", fillColor: "transparent", strokeColor: "#ff00ff", strokeWidth: 3, zIndex: 2 }),
			createShapeElement({ x: 300, y: 750, width: 480, height: 480, shape: "circle", fillColor: "transparent", strokeColor: "#00ffff", strokeWidth: 2, zIndex: 2 }),
			createTextElement({ text: "EVENT NAME", x: 80, y: 860, width: 920, height: 120, fontSize: 80, fontFamily: "Inter", fontWeight: 800, color: "#ffffff", textAlign: "center", zIndex: 3 }),
			createTextElement({ text: "DJ Name · DJ Name · DJ Name", x: 80, y: 1000, width: 920, height: 60, fontSize: 36, fontFamily: "Inter", fontWeight: 400, color: "#cc88ff", textAlign: "center", zIndex: 4 }),
			createShapeElement({ x: 240, y: 1500, width: 600, height: 100, fillColor: "#ff00ff", cornerRadius: 50, strokeColor: "transparent", strokeWidth: 0, zIndex: 5 }),
			createTextElement({ text: "GET TICKETS", x: 240, y: 1520, width: 600, height: 60, fontSize: 40, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 6 }),
			createTextElement({ text: "10PM · THE VENUE · $20 ADV", x: 80, y: 1680, width: 920, height: 60, fontSize: 36, fontFamily: "Inter", fontWeight: 400, color: "#666666", textAlign: "center", zIndex: 7 }),
		],
	},
	{
		id: "flyer-workshop",
		name: "Workshop Flyer",
		category: "flyer",
		previewThumbnail: null,
		canvas: tallCanvas("#f5f5f0"),
		elements: [
			createShapeElement({ x: 60, y: 60, width: 960, height: 1800, fillColor: "#ffffff", cornerRadius: 16, strokeColor: "#e0e0e0", strokeWidth: 2, zIndex: 0 }),
			createTextElement({ text: "WORKSHOP", x: 100, y: 140, width: 880, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 600, color: "#0078d4", textAlign: "left", letterSpacing: 8, zIndex: 1 }),
			createTextElement({ text: "Learn\nSomething\nNew", x: 100, y: 280, width: 880, height: 500, fontSize: 120, fontFamily: "Inter", fontWeight: 900, color: "#111111", textAlign: "left", lineHeight: 1.1, zIndex: 2 }),
			createShapeElement({ x: 100, y: 820, width: 880, height: 3, fillColor: "#0078d4", strokeColor: "transparent", strokeWidth: 0, zIndex: 3 }),
			createTextElement({ text: "June 15, 2026 · 2:00 PM", x: 100, y: 880, width: 880, height: 60, fontSize: 44, fontFamily: "Inter", fontWeight: 600, color: "#333333", textAlign: "left", zIndex: 4 }),
			createTextElement({ text: "Location Name\n123 Street, City", x: 100, y: 980, width: 880, height: 120, fontSize: 40, fontFamily: "Inter", fontWeight: 400, color: "#666666", textAlign: "left", lineHeight: 1.4, zIndex: 5 }),
			createTextElement({ text: "A brief description of what attendees will learn at this workshop. Limited spots available.", x: 100, y: 1160, width: 880, height: 200, fontSize: 44, fontFamily: "Inter", fontWeight: 400, color: "#444444", textAlign: "left", lineHeight: 1.4, zIndex: 6 }),
			createShapeElement({ x: 100, y: 1500, width: 400, height: 100, fillColor: "#0078d4", cornerRadius: 50, strokeColor: "transparent", strokeWidth: 0, zIndex: 7 }),
			createTextElement({ text: "Register Now", x: 100, y: 1520, width: 400, height: 60, fontSize: 40, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 8 }),
		],
	},
	{
		id: "flyer-concert",
		name: "Concert Poster",
		category: "flyer",
		previewThumbnail: null,
		canvas: tallCanvas("#000000"),
		elements: [
			createImageElement("", { x: 0, y: 0, width: 1080, height: 1200, zIndex: 0 }),
			createShapeElement({ x: 0, y: 1000, width: 1080, height: 920, fillColor: "rgba(0,0,0,0.85)", strokeColor: "transparent", strokeWidth: 0, zIndex: 1 }),
			createTextElement({ text: "ARTIST NAME", x: 80, y: 1060, width: 920, height: 200, fontSize: 140, fontFamily: "Impact", fontWeight: 900, color: "#ffffff", textAlign: "center", zIndex: 2 }),
			createTextElement({ text: "THE TOUR NAME", x: 80, y: 1260, width: 920, height: 80, fontSize: 52, fontFamily: "Inter", fontWeight: 300, color: "#aaaaaa", textAlign: "center", letterSpacing: 8, zIndex: 3 }),
			createShapeElement({ x: 300, y: 1380, width: 480, height: 3, fillColor: "#ff3333", strokeColor: "transparent", strokeWidth: 0, zIndex: 4 }),
			createTextElement({ text: "JUNE 15 · THE VENUE · 8PM", x: 80, y: 1420, width: 920, height: 60, fontSize: 40, fontFamily: "Inter", fontWeight: 600, color: "#ffffff", textAlign: "center", zIndex: 5 }),
			createShapeElement({ x: 300, y: 1560, width: 480, height: 90, fillColor: "#ff3333", cornerRadius: 45, strokeColor: "transparent", strokeWidth: 0, zIndex: 6 }),
			createTextElement({ text: "BUY TICKETS", x: 300, y: 1575, width: 480, height: 60, fontSize: 36, fontFamily: "Inter", fontWeight: 700, color: "#ffffff", textAlign: "center", zIndex: 7 }),
		],
	},
	{
		id: "flyer-open-mic",
		name: "Open Mic Night",
		category: "flyer",
		previewThumbnail: null,
		canvas: tallCanvas("#1a0a00"),
		elements: [
			createShapeElement({ x: 0, y: 0, width: 1080, height: 1920, fillColor: "#1a0a00", strokeColor: "transparent", strokeWidth: 0, zIndex: 0 }),
			createShapeElement({ x: 340, y: 200, width: 400, height: 400, shape: "circle", fillColor: "#ff8800", strokeColor: "transparent", strokeWidth: 0, zIndex: 1, opacity: 0.2 }),
			createTextElement({ text: "OPEN\nMIC", x: 80, y: 300, width: 920, height: 400, fontSize: 200, fontFamily: "Impact", fontWeight: 900, color: "#ff8800", textAlign: "center", lineHeight: 1.0, zIndex: 2 }),
			createTextElement({ text: "NIGHT", x: 80, y: 700, width: 920, height: 120, fontSize: 80, fontFamily: "Inter", fontWeight: 300, color: "#ffcc80", textAlign: "center", letterSpacing: 20, zIndex: 3 }),
			createShapeElement({ x: 200, y: 880, width: 680, height: 2, fillColor: "#ff8800", strokeColor: "transparent", strokeWidth: 0, zIndex: 4 }),
			createTextElement({ text: "Every Thursday · 8PM", x: 80, y: 940, width: 920, height: 80, fontSize: 52, fontFamily: "Inter", fontWeight: 600, color: "#ffffff", textAlign: "center", zIndex: 5 }),
			createTextElement({ text: "Sign up at the door\nAll genres welcome", x: 80, y: 1100, width: 920, height: 160, fontSize: 44, fontFamily: "Inter", fontWeight: 400, color: "#aa8866", textAlign: "center", lineHeight: 1.4, zIndex: 6 }),
			createTextElement({ text: "THE COFFEE HOUSE", x: 80, y: 1600, width: 920, height: 80, fontSize: 48, fontFamily: "Inter", fontWeight: 700, color: "#ff8800", textAlign: "center", zIndex: 7 }),
			createTextElement({ text: "456 Main St · Free Entry", x: 80, y: 1700, width: 920, height: 60, fontSize: 36, fontFamily: "Inter", fontWeight: 400, color: "#666666", textAlign: "center", zIndex: 8 }),
		],
	},
];

export function getTemplatesByCategory(category: TemplateCategory): ImageLabTemplate[] {
	return TEMPLATES.filter((t) => t.category === category);
}
