import path from "node:path";
import fs from "node:fs";
import { app } from "electron";
import type { SampleStore, SampleCategory } from "./sampleStore";

interface ManifestEntry {
	file: string;
	name: string;
	category: string;
	packName: string;
	tags: string[];
}

function getBuiltinSamplesDir(): string {
	if (app.isPackaged) {
		return path.join(process.resourcesPath, "samples");
	}
	return path.join(app.getAppPath(), "assets", "samples");
}

export async function seedBuiltinSamples(sampleStore: SampleStore): Promise<number> {
	const existing = sampleStore.list({ isBuiltin: true });
	if (existing.length > 0) return 0;

	const samplesDir = getBuiltinSamplesDir();
	const manifestPath = path.join(samplesDir, "manifest.json");

	if (!fs.existsSync(manifestPath)) {
		console.warn("[seed] No manifest.json found at", manifestPath);
		return 0;
	}

	const manifest: ManifestEntry[] = JSON.parse(
		fs.readFileSync(manifestPath, "utf-8"),
	);

	let imported = 0;
	for (const entry of manifest) {
		const filePath = path.join(samplesDir, entry.file);
		if (!fs.existsSync(filePath)) continue;

		const stat = fs.statSync(filePath);
		const durationMs = estimateDurationMs(stat.size);

		try {
			await sampleStore.importSample(filePath, {
				durationMs,
				fileSize: stat.size,
				bpm: null,
				key: null,
			}, {
				name: entry.name,
				category: entry.category as SampleCategory,
				tags: entry.tags,
				isBuiltin: true,
				packName: entry.packName,
			});
			imported++;
		} catch (err) {
			console.warn(`[seed] Failed to import ${entry.file}:`, err);
		}
	}

	console.log(`[seed] Imported ${imported} built-in samples`);
	return imported;
}

function estimateDurationMs(fileSize: number): number {
	// 16-bit mono 44100Hz WAV: 44 byte header + 2 bytes per sample
	const dataBytes = Math.max(0, fileSize - 44);
	const samples = dataBytes / 2;
	return Math.round((samples / 44100) * 1000);
}
