import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

const INDEX_FILE = "library.json";
const LIBRARY_VERSION = 1;

export interface Track {
	id: string;
	name: string;
	prompt: string;
	mood: string;
	durationSeconds: number;
	bpm: number;
	fileName: string;
	filePath: string;
	fileSize: number;
	createdAt: number;
}

interface LibraryIndex {
	version: number;
	tracks: Track[];
}

export class MusicLibrary {
	private dir: string;
	private index: LibraryIndex;

	constructor(dir: string) {
		this.dir = dir;
		fs.mkdirSync(dir, { recursive: true });

		const indexPath = path.join(dir, INDEX_FILE);
		if (fs.existsSync(indexPath)) {
			try {
				const raw = fs.readFileSync(indexPath, "utf-8");
				this.index = JSON.parse(raw);
			} catch {
				this.index = { version: LIBRARY_VERSION, tracks: [] };
			}
		} else {
			this.index = { version: LIBRARY_VERSION, tracks: [] };
		}
	}

	list(): Track[] {
		return [...this.index.tracks];
	}

	add(meta: Omit<Track, "id" | "fileName" | "filePath" | "fileSize" | "createdAt">, audioData: Buffer): Track {
		const id = crypto.randomUUID();
		const fileName = `${id}.mp3`;
		const filePath = path.join(this.dir, fileName);

		fs.writeFileSync(filePath, audioData);
		const stat = fs.statSync(filePath);

		const track: Track = {
			id,
			name: meta.name,
			prompt: meta.prompt,
			mood: meta.mood,
			durationSeconds: meta.durationSeconds,
			bpm: meta.bpm,
			fileName,
			filePath,
			fileSize: stat.size,
			createdAt: Date.now(),
		};

		this.index.tracks.unshift(track);
		this.flush();
		return track;
	}

	remove(id: string): boolean {
		const idx = this.index.tracks.findIndex((t) => t.id === id);
		if (idx === -1) return false;

		const track = this.index.tracks[idx];
		try { fs.unlinkSync(track.filePath); } catch { /* ok */ }

		this.index.tracks.splice(idx, 1);
		this.flush();
		return true;
	}

	trackPath(id: string): string | null {
		const track = this.index.tracks.find((t) => t.id === id);
		if (!track) return null;
		return track.filePath;
	}

	private flush(): void {
		const indexPath = path.join(this.dir, INDEX_FILE);
		fs.writeFileSync(indexPath, JSON.stringify(this.index, null, "\t"));
	}
}
