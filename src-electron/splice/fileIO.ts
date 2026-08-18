import path from "node:path";
import fs from "node:fs";

export function readAudioFile(filePath: string): Buffer {
	return fs.readFileSync(filePath);
}

export function saveAudioFile(filePath: string, data: Buffer): void {
	const dir = path.dirname(filePath);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(filePath, data);
}

export interface SpliceProjectMeta {
	id: string;
	name: string;
	trackCount: number;
	updatedAt: number;
}

export class SpliceProjectStore {
	private dir: string;

	constructor(dir: string) {
		this.dir = dir;
		fs.mkdirSync(dir, { recursive: true });
	}

	list(): SpliceProjectMeta[] {
		const files = fs.readdirSync(this.dir).filter((f) => f.endsWith(".json"));
		const metas: SpliceProjectMeta[] = [];
		for (const file of files) {
			try {
				const raw = fs.readFileSync(path.join(this.dir, file), "utf-8");
				const project = JSON.parse(raw);
				metas.push({
					id: project.id,
					name: project.name ?? "Untitled",
					trackCount: project.tracks?.length ?? 0,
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
}
