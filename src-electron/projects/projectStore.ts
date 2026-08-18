import { v4 as uuid } from "uuid";
import type Database from "better-sqlite3";

let _lastMs = 0;
function nowIso(): string {
	// Use monotonically increasing milliseconds to guarantee strict ordering
	const ms = Math.max(Date.now(), _lastMs + 1);
	_lastMs = ms;
	return new Date(ms).toISOString();
}

export interface Project {
	id: string;
	name: string;
	description: string;
	thumbnailPath: string | null;
	tags: string[];
	beatlabStatePath: string | null;
	videoStatePath: string | null;
	imagelabStatePath: string | null;
	soundlabStatePath: string | null;
	createdAt: string;
	updatedAt: string;
}

interface ProjectRow {
	id: string;
	name: string;
	description: string;
	thumbnail_path: string | null;
	tags: string;
	beatlab_state_path: string | null;
	video_state_path: string | null;
	imagelab_state_path: string | null;
	soundlab_state_path: string | null;
	created_at: string;
	updated_at: string;
}

function rowToProject(row: ProjectRow): Project {
	return {
		id: row.id,
		name: row.name,
		description: row.description,
		thumbnailPath: row.thumbnail_path,
		tags: JSON.parse(row.tags),
		beatlabStatePath: row.beatlab_state_path,
		videoStatePath: row.video_state_path,
		imagelabStatePath: row.imagelab_state_path,
		soundlabStatePath: row.soundlab_state_path,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

export class ProjectStore {
	constructor(private db: Database.Database) {}

	list(filter?: { search?: string; limit?: number }): Project[] {
		let sql = "SELECT * FROM projects";
		const params: unknown[] = [];

		if (filter?.search) {
			sql += " WHERE name LIKE ?";
			params.push(`%${filter.search}%`);
		}

		sql += " ORDER BY updated_at DESC";

		if (filter?.limit) {
			sql += " LIMIT ?";
			params.push(filter.limit);
		}

		const rows = this.db.prepare(sql).all(...params) as ProjectRow[];
		return rows.map(rowToProject);
	}

	get(id: string): Project | null {
		const row = this.db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
		return row ? rowToProject(row) : null;
	}

	create(data: { name: string; description?: string }): Project {
		const id = uuid();
		const now = nowIso();
		this.db.prepare(`
			INSERT INTO projects (id, name, description, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?)
		`).run(id, data.name, data.description ?? "", now, now);
		return this.get(id)!;
	}

	update(id: string, changes: Partial<Omit<Project, "id" | "createdAt">>): Project {
		const now = nowIso();
		const setClauses: string[] = ["updated_at = ?"];
		const params: unknown[] = [now];

		if (changes.name !== undefined) { setClauses.push("name = ?"); params.push(changes.name); }
		if (changes.description !== undefined) { setClauses.push("description = ?"); params.push(changes.description); }
		if (changes.thumbnailPath !== undefined) { setClauses.push("thumbnail_path = ?"); params.push(changes.thumbnailPath); }
		if (changes.tags !== undefined) { setClauses.push("tags = ?"); params.push(JSON.stringify(changes.tags)); }
		if (changes.beatlabStatePath !== undefined) { setClauses.push("beatlab_state_path = ?"); params.push(changes.beatlabStatePath); }
		if (changes.videoStatePath !== undefined) { setClauses.push("video_state_path = ?"); params.push(changes.videoStatePath); }
		if (changes.imagelabStatePath !== undefined) { setClauses.push("imagelab_state_path = ?"); params.push(changes.imagelabStatePath); }
		if (changes.soundlabStatePath !== undefined) { setClauses.push("soundlab_state_path = ?"); params.push(changes.soundlabStatePath); }

		params.push(id);
		this.db.prepare(`UPDATE projects SET ${setClauses.join(", ")} WHERE id = ?`).run(...params);
		return this.get(id)!;
	}

	delete(id: string): boolean {
		const result = this.db.prepare("DELETE FROM projects WHERE id = ?").run(id);
		return result.changes > 0;
	}
}
