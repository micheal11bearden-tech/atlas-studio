import { isElectron } from "../encoding/rustBridge";

export type SampleCategory =
	| "kick" | "snare" | "hihat" | "clap" | "perc"
	| "bass" | "synth" | "pad" | "fx"
	| "vocal" | "loop" | "one-shot";

export interface Sample {
	id: string;
	name: string;
	filePath: string;
	category: SampleCategory;
	tags: string[];
	bpm: number | null;
	key: string | null;
	durationMs: number;
	fileSize: number;
	isBuiltin: boolean;
	isUser: boolean;
	packName: string | null;
	createdAt: string;
}

export interface SampleFilter {
	category?: SampleCategory;
	search?: string;
	isBuiltin?: boolean;
	isUser?: boolean;
	packName?: string;
}

export interface SampleAnalysis {
	durationMs: number;
	fileSize: number;
	bpm: number | null;
	key: string | null;
}

export async function listSamples(filter?: SampleFilter): Promise<Sample[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("samples_list", filter) as Promise<Sample[]>;
}

export async function searchSamples(query: string): Promise<Sample[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("samples_search", { query }) as Promise<Sample[]>;
}

export async function getSample(id: string): Promise<Sample | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("samples_get", { id }) as Promise<Sample | null>;
}

export async function importSample(
	filePath: string,
	opts?: {
		name?: string;
		category?: SampleCategory;
		tags?: string[];
		packName?: string;
	},
): Promise<Sample> {
	if (!isElectron()) throw new Error("Sample import requires the desktop app");
	return window.atlas.invoke("samples_import", { filePath, ...opts }) as Promise<Sample>;
}

export async function analyzeSample(filePath: string): Promise<SampleAnalysis> {
	if (!isElectron()) throw new Error("Sample analysis requires the desktop app");
	return window.atlas.invoke("samples_analyze", { filePath }) as Promise<SampleAnalysis>;
}

export async function deleteSample(id: string): Promise<boolean> {
	if (!isElectron()) return false;
	return window.atlas.invoke("samples_delete", { id }) as Promise<boolean>;
}

export async function getSampleCategories(): Promise<{ category: SampleCategory; count: number }[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("samples_categories") as Promise<{ category: SampleCategory; count: number }[]>;
}
