import type { SerializedProject } from "./projectSerializer";

// ── Types ──────────────────────────────────────────────────

export interface ProjectMeta {
	id: string;
	name: string;
	createdAt: number;
	updatedAt: number;
}

export interface StoredProject extends ProjectMeta {
	data: SerializedProject;
}

// ── Database ───────────────────────────────────────────────

const DB_NAME = "atlas-beatlab";
const DB_VERSION = 1;
const STORE_NAME = "projects";

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(STORE_NAME)) {
				const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
				store.createIndex("updatedAt", "updatedAt", { unique: false });
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

function tx(db: IDBDatabase, mode: IDBTransactionMode): IDBObjectStore {
	return db.transaction(STORE_NAME, mode).objectStore(STORE_NAME);
}

// ── Public API ─────────────────────────────────────────────

export async function listProjects(): Promise<ProjectMeta[]> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const store = tx(db, "readonly");
		const index = store.index("updatedAt");
		const req = index.openCursor(null, "prev");
		const results: ProjectMeta[] = [];
		req.onsuccess = () => {
			const cursor = req.result;
			if (cursor) {
				const val = cursor.value as StoredProject;
				results.push({ id: val.id, name: val.name, createdAt: val.createdAt, updatedAt: val.updatedAt });
				cursor.continue();
			} else {
				resolve(results);
			}
		};
		req.onerror = () => reject(req.error);
	});
}

export async function loadProject(id: string): Promise<StoredProject | null> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const store = tx(db, "readonly");
		const req = store.get(id);
		req.onsuccess = () => resolve(req.result ?? null);
		req.onerror = () => reject(req.error);
	});
}

export async function saveProject(id: string, name: string, data: SerializedProject): Promise<void> {
	const db = await openDb();
	const now = Date.now();
	return new Promise((resolve, reject) => {
		const store = tx(db, "readwrite");
		const existing = store.get(id);
		existing.onsuccess = () => {
			const record: StoredProject = {
				id,
				name,
				createdAt: (existing.result as StoredProject)?.createdAt ?? now,
				updatedAt: now,
				data,
			};
			const put = store.put(record);
			put.onsuccess = () => resolve();
			put.onerror = () => reject(put.error);
		};
		existing.onerror = () => reject(existing.error);
	});
}

export async function deleteProject(id: string): Promise<void> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const store = tx(db, "readwrite");
		const req = store.delete(id);
		req.onsuccess = () => resolve();
		req.onerror = () => reject(req.error);
	});
}

export function generateProjectId(): string {
	return `prj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
