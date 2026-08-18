import { describe, it, expect } from "vitest";
import { TEMPLATES, getTemplatesByCategory } from "./templates";
import type { TemplateCategory } from "./types";

const ALL_CATEGORIES: TemplateCategory[] = [
	"meme",
	"instagram",
	"youtube-thumbnail",
	"story",
	"quote-card",
	"announcement",
	"music-cover",
	"podcast-cover",
	"twitter",
	"flyer",
];

describe("TEMPLATES", () => {
	it("has at least 40 templates", () => {
		expect(TEMPLATES.length).toBeGreaterThanOrEqual(40);
	});

	it("every template has a non-empty id, name, and category", () => {
		for (const t of TEMPLATES) {
			expect(t.id).toBeTruthy();
			expect(t.name).toBeTruthy();
			expect(ALL_CATEGORIES).toContain(t.category);
		}
	});

	it("every template has at least one element", () => {
		for (const t of TEMPLATES) {
			expect(t.elements.length).toBeGreaterThanOrEqual(1);
		}
	});

	it("every template has valid canvas dimensions (positive width and height)", () => {
		for (const t of TEMPLATES) {
			expect(t.canvas.width).toBeGreaterThan(0);
			expect(t.canvas.height).toBeGreaterThan(0);
			expect(t.canvas.backgroundColor).toBeTruthy();
		}
	});

	it("meme templates use 1080×1080 canvas", () => {
		const memes = TEMPLATES.filter((t) => t.category === "meme");
		for (const t of memes) {
			expect(t.canvas.width).toBe(1080);
			expect(t.canvas.height).toBe(1080);
		}
	});

	it("youtube-thumbnail templates use 1920×1080 canvas", () => {
		const yt = TEMPLATES.filter((t) => t.category === "youtube-thumbnail");
		for (const t of yt) {
			expect(t.canvas.width).toBe(1920);
			expect(t.canvas.height).toBe(1080);
		}
	});

	it("story templates use 1080×1920 canvas", () => {
		const stories = TEMPLATES.filter((t) => t.category === "story");
		for (const t of stories) {
			expect(t.canvas.width).toBe(1080);
			expect(t.canvas.height).toBe(1920);
		}
	});

	it("all template ids are unique", () => {
		const ids = TEMPLATES.map((t) => t.id);
		const unique = new Set(ids);
		expect(unique.size).toBe(ids.length);
	});

	it("all elements have valid base properties", () => {
		for (const t of TEMPLATES) {
			for (const el of t.elements) {
				expect(el.id).toBeTruthy();
				expect(el.type).toBeTruthy();
				expect(typeof el.x).toBe("number");
				expect(typeof el.y).toBe("number");
				expect(el.width).toBeGreaterThan(0);
				expect(el.height).toBeGreaterThan(0);
			}
		}
	});
});

describe("getTemplatesByCategory", () => {
	it("returns only templates matching the requested category", () => {
		for (const cat of ALL_CATEGORIES) {
			const result = getTemplatesByCategory(cat);
			expect(result.every((t) => t.category === cat)).toBe(true);
		}
	});

	it("every category has at least 2 templates", () => {
		for (const cat of ALL_CATEGORIES) {
			const result = getTemplatesByCategory(cat);
			expect(result.length).toBeGreaterThanOrEqual(2);
		}
	});

	it("total count across all categories equals TEMPLATES length", () => {
		const total = ALL_CATEGORIES.reduce(
			(sum, cat) => sum + getTemplatesByCategory(cat).length,
			0,
		);
		expect(total).toBe(TEMPLATES.length);
	});
});
