import path from "node:path";
import fs from "node:fs";

export interface EditorProjectMeta {
	id: string;
	name: string;
	clipCount: number;
	updatedAt: number;
}

export class EditorProjectStore {
	private dir: string;

	constructor(dir: string) {
		this.dir = dir;
		fs.mkdirSync(dir, { recursive: true });
	}

	list(): EditorProjectMeta[] {
		const files = fs.readdirSync(this.dir).filter((f) => f.endsWith(".json"));
		const metas: EditorProjectMeta[] = [];
		for (const file of files) {
			try {
				const raw = fs.readFileSync(path.join(this.dir, file), "utf-8");
				const project = JSON.parse(raw);
				metas.push({
					id: project.id,
					name: project.name ?? "Untitled",
					clipCount: project.state?.timelineClips?.length ?? 0,
					updatedAt: fs.statSync(path.join(this.dir, file)).mtimeMs,
				});
			} catch {
				/* skip corrupt files */
			}
		}
		return metas.sort((a, b) => b.updatedAt - a.updatedAt);
	}

	save(id: string, data: string): void {
		const filePath = path.join(this.dir, `${id}.json`);
		fs.writeFileSync(filePath, data, "utf-8");
	}

	load(id: string): string | null {
		const filePath = path.join(this.dir, `${id}.json`);
		if (!fs.existsSync(filePath)) return null;
		return fs.readFileSync(filePath, "utf-8");
	}

	delete(id: string): boolean {
		const filePath = path.join(this.dir, `${id}.json`);
		if (!fs.existsSync(filePath)) return false;
		fs.unlinkSync(filePath);
		return true;
	}
}
