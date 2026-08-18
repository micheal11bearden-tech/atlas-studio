import path from "node:path";
import fsp from "node:fs/promises";
import { v4 as uuid } from "uuid";
import type Database from "better-sqlite3";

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

interface AssetRow {
	id: string;
	type: string;
	subtype: string;
	name: string;
	file_path: string;
	file_size: number;
	duration_ms: number | null;
	width: number | null;
	height: number | null;
	mime_type: string;
	metadata_json: string;
	project_id: string | null;
	tags: string;
	is_favorite: number;
	created_at: string;
	updated_at: string;
}

function rowToAsset(row: AssetRow): Asset {
	return {
		id: row.id,
		type: row.type as Asset["type"],
		subtype: row.subtype,
		name: row.name,
		filePath: row.file_path,
		fileSize: row.file_size,
		durationMs: row.duration_ms,
		width: row.width,
		height: row.height,
		mimeType: row.mime_type,
		metadata: JSON.parse(row.metadata_json),
		projectId: row.project_id,
		tags: JSON.parse(row.tags),
		isFavorite: row.is_favorite === 1,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

const DEFAULT_METADATA: AssetMetadata = {
	bpm: null,
	key: null,
	scale: null,
	mood: null,
	sourceModule: "import",
	aiGenerated: false,
	creditsCost: 0,
};

export class AssetStore {
	constructor(
		private db: Database.Database,
		private assetsDir: string,
	) {}

	list(filter?: { type?: string; subtype?: string; projectId?: string; search?: string; favoritesOnly?: boolean; limit?: number }): Asset[] {
		let sql = "SELECT * FROM assets WHERE 1=1";
		const params: unknown[] = [];

		if (filter?.type) { sql += " AND type = ?"; params.push(filter.type); }
		if (filter?.subtype) { sql += " AND subtype = ?"; params.push(filter.subtype); }
		if (filter?.projectId) { sql += " AND project_id = ?"; params.push(filter.projectId); }
		if (filter?.search) { sql += " AND name LIKE ?"; params.push(`%${filter.search}%`); }
		if (filter?.favoritesOnly) { sql += " AND is_favorite = 1"; }

		sql += " ORDER BY updated_at DESC";
		if (filter?.limit) { sql += " LIMIT ?"; params.push(filter.limit); }

		const rows = this.db.prepare(sql).all(...params) as AssetRow[];
		return rows.map(rowToAsset);
	}

	get(id: string): Asset | null {
		const row = this.db.prepare("SELECT * FROM assets WHERE id = ?").get(id) as AssetRow | undefined;
		return row ? rowToAsset(row) : null;
	}

	async import(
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
		const id = uuid();
		const now = new Date().toISOString();
		const typeDir = path.join(this.assetsDir, data.type);
		await fsp.mkdir(typeDir, { recursive: true });

		const ext = path.extname(filePath);
		const destPath = path.join(typeDir, `${id}${ext}`);
		await fsp.copyFile(filePath, destPath);

		const stat = await fsp.stat(destPath);
		const name = data.name ?? path.basename(filePath, ext);
		const metadata = { ...DEFAULT_METADATA, ...data.metadata };

		this.db.prepare(`
			INSERT INTO assets (id, type, subtype, name, file_path, file_size, duration_ms, width, height, mime_type, metadata_json, project_id, tags, is_favorite, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
		`).run(
			id, data.type, data.subtype, name, destPath, stat.size,
			data.durationMs ?? null, data.width ?? null, data.height ?? null,
			data.mimeType, JSON.stringify(metadata),
			data.projectId ?? null, JSON.stringify(data.tags ?? []),
			now, now,
		);

		return this.get(id)!;
	}

	update(id: string, changes: Partial<Pick<Asset, "name" | "tags" | "isFavorite" | "projectId" | "metadata">>): Asset {
		const now = new Date().toISOString();
		const setClauses: string[] = ["updated_at = ?"];
		const params: unknown[] = [now];

		if (changes.name !== undefined) { setClauses.push("name = ?"); params.push(changes.name); }
		if (changes.tags !== undefined) { setClauses.push("tags = ?"); params.push(JSON.stringify(changes.tags)); }
		if (changes.isFavorite !== undefined) { setClauses.push("is_favorite = ?"); params.push(changes.isFavorite ? 1 : 0); }
		if (changes.projectId !== undefined) { setClauses.push("project_id = ?"); params.push(changes.projectId); }
		if (changes.metadata !== undefined) { setClauses.push("metadata_json = ?"); params.push(JSON.stringify(changes.metadata)); }

		params.push(id);
		this.db.prepare(`UPDATE assets SET ${setClauses.join(", ")} WHERE id = ?`).run(...params);
		return this.get(id)!;
	}

	async delete(id: string): Promise<boolean> {
		const asset = this.get(id);
		if (!asset) return false;

		try {
			await fsp.unlink(asset.filePath);
		} catch {
			// file may already be gone
		}

		const result = this.db.prepare("DELETE FROM assets WHERE id = ?").run(id);
		return result.changes > 0;
	}
}
