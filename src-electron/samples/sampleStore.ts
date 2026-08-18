import path from "node:path";
import fsp from "node:fs/promises";
import { v4 as uuid } from "uuid";
import type Database from "better-sqlite3";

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

interface SampleRow {
	id: string;
	name: string;
	file_path: string;
	category: string;
	tags: string;
	bpm: number | null;
	key: string | null;
	duration_ms: number;
	file_size: number;
	is_builtin: number;
	is_user: number;
	pack_name: string | null;
	created_at: string;
}

function rowToSample(row: SampleRow): Sample {
	return {
		id: row.id,
		name: row.name,
		filePath: row.file_path,
		category: row.category as SampleCategory,
		tags: JSON.parse(row.tags || "[]"),
		bpm: row.bpm,
		key: row.key,
		durationMs: row.duration_ms,
		fileSize: row.file_size,
		isBuiltin: row.is_builtin === 1,
		isUser: row.is_user === 1,
		packName: row.pack_name,
		createdAt: row.created_at,
	};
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

export class SampleStore {
	private db: Database.Database;
	private storageDir: string;

	constructor(db: Database.Database, storageDir: string) {
		this.db = db;
		this.storageDir = storageDir;
	}

	async importSample(
		filePath: string,
		analysis: SampleAnalysis,
		opts?: {
			name?: string;
			category?: SampleCategory;
			tags?: string[];
			isBuiltin?: boolean;
			packName?: string;
		},
	): Promise<Sample> {
		const id = uuid();
		const ext = path.extname(filePath);
		const destPath = path.join(this.storageDir, `${id}${ext}`);

		await fsp.mkdir(this.storageDir, { recursive: true });
		await fsp.copyFile(filePath, destPath);

		const name = opts?.name ?? path.basename(filePath, ext);
		const category = opts?.category ?? this.inferCategory(name);
		const now = new Date().toISOString();

		this.db.prepare(`
			INSERT INTO sample_library (id, name, file_path, category, tags, bpm, key, duration_ms, file_size, is_builtin, is_user, pack_name, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`).run(
			id,
			name,
			destPath,
			category,
			JSON.stringify(opts?.tags ?? []),
			analysis.bpm,
			analysis.key,
			analysis.durationMs,
			analysis.fileSize,
			opts?.isBuiltin ? 1 : 0,
			opts?.isBuiltin ? 0 : 1,
			opts?.packName ?? null,
			now,
		);

		return {
			id,
			name,
			filePath: destPath,
			category,
			tags: opts?.tags ?? [],
			bpm: analysis.bpm,
			key: analysis.key,
			durationMs: analysis.durationMs,
			fileSize: analysis.fileSize,
			isBuiltin: opts?.isBuiltin ?? false,
			isUser: !(opts?.isBuiltin ?? false),
			packName: opts?.packName ?? null,
			createdAt: now,
		};
	}

	list(filter?: SampleFilter): Sample[] {
		let sql = "SELECT * FROM sample_library WHERE 1=1";
		const params: unknown[] = [];

		if (filter?.category) {
			sql += " AND category = ?";
			params.push(filter.category);
		}
		if (filter?.search) {
			sql += " AND name LIKE ?";
			params.push(`%${filter.search}%`);
		}
		if (filter?.isBuiltin !== undefined) {
			sql += " AND is_builtin = ?";
			params.push(filter.isBuiltin ? 1 : 0);
		}
		if (filter?.isUser !== undefined) {
			sql += " AND is_user = ?";
			params.push(filter.isUser ? 1 : 0);
		}
		if (filter?.packName) {
			sql += " AND pack_name = ?";
			params.push(filter.packName);
		}

		sql += " ORDER BY category, name";

		const rows = this.db.prepare(sql).all(...params) as SampleRow[];
		return rows.map(rowToSample);
	}

	search(query: string): Sample[] {
		return this.list({ search: query });
	}

	get(id: string): Sample | null {
		const row = this.db.prepare("SELECT * FROM sample_library WHERE id = ?").get(id) as SampleRow | undefined;
		return row ? rowToSample(row) : null;
	}

	async delete(id: string): Promise<boolean> {
		const sample = this.get(id);
		if (!sample) return false;

		this.db.prepare("DELETE FROM sample_library WHERE id = ?").run(id);

		try {
			await fsp.unlink(sample.filePath);
		} catch {
			// file may not exist
		}

		return true;
	}

	categories(): { category: SampleCategory; count: number }[] {
		const rows = this.db.prepare(
			"SELECT category, COUNT(*) as count FROM sample_library GROUP BY category ORDER BY category",
		).all() as { category: string; count: number }[];
		return rows.map((r) => ({ category: r.category as SampleCategory, count: r.count }));
	}

	private inferCategory(name: string): SampleCategory {
		const lower = name.toLowerCase();
		if (lower.includes("kick") || lower.includes("bd")) return "kick";
		if (lower.includes("snare") || lower.includes("sd")) return "snare";
		if (lower.includes("hat") || lower.includes("hh")) return "hihat";
		if (lower.includes("clap") || lower.includes("cp")) return "clap";
		if (lower.includes("perc") || lower.includes("conga") || lower.includes("bongo")) return "perc";
		if (lower.includes("bass")) return "bass";
		if (lower.includes("synth") || lower.includes("lead")) return "synth";
		if (lower.includes("pad") || lower.includes("atmo")) return "pad";
		if (lower.includes("fx") || lower.includes("riser") || lower.includes("sweep")) return "fx";
		if (lower.includes("vocal") || lower.includes("vox")) return "vocal";
		if (lower.includes("loop")) return "loop";
		return "one-shot";
	}
}
