import path from "node:path";
import fs from "node:fs";

import { CacheError } from "../error";

const INDEX_FILENAME = "index.json";
const CACHE_VERSION = 1;
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB

export interface CachedSegmentMeta {
	segment_id: string;
	source_path: string;
	filename: string;
	byte_size: number;
	duration_ms: number;
	codec: string;
	hw_encoder: string | null;
	created_at: number;
	last_accessed: number;
}

interface CacheIndex {
	version: number;
	segments: Record<string, CachedSegmentMeta>;
	total_bytes: number;
	max_bytes: number;
}

export interface CacheStats {
	segment_count: number;
	total_bytes: number;
	max_bytes: number;
	usage_percent: number;
}

export class CacheManager {
	private rootDir: string;
	private index: CacheIndex;

	constructor(rootDir: string) {
		this.rootDir = rootDir;
		fs.mkdirSync(rootDir, { recursive: true });

		const indexPath = path.join(rootDir, INDEX_FILENAME);
		if (fs.existsSync(indexPath)) {
			try {
				const raw = fs.readFileSync(indexPath, "utf-8");
				this.index = JSON.parse(raw);
			} catch {
				this.index = this.defaultIndex();
			}
		} else {
			this.index = this.defaultIndex();
		}
	}

	private defaultIndex(): CacheIndex {
		return {
			version: CACHE_VERSION,
			segments: {},
			total_bytes: 0,
			max_bytes: DEFAULT_MAX_BYTES,
		};
	}

	root(): string {
		return this.rootDir;
	}

	segmentPath(segmentId: string): string {
		return path.join(this.rootDir, `${segmentId}.mp4`);
	}

	has(segmentId: string): boolean {
		if (!(segmentId in this.index.segments)) return false;
		return fs.existsSync(this.segmentPath(segmentId));
	}

	get(segmentId: string): CachedSegmentMeta | null {
		const meta = this.index.segments[segmentId];
		if (!meta) return null;

		if (!fs.existsSync(this.segmentPath(segmentId))) {
			this.index.total_bytes = Math.max(0, this.index.total_bytes - meta.byte_size);
			delete this.index.segments[segmentId];
			return null;
		}

		meta.last_accessed = nowUnix();
		return { ...meta };
	}

	put(meta: CachedSegmentMeta): void {
		const old = this.index.segments[meta.segment_id];
		if (old) {
			this.index.total_bytes = Math.max(0, this.index.total_bytes - old.byte_size);
			const oldPath = path.join(this.rootDir, old.filename);
			try { fs.unlinkSync(oldPath); } catch { /* ok */ }
		}

		this.index.total_bytes += meta.byte_size;
		this.index.segments[meta.segment_id] = meta;
		this.flushIndex();
		this.evictToLimit();
	}

	remove(segmentId: string): void {
		const meta = this.index.segments[segmentId];
		if (!meta) return;
		this.index.total_bytes = Math.max(0, this.index.total_bytes - meta.byte_size);
		delete this.index.segments[segmentId];
		const filePath = path.join(this.rootDir, meta.filename);
		try { fs.unlinkSync(filePath); } catch { /* ok */ }
		this.flushIndex();
	}

	evictToLimit(): number {
		let freed = 0;

		while (this.index.total_bytes > this.index.max_bytes) {
			const entries = Object.values(this.index.segments);
			if (entries.length === 0) break;

			let lru = entries[0];
			for (const entry of entries) {
				if (entry.last_accessed < lru.last_accessed) lru = entry;
			}

			this.index.total_bytes = Math.max(0, this.index.total_bytes - lru.byte_size);
			freed += lru.byte_size;
			const filePath = path.join(this.rootDir, lru.filename);
			try { fs.unlinkSync(filePath); } catch { /* ok */ }
			delete this.index.segments[lru.segment_id];
		}

		if (freed > 0) this.flushIndex();
		return freed;
	}

	stats(): CacheStats {
		const usage = this.index.max_bytes > 0
			? (this.index.total_bytes / this.index.max_bytes) * 100
			: 0;
		return {
			segment_count: Object.keys(this.index.segments).length,
			total_bytes: this.index.total_bytes,
			max_bytes: this.index.max_bytes,
			usage_percent: usage,
		};
	}

	setMaxBytes(max: number): void {
		this.index.max_bytes = max;
	}

	private flushIndex(): void {
		const indexPath = path.join(this.rootDir, INDEX_FILENAME);
		try {
			fs.writeFileSync(indexPath, JSON.stringify(this.index, null, 2));
		} catch (e) {
			throw new CacheError(`Failed to write cache index: ${e}`);
		}
	}
}

function nowUnix(): number {
	return Math.floor(Date.now() / 1000);
}
