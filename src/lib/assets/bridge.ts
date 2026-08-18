import { isElectron } from "../encoding/rustBridge";

export interface AssetMetadata {
	bpm: number | null;
	key: string | null;
	scale: string | null;
	mood: string | null;
	sourceModule: "beat-lab" | "video-studio" | "image-lab" | "sound-lab" | "import";
	aiGenerated: boolean;
	creditsCost: number;
}

export interface Asset {
	id: string;
	type: "audio" | "video" | "image";
	subtype: string;
	name: string;
	filePath: string;
	fileSize: number;
	durationMs: number | null;
	width: number | null;
	height: number | null;
	mimeType: string;
	metadata: AssetMetadata;
	projectId: string | null;
	tags: string[];
	isFavorite: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface AssetFilter {
	type?: string;
	subtype?: string;
	projectId?: string;
	search?: string;
	favoritesOnly?: boolean;
	limit?: number;
}

export async function listAssets(filter?: AssetFilter): Promise<Asset[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("assets_list", filter) as Promise<Asset[]>;
}

export async function getAsset(id: string): Promise<Asset | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("assets_get", { id }) as Promise<Asset | null>;
}

export async function importAsset(
	filePath: string,
	data: {
		type: Asset["type"];
		subtype: string;
		name?: string;
		durationMs?: number;
		width?: number;
		height?: number;
		mimeType: string;
		metadata?: Partial<AssetMetadata>;
		projectId?: string;
		tags?: string[];
	},
): Promise<Asset> {
	if (!isElectron()) throw new Error("Asset import requires the desktop app");
	return window.atlas.invoke("assets_import", { filePath, ...data }) as Promise<Asset>;
}

export async function updateAsset(
	id: string,
	changes: Partial<Pick<Asset, "name" | "tags" | "isFavorite" | "projectId" | "metadata">>,
): Promise<Asset> {
	if (!isElectron()) throw new Error("Asset update requires the desktop app");
	return window.atlas.invoke("assets_update", { id, changes }) as Promise<Asset>;
}

export async function deleteAsset(id: string): Promise<boolean> {
	if (!isElectron()) return false;
	return window.atlas.invoke("assets_delete", { id }) as Promise<boolean>;
}
