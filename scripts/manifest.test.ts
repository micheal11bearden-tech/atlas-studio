import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const SAMPLES_DIR = path.resolve(__dirname, "../assets/samples");
const MANIFEST_PATH = path.join(SAMPLES_DIR, "manifest.json");

interface ManifestEntry {
	file: string;
	name: string;
	category: string;
	packName: string;
	tags: string[];
}

describe("sample manifest", () => {
	it("manifest.json exists", () => {
		expect(fs.existsSync(MANIFEST_PATH)).toBe(true);
	});

	it("manifest is valid JSON with array of entries", () => {
		const raw = fs.readFileSync(MANIFEST_PATH, "utf-8");
		const manifest: ManifestEntry[] = JSON.parse(raw);
		expect(Array.isArray(manifest)).toBe(true);
		expect(manifest.length).toBeGreaterThan(100);
	});

	it("every entry has required fields", () => {
		const manifest: ManifestEntry[] = JSON.parse(
			fs.readFileSync(MANIFEST_PATH, "utf-8"),
		);
		for (const entry of manifest) {
			expect(entry.file).toBeTruthy();
			expect(entry.name).toBeTruthy();
			expect(entry.category).toBeTruthy();
			expect(entry.packName).toBeTruthy();
			expect(Array.isArray(entry.tags)).toBe(true);
		}
	});

	it("every referenced WAV file exists on disk", () => {
		const manifest: ManifestEntry[] = JSON.parse(
			fs.readFileSync(MANIFEST_PATH, "utf-8"),
		);
		for (const entry of manifest) {
			const filePath = path.join(SAMPLES_DIR, entry.file);
			expect(fs.existsSync(filePath), `Missing: ${entry.file}`).toBe(true);
		}
	});

	it("drum samples cover all 5 kits", () => {
		const manifest: ManifestEntry[] = JSON.parse(
			fs.readFileSync(MANIFEST_PATH, "utf-8"),
		);
		const kitNames = new Set(
			manifest
				.filter((e) => e.file.startsWith("drums/"))
				.map((e) => e.packName),
		);
		expect(kitNames.size).toBe(5);
		expect(kitNames.has("808 Kit")).toBe(true);
		expect(kitNames.has("Trap Kit")).toBe(true);
		expect(kitNames.has("LoFi Kit")).toBe(true);
		expect(kitNames.has("Acoustic Kit")).toBe(true);
		expect(kitNames.has("Electronic Kit")).toBe(true);
	});

	it("has melodic and SFX samples", () => {
		const manifest: ManifestEntry[] = JSON.parse(
			fs.readFileSync(MANIFEST_PATH, "utf-8"),
		);
		const melodic = manifest.filter((e) => e.file.startsWith("melodic/"));
		const sfx = manifest.filter((e) => e.file.startsWith("sfx/"));
		expect(melodic.length).toBeGreaterThanOrEqual(15);
		expect(sfx.length).toBeGreaterThanOrEqual(30);
	});
});
