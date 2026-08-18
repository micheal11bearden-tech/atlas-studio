import { describe, it, expect } from "vitest";
import {
	isTextElement,
	isImageElement,
	isShapeElement,
	isStickerElement,
	createTextElement,
	createImageElement,
	createShapeElement,
	createStickerElement,
	createCanvasConfig,
	createProject,
	CANVAS_PRESETS,
	type CanvasElement,
	type TextElement,
	type ImageElement,
	type ShapeElement,
	type StickerElement,
} from "./types";

describe("type guards", () => {
	it("isTextElement identifies text elements", () => {
		const el = createTextElement();
		expect(isTextElement(el)).toBe(true);
		expect(isImageElement(el as CanvasElement)).toBe(false);
		expect(isShapeElement(el as CanvasElement)).toBe(false);
		expect(isStickerElement(el as CanvasElement)).toBe(false);
	});

	it("isImageElement identifies image elements", () => {
		const el = createImageElement("test.png");
		expect(isImageElement(el)).toBe(true);
		expect(isTextElement(el as CanvasElement)).toBe(false);
		expect(isShapeElement(el as CanvasElement)).toBe(false);
		expect(isStickerElement(el as CanvasElement)).toBe(false);
	});

	it("isShapeElement identifies shape elements", () => {
		const el = createShapeElement();
		expect(isShapeElement(el)).toBe(true);
		expect(isTextElement(el as CanvasElement)).toBe(false);
		expect(isImageElement(el as CanvasElement)).toBe(false);
		expect(isStickerElement(el as CanvasElement)).toBe(false);
	});

	it("isStickerElement identifies sticker elements", () => {
		const el = createStickerElement("sticker.png");
		expect(isStickerElement(el)).toBe(true);
		expect(isTextElement(el as CanvasElement)).toBe(false);
		expect(isImageElement(el as CanvasElement)).toBe(false);
		expect(isShapeElement(el as CanvasElement)).toBe(false);
	});
});

describe("createTextElement", () => {
	it("produces a valid text element with required fields", () => {
		const el: TextElement = createTextElement();
		expect(el.type).toBe("text");
		expect(typeof el.id).toBe("string");
		expect(el.id.length).toBeGreaterThan(0);
		expect(typeof el.text).toBe("string");
		expect(typeof el.fontFamily).toBe("string");
		expect(typeof el.fontSize).toBe("number");
		expect(el.fontSize).toBeGreaterThan(0);
		expect(["left", "center", "right"]).toContain(el.textAlign);
		expect(el.opacity).toBeGreaterThanOrEqual(0);
		expect(el.opacity).toBeLessThanOrEqual(1);
		expect(typeof el.locked).toBe("boolean");
		expect(el.rotation).toBe(0);
	});

	it("applies overrides", () => {
		const el = createTextElement({ text: "Hello World", fontSize: 72, color: "#ff0000" });
		expect(el.text).toBe("Hello World");
		expect(el.fontSize).toBe(72);
		expect(el.color).toBe("#ff0000");
	});

	it("generates unique ids for each call", () => {
		const a = createTextElement();
		const b = createTextElement();
		expect(a.id).not.toBe(b.id);
	});
});

describe("createImageElement", () => {
	it("produces a valid image element", () => {
		const el: ImageElement = createImageElement("photo.jpg");
		expect(el.type).toBe("image");
		expect(el.src).toBe("photo.jpg");
		expect(el.assetId).toBeNull();
		expect(el.cropX).toBe(0);
		expect(el.cropY).toBe(0);
		expect(el.cropWidth).toBe(0);
		expect(el.cropHeight).toBe(0);
		expect(el.filters.brightness).toBe(100);
		expect(el.filters.contrast).toBe(100);
		expect(el.filters.saturation).toBe(100);
		expect(el.filters.blur).toBe(0);
		expect(el.filters.grayscale).toBe(0);
		expect(el.filters.sepia).toBe(0);
	});

	it("applies overrides", () => {
		const el = createImageElement("bg.png", { assetId: "asset-42", width: 800 });
		expect(el.assetId).toBe("asset-42");
		expect(el.width).toBe(800);
		expect(el.src).toBe("bg.png");
	});
});

describe("createShapeElement", () => {
	it("produces a valid shape element", () => {
		const el: ShapeElement = createShapeElement();
		expect(el.type).toBe("shape");
		expect(el.shape).toBe("rectangle");
		expect(typeof el.fillColor).toBe("string");
		expect(typeof el.strokeColor).toBe("string");
		expect(el.strokeWidth).toBeGreaterThanOrEqual(0);
		expect(el.cornerRadius).toBeGreaterThanOrEqual(0);
	});

	it("applies shape override", () => {
		const el = createShapeElement({ shape: "star", fillColor: "#ffff00" });
		expect(el.shape).toBe("star");
		expect(el.fillColor).toBe("#ffff00");
	});
});

describe("createStickerElement", () => {
	it("produces a valid sticker element", () => {
		const el: StickerElement = createStickerElement("emoji.png");
		expect(el.type).toBe("sticker");
		expect(el.src).toBe("emoji.png");
		expect(el.width).toBeGreaterThan(0);
		expect(el.height).toBeGreaterThan(0);
	});
});

describe("createCanvasConfig", () => {
	it("creates instagram preset correctly", () => {
		const cfg = createCanvasConfig("instagram");
		expect(cfg.width).toBe(1080);
		expect(cfg.height).toBe(1080);
		expect(typeof cfg.backgroundColor).toBe("string");
		expect(cfg.backgroundImage).toBeNull();
	});

	it("creates youtube preset correctly", () => {
		const cfg = createCanvasConfig("youtube");
		expect(cfg.width).toBe(1920);
		expect(cfg.height).toBe(1080);
	});

	it("creates story preset correctly", () => {
		const cfg = createCanvasConfig("story");
		expect(cfg.width).toBe(1080);
		expect(cfg.height).toBe(1920);
	});

	it("creates og preset correctly", () => {
		const cfg = createCanvasConfig("og");
		expect(cfg.width).toBe(1200);
		expect(cfg.height).toBe(630);
	});

	it("defaults to instagram preset", () => {
		const cfg = createCanvasConfig();
		expect(cfg.width).toBe(CANVAS_PRESETS.instagram.width);
		expect(cfg.height).toBe(CANVAS_PRESETS.instagram.height);
	});
});

describe("createProject", () => {
	it("creates a project with correct defaults", () => {
		const proj = createProject("My Design");
		expect(proj.name).toBe("My Design");
		expect(typeof proj.id).toBe("string");
		expect(Array.isArray(proj.elements)).toBe(true);
		expect(proj.elements).toHaveLength(0);
		expect(proj.selectedElementId).toBeNull();
		expect(proj.canvas.width).toBe(1080);
		expect(proj.canvas.height).toBe(1080);
	});

	it("uses the specified preset", () => {
		const proj = createProject("YouTube Thumb", "youtube");
		expect(proj.canvas.width).toBe(1920);
		expect(proj.canvas.height).toBe(1080);
	});

	it("generates unique ids", () => {
		const a = createProject("A");
		const b = createProject("B");
		expect(a.id).not.toBe(b.id);
	});
});
