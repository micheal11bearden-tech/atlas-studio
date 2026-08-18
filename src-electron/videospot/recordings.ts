import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import crypto from "node:crypto";

export interface RecordingMeta {
	id: string;
	name: string;
	filename: string;
	durationMs: number;
	sizeBytes: number;
	createdAt: number;
}

const INDEX_FILE = "recordings.json";

export class RecordingsStore {
	private dir: string;
	private index: RecordingMeta[] = [];

	constructor(dir: string) {
		this.dir = dir;
		fs.mkdirSync(dir, { recursive: true });
		this.loadIndex();
	}

	private indexPath(): string {
		return path.join(this.dir, INDEX_FILE);
	}

	private loadIndex(): void {
		try {
			const raw = fs.readFileSync(this.indexPath(), "utf-8");
			this.index = JSON.parse(raw);
		} catch {
			this.index = [];
		}
	}

	private saveIndex(): void {
		fs.writeFileSync(this.indexPath(), JSON.stringify(this.index, null, "\t"));
	}

	async save(
		name: string,
		data: Buffer,
		durationMs: number,
	): Promise<RecordingMeta> {
		const id = crypto.randomUUID();
		const filename = `${id}.webm`;
		const filePath = path.join(this.dir, filename);

		await fsp.writeFile(filePath, data);

		const meta: RecordingMeta = {
			id,
			name,
			filename,
			durationMs,
			sizeBytes: data.byteLength,
			createdAt: Date.now(),
		};

		this.index.unshift(meta);
		this.saveIndex();
		return meta;
	}

	list(): RecordingMeta[] {
		return [...this.index];
	}

	remove(id: string): boolean {
		const entry = this.index.find((r) => r.id === id);
		if (!entry) return false;

		const filePath = path.join(this.dir, entry.filename);
		try {
			fs.unlinkSync(filePath);
		} catch {
			// file already gone
		}

		this.index = this.index.filter((r) => r.id !== id);
		this.saveIndex();
		return true;
	}

	getPath(id: string): string | null {
		const entry = this.index.find((r) => r.id === id);
		if (!entry) return null;
		return path.join(this.dir, entry.filename);
	}
}
