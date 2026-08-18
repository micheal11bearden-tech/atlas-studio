import { describe, it, expect } from "vitest";
import {
	buildGenerateImageRequest,
	buildEditImageRequest,
	buildSuggestTextRequest,
	parseGenerateImageResponse,
	parseEditImageResponse,
	parseSuggestTextResponse,
} from "./aiActions";
import type { ImageFilters } from "./types";

const baseFilters: ImageFilters = {
	brightness: 100,
	contrast: 100,
	saturation: 100,
	blur: 0,
	grayscale: 0,
	sepia: 0,
};

// ── Request Builders ──────────────────────────────────────

describe("buildGenerateImageRequest", () => {
	it("produces a valid AiRequest shape", () => {
		const req = buildGenerateImageRequest("a neon city at night", 1080, 1080);
		expect(req.module).toBe("image-lab");
		expect(req.action).toBe("generate_image");
		expect(req.prompt).toBe("a neon city at night");
		expect(req.estimatedCredits).toBe(4);
		expect(req.context.canvasWidth).toBe(1080);
		expect(req.context.canvasHeight).toBe(1080);
	});

	it("passes through arbitrary canvas dimensions", () => {
		const req = buildGenerateImageRequest("landscape", 1920, 1080);
		expect(req.context.canvasWidth).toBe(1920);
		expect(req.context.canvasHeight).toBe(1080);
	});
});

describe("buildEditImageRequest", () => {
	it("produces a valid AiRequest with filters and description", () => {
		const req = buildEditImageRequest("make it more dramatic", baseFilters, "a photo of mountains");
		expect(req.module).toBe("image-lab");
		expect(req.action).toBe("edit_image");
		expect(req.prompt).toBe("make it more dramatic");
		expect(req.estimatedCredits).toBe(3);
		expect(req.context.currentFilters).toBe(baseFilters);
		expect(req.context.elementDescription).toBe("a photo of mountains");
	});
});

describe("buildSuggestTextRequest", () => {
	it("produces a valid AiRequest with purpose and existing texts", () => {
		const existing = ["Buy Now", "Limited Offer"];
		const req = buildSuggestTextRequest("catchy headline for sale", "instagram", existing);
		expect(req.module).toBe("image-lab");
		expect(req.action).toBe("suggest_text");
		expect(req.prompt).toBe("catchy headline for sale");
		expect(req.estimatedCredits).toBe(1);
		expect(req.context.purpose).toBe("instagram");
		expect(req.context.existingTexts).toBe(existing);
	});

	it("works with empty existing texts", () => {
		const req = buildSuggestTextRequest("meme caption", "meme", []);
		expect(req.context.existingTexts).toEqual([]);
	});
});

// ── Response Parsers ──────────────────────────────────────

describe("parseGenerateImageResponse", () => {
	it("parses valid response", () => {
		const data = {
			imageUrl: "https://example.com/image.png",
			revisedPrompt: "a neon city at night with lights",
		};
		const result = parseGenerateImageResponse(data);
		expect(result.imageUrl).toBe("https://example.com/image.png");
		expect(result.revisedPrompt).toBe("a neon city at night with lights");
	});

	it("returns empty strings for missing fields", () => {
		const result = parseGenerateImageResponse({});
		expect(result.imageUrl).toBe("");
		expect(result.revisedPrompt).toBe("");
	});

	it("returns fallback for null", () => {
		const result = parseGenerateImageResponse(null);
		expect(result.imageUrl).toBe("");
		expect(result.revisedPrompt).toBe("");
	});

	it("returns fallback for non-object", () => {
		const result = parseGenerateImageResponse("bad");
		expect(result.imageUrl).toBe("");
	});
});

describe("parseEditImageResponse", () => {
	it("parses valid filter response", () => {
		const data = {
			filters: { brightness: 130, contrast: 110, blur: 2 },
			suggestion: "Increased brightness for a brighter look",
		};
		const result = parseEditImageResponse(data);
		expect(result.filters.brightness).toBe(130);
		expect(result.filters.contrast).toBe(110);
		expect(result.filters.blur).toBe(2);
		expect(result.filters.saturation).toBeUndefined();
		expect(result.suggestion).toBe("Increased brightness for a brighter look");
	});

	it("clamps brightness to 0-200", () => {
		const data = { filters: { brightness: 999 }, suggestion: "" };
		const result = parseEditImageResponse(data);
		expect(result.filters.brightness).toBe(200);
	});

	it("clamps brightness floor to 0", () => {
		const data = { filters: { brightness: -50 }, suggestion: "" };
		const result = parseEditImageResponse(data);
		expect(result.filters.brightness).toBe(0);
	});

	it("clamps blur to 0-20", () => {
		const data = { filters: { blur: 100 }, suggestion: "" };
		const result = parseEditImageResponse(data);
		expect(result.filters.blur).toBe(20);
	});

	it("clamps grayscale to 0-100", () => {
		const data = { filters: { grayscale: 150, sepia: -5 }, suggestion: "" };
		const result = parseEditImageResponse(data);
		expect(result.filters.grayscale).toBe(100);
		expect(result.filters.sepia).toBe(0);
	});

	it("returns empty filters and suggestion for null", () => {
		const result = parseEditImageResponse(null);
		expect(result.filters).toEqual({});
		expect(result.suggestion).toBe("");
	});

	it("handles missing filters key gracefully", () => {
		const result = parseEditImageResponse({ suggestion: "looks good" });
		expect(result.filters).toEqual({});
		expect(result.suggestion).toBe("looks good");
	});

	it("ignores unknown filter keys", () => {
		const data = { filters: { brightness: 120, unknownProp: 99 }, suggestion: "" };
		const result = parseEditImageResponse(data);
		expect(result.filters.brightness).toBe(120);
		expect((result.filters as Record<string, unknown>).unknownProp).toBeUndefined();
	});
});

describe("parseSuggestTextResponse", () => {
	it("parses valid text response", () => {
		const data = {
			texts: ["Level Up", "Gear built for champions", "Shop now"],
			headline: "Level Up",
			subtitle: "Gear built for champions",
		};
		const result = parseSuggestTextResponse(data);
		expect(result.texts).toEqual(["Level Up", "Gear built for champions", "Shop now"]);
		expect(result.headline).toBe("Level Up");
		expect(result.subtitle).toBe("Gear built for champions");
	});

	it("filters out non-string entries from texts array", () => {
		const data = {
			texts: ["Valid", 42, null, "Also valid"],
			headline: "Valid",
			subtitle: "Also valid",
		};
		const result = parseSuggestTextResponse(data);
		expect(result.texts).toEqual(["Valid", "Also valid"]);
	});

	it("returns empty texts array when texts is missing", () => {
		const data = { headline: "Hello", subtitle: "World" };
		const result = parseSuggestTextResponse(data);
		expect(result.texts).toEqual([]);
		expect(result.headline).toBe("Hello");
		expect(result.subtitle).toBe("World");
	});

	it("returns fallback for null", () => {
		const result = parseSuggestTextResponse(null);
		expect(result.texts).toEqual([]);
		expect(result.headline).toBe("");
		expect(result.subtitle).toBe("");
	});

	it("returns empty strings for missing headline and subtitle", () => {
		const data = { texts: ["Only text"] };
		const result = parseSuggestTextResponse(data);
		expect(result.headline).toBe("");
		expect(result.subtitle).toBe("");
	});

	it("handles non-array texts gracefully", () => {
		const data = { texts: "not an array", headline: "H", subtitle: "S" };
		const result = parseSuggestTextResponse(data);
		expect(result.texts).toEqual([]);
	});
});
