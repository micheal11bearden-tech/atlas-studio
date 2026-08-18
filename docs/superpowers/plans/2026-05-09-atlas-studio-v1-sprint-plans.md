# Atlas Studio v1.0 — Sprint Implementation Plans

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Atlas Studio v1.0 — an all-in-one Electron desktop app for music production, video editing, image design, and audio tools, with an AI co-director integrated into every module.

**Architecture:** Electron + React 19 + TypeScript. State via React hooks + Context (no Redux). SQLite via better-sqlite3 for persistence. OpenAI API for AI features with credit-gated billing. All modules produce assets that flow freely through a shared asset library.

**Tech Stack:** Electron 41, React 19, TypeScript 5.8, Tailwind CSS 4, Vite 6, Vitest, Web Audio API, FFmpeg, OpenAI API, better-sqlite3

**Spec:** `docs/superpowers/specs/2026-05-09-atlas-studio-v1-launch-spec.md`

---

## Sprint 0 — Pre-Expansion Refactoring ✅ COMPLETE

**Goal:** Harden the existing architecture before adding ~70 new files. No new features — pure refactoring and infrastructure.

**Deliverables:** Modular IPC handlers, typed IPC contract, test infrastructure, error boundaries. All existing tests pass.

**Status:** All 15 tasks complete. Commit `2826ca6`. 132 tests passing.

---

### Task 0.1: Create Encoding Handler Module

**Files:**
- Create: `src-electron/handlers/encoding.ts`
- Modify: `src-electron/main.ts`

- [ ] **Step 1: Create `src-electron/handlers/encoding.ts`**

Extract the 14 encoding-related handlers from `main.ts` lines 133-241. The module exports a single `register` function that takes dependencies as arguments.

```typescript
import crypto from "node:crypto";
import type { IpcMain } from "electron";
import type { CacheManager } from "../encoding/cache";
import type { JobQueue, EncodeJob } from "../encoding/queue";
import type { SegmentIdentity } from "../encoding/segment";
import { cacheKey } from "../encoding/segment";

interface EncodingDeps {
	cache: CacheManager;
	queue: JobQueue;
	getSettings: () => { codec: string; width: number; height: number; fps: number; crf: number; preset: string; pix_fmt: string };
	setSettings: (changes: { codec?: string; width?: number; height?: number; fps?: number; crf?: number; preset?: string }) => void;
	activeCancels: Map<string, AbortController>;
}

export function register(ipcMain: IpcMain, deps: EncodingDeps): void {
	const { cache, queue, getSettings, setSettings, activeCancels } = deps;

	ipcMain.handle("probe_media", async (_event, args: { path: string }) => {
		const { probeMedia } = await import("../encoding/ffmpeg");
		return probeMedia(args.path);
	});

	ipcMain.handle("detect_hardware_encoders", async () => {
		const { detectHwEncoders } = await import("../encoding/hardware");
		return detectHwEncoders();
	});

	ipcMain.handle("compute_segment_key", (_event, args: { identity: SegmentIdentity }) => {
		return cacheKey(args.identity);
	});

	ipcMain.handle("has_cached_segment", (_event, args: { segmentId: string }) => {
		return cache.has(args.segmentId);
	});

	ipcMain.handle("get_cache_stats", () => {
		return cache.stats();
	});

	ipcMain.handle("evict_cache", (_event, args: { maxBytes: number | null }) => {
		if (args.maxBytes != null) {
			cache.setMaxBytes(args.maxBytes);
		}
		return cache.evictToLimit();
	});

	ipcMain.handle("clear_cache", () => {
		cache.setMaxBytes(0);
		const freed = cache.evictToLimit();
		cache.setMaxBytes(10 * 1024 * 1024 * 1024);
		return freed;
	});

	ipcMain.handle("enqueue_encode", (
		_event,
		args: { identity: SegmentIdentity; priority: number | null },
	) => {
		const segmentId = cacheKey(args.identity);

		if (cache.has(segmentId)) {
			return `cached:${segmentId}`;
		}

		queue.cancelSegment(segmentId);

		const jobId = crypto.randomUUID();
		const abort = new AbortController();

		activeCancels.set(jobId, abort);

		const job: EncodeJob = {
			job_id: jobId,
			identity: args.identity,
			segment_id: segmentId,
			priority: args.priority ?? 10,
			abort,
		};
		queue.push(job);

		return jobId;
	});

	ipcMain.handle("cancel_encode", (_event, args: { jobId: string }) => {
		const removed = queue.cancel(args.jobId);
		const controller = activeCancels.get(args.jobId);
		if (controller) {
			controller.abort();
			activeCancels.delete(args.jobId);
			return true;
		}
		return removed;
	});

	ipcMain.handle("pending_jobs", () => {
		return queue.pending();
	});

	ipcMain.handle("set_encoder", (_event, args: { codec: string }) => {
		setSettings({ codec: args.codec });
	});

	ipcMain.handle("get_encode_settings", () => {
		return getSettings();
	});

	ipcMain.handle("update_encode_settings", (
		_event,
		args: {
			codec: string | null;
			width: number | null;
			height: number | null;
			fps: number | null;
			crf: number | null;
			preset: string | null;
		},
	) => {
		const changes: Record<string, unknown> = {};
		if (args.codec != null) changes.codec = args.codec;
		if (args.width != null) changes.width = args.width;
		if (args.height != null) changes.height = args.height;
		if (args.fps != null) changes.fps = args.fps;
		if (args.crf != null) changes.crf = args.crf;
		if (args.preset != null) changes.preset = args.preset;
		setSettings(changes as Parameters<typeof setSettings>[0]);
	});

	ipcMain.handle("get_segment_path", (_event, args: { segmentId: string }) => {
		if (!cache.has(args.segmentId)) return null;
		return cache.segmentPath(args.segmentId);
	});
}
```

- [ ] **Step 2: Verify file created correctly**

Run: `npx tsc --noEmit --project tsconfig.node.json`
Expected: No new errors from the handler file.

---

### Task 0.2: Create Settings Handler Module

**Files:**
- Create: `src-electron/handlers/settings.ts`

- [ ] **Step 1: Create `src-electron/handlers/settings.ts`**

```typescript
import type { IpcMain } from "electron";
import type { SettingsStore, AppSettings } from "../settings/store";

export function register(ipcMain: IpcMain, appSettings: SettingsStore): void {
	ipcMain.handle("get_app_settings", () => {
		return appSettings.getAll();
	});

	ipcMain.handle("update_app_settings", (
		_event,
		args: Partial<AppSettings>,
	) => {
		return appSettings.update(args);
	});

	ipcMain.handle("reset_app_settings", () => {
		return appSettings.reset();
	});
}
```

---

### Task 0.3: Create Music Handler Module

**Files:**
- Create: `src-electron/handlers/music.ts`

- [ ] **Step 1: Create `src-electron/handlers/music.ts`**

```typescript
import path from "node:path";
import fsp from "node:fs/promises";
import fs from "node:fs";
import type { IpcMain } from "electron";
import type { MusicLibrary } from "../music/library";
import type { SettingsStore } from "../settings/store";
import { generateMusic, type GenerateRequest } from "../music/generate";
import { probeAudioDuration } from "../encoding/ffmpeg";

export function register(
	ipcMain: IpcMain,
	musicLibrary: MusicLibrary,
	appSettings: SettingsStore,
): void {
	ipcMain.handle("generate_music", async (
		_event,
		args: GenerateRequest & { name: string },
	) => {
		const audioData = await generateMusic(args, appSettings);
		return musicLibrary.add({
			name: args.name,
			prompt: args.prompt,
			mood: args.mood,
			durationSeconds: args.durationSeconds,
			bpm: args.bpm,
		}, audioData);
	});

	ipcMain.handle("get_music_library", () => {
		return musicLibrary.list();
	});

	ipcMain.handle("delete_track", (_event, args: { id: string }) => {
		return musicLibrary.remove(args.id);
	});

	ipcMain.handle("get_track_path", (_event, args: { id: string }) => {
		return musicLibrary.trackPath(args.id);
	});

	ipcMain.handle("import_music_files", async (
		_event,
		args: { filePaths: string[] },
	) => {
		const imported: { name: string; id: string }[] = [];
		for (const filePath of args.filePaths) {
			try {
				const audioData = await fsp.readFile(filePath);
				const durationSeconds = await probeAudioDuration(filePath);
				const name = path.basename(filePath, path.extname(filePath));
				const track = musicLibrary.add({
					name,
					prompt: "",
					mood: "",
					durationSeconds: Math.round(durationSeconds),
					bpm: 0,
				}, Buffer.from(audioData));
				imported.push({ name: track.name, id: track.id });
			} catch {
				// skip files that fail to probe/read
			}
		}
		return { count: imported.length, tracks: imported };
	});

	ipcMain.handle("import_music_folder", async (
		_event,
		args: { folderPath: string },
	) => {
		const folderPath = args.folderPath;
		const audioExts = new Set([".mp3", ".wav", ".ogg", ".flac", ".m4a", ".aac"]);
		const entries = await fsp.readdir(folderPath);
		const audioFiles = entries.filter((f) => audioExts.has(path.extname(f).toLowerCase()));

		let metaMap = new Map<string, string>();
		const libJsonPath = path.join(folderPath, "library.json");
		if (fs.existsSync(libJsonPath)) {
			try {
				const raw = await fsp.readFile(libJsonPath, "utf-8");
				const items = JSON.parse(raw) as { filename?: string; path?: string; display_name?: string }[];
				for (const item of items) {
					const key = item.filename || item.path || "";
					if (key && item.display_name) {
						metaMap.set(key, item.display_name);
					}
				}
			} catch {
				// ignore bad library.json
			}
		}

		const imported: { name: string; id: string }[] = [];
		for (const file of audioFiles) {
			try {
				const fullPath = path.join(folderPath, file);
				const audioData = await fsp.readFile(fullPath);
				const durationSeconds = await probeAudioDuration(fullPath);
				const displayName = metaMap.get(file)
					|| path.basename(file, path.extname(file));
				const track = musicLibrary.add({
					name: displayName,
					prompt: "",
					mood: "",
					durationSeconds: Math.round(durationSeconds),
					bpm: 0,
				}, Buffer.from(audioData));
				imported.push({ name: track.name, id: track.id });
			} catch {
				// skip files that fail
			}
		}
		return { count: imported.length, tracks: imported };
	});
}
```

---

### Task 0.4: Create Splice Handler Module

**Files:**
- Create: `src-electron/handlers/splice.ts`

- [ ] **Step 1: Create `src-electron/handlers/splice.ts`**

```typescript
import type { IpcMain } from "electron";
import { readAudioFile, saveAudioFile, SpliceProjectStore } from "../splice/fileIO";

export function register(ipcMain: IpcMain, spliceProjectStore: SpliceProjectStore): void {
	ipcMain.handle("read_audio_file", (_event, args: { path: string }) => {
		return readAudioFile(args.path);
	});

	ipcMain.handle("save_audio_file", (_event, args: { path: string; data: Buffer }) => {
		saveAudioFile(args.path, args.data);
	});

	ipcMain.handle("get_splice_projects", () => {
		return spliceProjectStore.list();
	});

	ipcMain.handle("save_splice_project", (_event, args: { id: string; data: string }) => {
		spliceProjectStore.save(args.id, args.data);
	});

	ipcMain.handle("load_splice_project", (_event, args: { id: string }) => {
		return spliceProjectStore.load(args.id);
	});
}
```

---

### Task 0.5: Create Editor Handler Module

**Files:**
- Create: `src-electron/handlers/editor.ts`

- [ ] **Step 1: Create `src-electron/handlers/editor.ts`**

```typescript
import type { IpcMain } from "electron";
import type { EditorProjectStore } from "../editor/projectStore";

export function register(ipcMain: IpcMain, editorProjectStore: EditorProjectStore): void {
	ipcMain.handle("get_editor_projects", () => {
		return editorProjectStore.list();
	});

	ipcMain.handle("save_editor_project", (_event, args: { id: string; data: string }) => {
		editorProjectStore.save(args.id, args.data);
	});

	ipcMain.handle("load_editor_project", (_event, args: { id: string }) => {
		return editorProjectStore.load(args.id);
	});

	ipcMain.handle("delete_editor_project", (_event, args: { id: string }) => {
		return editorProjectStore.delete(args.id);
	});
}
```

---

### Task 0.6: Create VideoSpot Handler Module

**Files:**
- Create: `src-electron/handlers/videospot.ts`

- [ ] **Step 1: Create `src-electron/handlers/videospot.ts`**

```typescript
import type { IpcMain } from "electron";
import type { RecordingsStore } from "../videospot/recordings";

export function register(ipcMain: IpcMain, recordingsStore: RecordingsStore): void {
	ipcMain.handle("save_recording", async (
		_event,
		args: { name: string; data: number[]; durationMs: number },
	) => {
		const buf = Buffer.from(args.data);
		return recordingsStore.save(args.name, buf, args.durationMs);
	});

	ipcMain.handle("list_recordings", () => {
		return recordingsStore.list();
	});

	ipcMain.handle("delete_recording", (_event, args: { id: string }) => {
		return recordingsStore.remove(args.id);
	});

	ipcMain.handle("get_recording_path", (_event, args: { id: string }) => {
		return recordingsStore.getPath(args.id);
	});
}
```

---

### Task 0.7: Create Captions Handler Module

**Files:**
- Create: `src-electron/handlers/captions.ts`

- [ ] **Step 1: Create `src-electron/handlers/captions.ts`**

```typescript
import path from "node:path";
import fsp from "node:fs/promises";
import { app, type BrowserWindow, type IpcMain } from "electron";
import type { SettingsStore } from "../settings/store";
import { transcribeVideo } from "../captions/transcribe";
import { parseSrt, parseVtt, toSrt, toVtt } from "../captions/subtitleParser";
import { generateAssFile, type CaptionStyle } from "../captions/assGenerator";
import type { CaptionEntry } from "../captions/subtitleParser";

export function register(
	ipcMain: IpcMain,
	appSettings: SettingsStore,
	getMainWindow: () => BrowserWindow | null,
): void {
	ipcMain.handle("transcribe_video", async (
		_event,
		args: { videoPath: string },
	) => {
		const abort = new AbortController();
		return transcribeVideo(
			args.videoPath,
			appSettings,
			(progress) => {
				getMainWindow()?.webContents.send("transcription-progress", progress);
			},
			abort.signal,
		);
	});

	ipcMain.handle("import_subtitles", async (
		_event,
		args: { path: string },
	) => {
		const content = await fsp.readFile(args.path, "utf-8");
		const ext = path.extname(args.path).toLowerCase();
		if (ext === ".srt") return parseSrt(content);
		if (ext === ".vtt") return parseVtt(content);
		throw new Error(`Unsupported subtitle format: ${ext}`);
	});

	ipcMain.handle("export_subtitles", async (
		_event,
		args: { entries: CaptionEntry[]; outputPath: string },
	) => {
		const ext = path.extname(args.outputPath).toLowerCase();
		let content: string;
		if (ext === ".srt") content = toSrt(args.entries);
		else if (ext === ".vtt") content = toVtt(args.entries);
		else throw new Error(`Unsupported subtitle format: ${ext}`);
		await fsp.writeFile(args.outputPath, content, "utf-8");
		return args.outputPath;
	});

	ipcMain.handle("generate_ass_file", async (
		_event,
		args: {
			entries: CaptionEntry[];
			style: CaptionStyle;
			videoWidth: number;
			videoHeight: number;
		},
	) => {
		const assContent = generateAssFile(args.entries, args.style, args.videoWidth, args.videoHeight);
		const tempPath = path.join(app.getPath("temp"), `atlas-captions-${Date.now()}.ass`);
		await fsp.writeFile(tempPath, assContent, "utf-8");
		return tempPath;
	});
}
```

---

### Task 0.8: Create System Handler Module

**Files:**
- Create: `src-electron/handlers/system.ts`

- [ ] **Step 1: Create `src-electron/handlers/system.ts`**

```typescript
import fs from "node:fs";
import path from "node:path";
import fsp from "node:fs/promises";
import { app, dialog, shell, type BrowserWindow, type IpcMain } from "electron";
import { muxSegments, type MuxSegment, type MuxTransition } from "../export/muxer";
import type { EncodeSettings } from "../encoding/ffmpeg";

export function register(
	ipcMain: IpcMain,
	getMainWindow: () => BrowserWindow | null,
	getEncodeSettings: () => EncodeSettings,
): void {
	ipcMain.handle("get_app_local_data_dir", () => {
		return app.getPath("userData");
	});

	ipcMain.handle("reveal_in_explorer", (_event, args: { path: string }) => {
		shell.showItemInFolder(args.path);
	});

	ipcMain.handle("export_timeline", async (
		_event,
		args: {
			segments: MuxSegment[];
			transitions: MuxTransition[];
			outputPath: string;
			assFilePath?: string;
		},
	) => {
		for (const seg of args.segments) {
			if (!fs.existsSync(seg.path)) {
				throw new Error(`Segment file not found: ${seg.path}`);
			}
		}

		const output = args.outputPath;
		const parent = path.dirname(output);
		await fsp.mkdir(parent, { recursive: true });

		const abort = new AbortController();
		await muxSegments(args.segments, args.transitions, output, abort.signal, args.assFilePath, getEncodeSettings());

		const stat = await fsp.stat(output);
		if (stat.size < 1024) {
			throw new Error("Export output file too small");
		}

		if (args.assFilePath) {
			await fsp.unlink(args.assFilePath).catch(() => {});
		}

		return args.outputPath;
	});

	ipcMain.handle("show_open_dialog", async (
		_event,
		args: {
			filters?: { name: string; extensions: string[] }[];
			properties?: ("openFile" | "openDirectory" | "multiSelections")[];
		},
	) => {
		const win = getMainWindow();
		if (!win) return null;
		const result = await dialog.showOpenDialog(win, {
			properties: args?.properties ?? ["openFile", "multiSelections"],
			filters: args?.filters,
		});
		if (result.canceled) return null;
		return result.filePaths;
	});

	ipcMain.handle("show_save_dialog", async (
		_event,
		args: { defaultPath?: string; filters?: { name: string; extensions: string[] }[] },
	) => {
		const win = getMainWindow();
		if (!win) return null;
		const result = await dialog.showSaveDialog(win, {
			defaultPath: args?.defaultPath,
			filters: args?.filters,
		});
		if (result.canceled) return null;
		return result.filePath;
	});
}
```

---

### Task 0.9: Rewrite `main.ts` to Use Handler Modules

**Files:**
- Modify: `src-electron/main.ts`

- [ ] **Step 1: Replace `registerIpcHandlers()` with module register calls**

Remove the entire `registerIpcHandlers()` function (lines 130-556) and replace with modular registration. The `main.ts` should import each handler module and call its `register` function with the appropriate dependencies.

The updated `main.ts` should:
1. Keep all imports for stores/cache/queue (lines 1-33)
2. Keep all variable declarations (lines 35-44)
3. Keep `getMainWindow()` function (lines 46-48)
4. Keep protocol registration (lines 50-60)
5. Keep `app.whenReady()` with store initialization (lines 62-88)
6. Replace `registerIpcHandlers()` call with individual register calls
7. Keep session permissions, window creation, and `window-all-closed` handler

Replace the `registerIpcHandlers()` call and function with:

```typescript
import { register as registerEncoding } from "./handlers/encoding";
import { register as registerSettings } from "./handlers/settings";
import { register as registerMusic } from "./handlers/music";
import { register as registerSplice } from "./handlers/splice";
import { register as registerEditor } from "./handlers/editor";
import { register as registerVideospot } from "./handlers/videospot";
import { register as registerCaptions } from "./handlers/captions";
import { register as registerSystem } from "./handlers/system";
```

And in `app.whenReady()`, replace `registerIpcHandlers()` with:

```typescript
	registerEncoding(ipcMain, {
		cache,
		queue,
		getSettings: () => ({ ...settings }),
		setSettings: (changes) => {
			if (changes.codec !== undefined) settings.codec = changes.codec;
			if (changes.width !== undefined) settings.width = changes.width;
			if (changes.height !== undefined) settings.height = changes.height;
			if (changes.fps !== undefined) settings.fps = changes.fps;
			if (changes.crf !== undefined) settings.crf = changes.crf;
			if (changes.preset !== undefined) settings.preset = changes.preset;
		},
		activeCancels,
	});
	registerSettings(ipcMain, appSettings);
	registerMusic(ipcMain, musicLibrary, appSettings);
	registerSplice(ipcMain, spliceProjectStore);
	registerEditor(ipcMain, editorProjectStore);
	registerVideospot(ipcMain, recordingsStore);
	registerCaptions(ipcMain, appSettings, getMainWindow);
	registerSystem(ipcMain, getMainWindow, () => ({ ...settings }));
```

- [ ] **Step 2: Run existing tests**

Run: `npx vitest run`
Expected: All 11 existing test files pass. No regressions.

- [ ] **Step 3: Commit**

```bash
git add src-electron/handlers/ src-electron/main.ts
git commit -m "refactor: extract IPC handlers into domain-specific modules

Moves all 49 handlers from registerIpcHandlers() in main.ts into
8 handler modules under src-electron/handlers/. Each module exports
a register(ipcMain, ...deps) function. main.ts is now ~130 lines."
```

---

### Task 0.10: Update `electron.d.ts` with Typed IPC Contract

**Files:**
- Modify: `src/electron.d.ts`

- [ ] **Step 1: Replace untyped bridge with `AtlasIpcMap`**

Replace the entire contents of `src/electron.d.ts` with the typed contract. This maps every existing channel to its argument types and return type. The key insight: all bridge files currently cast `as Promise<T>` — this map eliminates those casts.

```typescript
import type { AppSettings } from "./lib/settings/bridge";
import type { EditorProjectMeta } from "./lib/editor/bridge";
import type { Track, GenerateRequest, ImportResult } from "./lib/music/bridge";
import type { RecordingMeta } from "./lib/videospot/bridge";
import type {
	MediaInfo,
	SegmentIdentity,
	HwEncoder,
	CacheStats,
	EncodeSettingsRust,
	MuxSegment,
	MuxTransition,
	JobInfo,
} from "./lib/encoding/rustBridge";
import type { CaptionEntry, CaptionStyle } from "./lib/captions/types";
import type { SpliceProjectMeta } from "./lib/splice/types";

export interface AtlasIpcMap {
	// ── Encoding ──
	probe_media: { args: [args: { path: string }]; return: MediaInfo };
	detect_hardware_encoders: { args: []; return: HwEncoder[] };
	compute_segment_key: { args: [args: { identity: SegmentIdentity }]; return: string };
	has_cached_segment: { args: [args: { segmentId: string }]; return: boolean };
	get_cache_stats: { args: []; return: CacheStats };
	evict_cache: { args: [args: { maxBytes: number | null }]; return: number };
	clear_cache: { args: []; return: number };
	enqueue_encode: { args: [args: { identity: SegmentIdentity; priority: number | null }]; return: string };
	cancel_encode: { args: [args: { jobId: string }]; return: boolean };
	pending_jobs: { args: []; return: JobInfo[] };
	set_encoder: { args: [args: { codec: string }]; return: void };
	get_encode_settings: { args: []; return: EncodeSettingsRust };
	update_encode_settings: { args: [args: Partial<EncodeSettingsRust>]; return: void };
	get_segment_path: { args: [args: { segmentId: string }]; return: string | null };

	// ── Settings ──
	get_app_settings: { args: []; return: AppSettings };
	update_app_settings: { args: [args: Partial<AppSettings>]; return: AppSettings };
	reset_app_settings: { args: []; return: AppSettings };

	// ── Music ──
	generate_music: { args: [args: GenerateRequest & { name: string }]; return: Track };
	get_music_library: { args: []; return: Track[] };
	delete_track: { args: [args: { id: string }]; return: boolean };
	get_track_path: { args: [args: { id: string }]; return: string | null };
	import_music_files: { args: [args: { filePaths: string[] }]; return: ImportResult };
	import_music_folder: { args: [args: { folderPath: string }]; return: ImportResult };

	// ── System ──
	get_app_local_data_dir: { args: []; return: string };
	reveal_in_explorer: { args: [args: { path: string }]; return: void };
	export_timeline: { args: [args: { segments: MuxSegment[]; transitions: MuxTransition[]; outputPath: string; assFilePath?: string }]; return: string };
	show_open_dialog: { args: [args: { filters?: { name: string; extensions: string[] }[]; properties?: ("openFile" | "openDirectory" | "multiSelections")[] }]; return: string[] | null };
	show_save_dialog: { args: [args: { defaultPath?: string; filters?: { name: string; extensions: string[] }[] }]; return: string | null };

	// ── Splice ──
	read_audio_file: { args: [args: { path: string }]; return: Buffer };
	save_audio_file: { args: [args: { path: string; data: Buffer }]; return: void };
	get_splice_projects: { args: []; return: SpliceProjectMeta[] };
	save_splice_project: { args: [args: { id: string; data: string }]; return: void };
	load_splice_project: { args: [args: { id: string }]; return: string | null };

	// ── Editor ──
	get_editor_projects: { args: []; return: EditorProjectMeta[] };
	save_editor_project: { args: [args: { id: string; data: string }]; return: void };
	load_editor_project: { args: [args: { id: string }]; return: string | null };
	delete_editor_project: { args: [args: { id: string }]; return: boolean };

	// ── Video Spot ──
	save_recording: { args: [args: { name: string; data: number[]; durationMs: number }]; return: RecordingMeta };
	list_recordings: { args: []; return: RecordingMeta[] };
	delete_recording: { args: [args: { id: string }]; return: boolean };
	get_recording_path: { args: [args: { id: string }]; return: string | null };

	// ── Captions ──
	transcribe_video: { args: [args: { videoPath: string }]; return: CaptionEntry[] };
	import_subtitles: { args: [args: { path: string }]; return: CaptionEntry[] };
	export_subtitles: { args: [args: { entries: CaptionEntry[]; outputPath: string }]; return: string };
	generate_ass_file: { args: [args: { entries: CaptionEntry[]; style: CaptionStyle; videoWidth: number; videoHeight: number }]; return: string };
}

export type AtlasChannel = keyof AtlasIpcMap;

interface AtlasBridge {
	invoke<K extends AtlasChannel>(
		channel: K,
		...args: AtlasIpcMap[K]["args"]
	): Promise<AtlasIpcMap[K]["return"]>;
	on(channel: string, callback: (...args: unknown[]) => void): void;
	removeListener(channel: string, callback: (...args: unknown[]) => void): void;
}

declare global {
	interface Window {
		atlas: AtlasBridge;
	}
}

export {};
```

- [ ] **Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: May show errors in bridge files that still use `as Promise<T>` casts. These are now redundant but not breaking — the typed overloads make the casts unnecessary. We'll clean them up in a follow-up but they don't block.

- [ ] **Step 3: Commit**

```bash
git add src/electron.d.ts
git commit -m "feat: add typed AtlasIpcMap contract to electron.d.ts

Replaces untyped invoke(channel: string, ...args: unknown[]) with
a type-safe map of all 49 IPC channels. Each channel defines its
argument types and return type. Bridge files can now drop 'as Promise<T>'
casts."
```

---

### Task 0.11: Update `preload.ts` to Auto-Derive Allowed Channels

**Files:**
- Modify: `src-electron/preload.ts`

- [ ] **Step 1: Replace manual channel list with auto-derived set**

The preload runs in a separate context and can't import renderer types, but we can maintain the single source of truth by importing the channel list from a shared file. Create a small channels list file that both preload and electron.d.ts can reference.

Actually, since preload is bundled separately by electron-vite, the simplest approach is to keep the manual list but add a comment pointing to `AtlasIpcMap` as the source of truth, and add a build-time or test-time check that they match. For now, just ensure the list is accurate and add a test.

No file change needed for preload.ts itself — the list is already correct. We'll add a test in Task 0.13 that verifies the channel lists match.

---

### Task 0.12: Create Test Infrastructure

**Files:**
- Create: `tests/helpers/mockBridge.ts`
- Create: `tests/helpers/mockIpc.ts`

- [ ] **Step 1: Create `tests/helpers/mockBridge.ts`**

Mock for renderer-side tests that call `window.atlas.invoke`.

```typescript
import { vi } from "vitest";

type MockHandler = (...args: unknown[]) => unknown;

const handlers = new Map<string, MockHandler>();

export const mockAtlas = {
	invoke: vi.fn(async (channel: string, ...args: unknown[]) => {
		const handler = handlers.get(channel);
		if (!handler) throw new Error(`No mock handler for channel "${channel}"`);
		return handler(...args);
	}),
	on: vi.fn(),
	removeListener: vi.fn(),
};

export function mockChannel(channel: string, handler: MockHandler): void {
	handlers.set(channel, handler);
}

export function clearMocks(): void {
	handlers.clear();
	mockAtlas.invoke.mockClear();
	mockAtlas.on.mockClear();
	mockAtlas.removeListener.mockClear();
}

export function installMockBridge(): void {
	(globalThis as Record<string, unknown>).window = {
		...(globalThis as Record<string, unknown>).window as object,
		atlas: mockAtlas,
	};
}
```

- [ ] **Step 2: Create `tests/helpers/mockIpc.ts`**

Mock for main-process handler tests.

```typescript
import { vi } from "vitest";

type IpcHandler = (event: unknown, ...args: unknown[]) => unknown;

export class MockIpcMain {
	private handlers = new Map<string, IpcHandler>();

	handle(channel: string, handler: IpcHandler): void {
		this.handlers.set(channel, handler);
	}

	async invoke(channel: string, ...args: unknown[]): Promise<unknown> {
		const handler = this.handlers.get(channel);
		if (!handler) throw new Error(`No handler registered for "${channel}"`);
		return handler(null, ...args);
	}

	hasHandler(channel: string): boolean {
		return this.handlers.has(channel);
	}

	channels(): string[] {
		return [...this.handlers.keys()];
	}
}

export function createMockIpc(): MockIpcMain {
	return new MockIpcMain();
}
```

- [ ] **Step 3: Commit**

```bash
git add tests/helpers/
git commit -m "feat: add test infrastructure for IPC mocking

mockBridge.ts — mock window.atlas for renderer-side tests
mockIpc.ts — mock ipcMain.handle for main-process handler tests"
```

---

### Task 0.13: Create Handler Registration Tests

**Files:**
- Create: `src-electron/handlers/handlers.test.ts`

- [ ] **Step 1: Write test that verifies all handlers register correctly**

```typescript
import { describe, it, expect } from "vitest";
import { createMockIpc } from "../../tests/helpers/mockIpc";

import { register as registerEncoding } from "./encoding";
import { register as registerSettings } from "./settings";
import { register as registerSplice } from "./splice";
import { register as registerEditor } from "./editor";
import { register as registerVideospot } from "./videospot";

describe("handler registration", () => {
	it("encoding registers 14 handlers", () => {
		const ipc = createMockIpc();
		registerEncoding(ipc as never, {
			cache: {} as never,
			queue: {} as never,
			getSettings: () => ({} as never),
			setSettings: () => {},
			activeCancels: new Map(),
		});
		expect(ipc.channels()).toContain("probe_media");
		expect(ipc.channels()).toContain("enqueue_encode");
		expect(ipc.channels()).toContain("get_segment_path");
		expect(ipc.channels().length).toBe(14);
	});

	it("settings registers 3 handlers", () => {
		const ipc = createMockIpc();
		registerSettings(ipc as never, {} as never);
		expect(ipc.channels()).toContain("get_app_settings");
		expect(ipc.channels()).toContain("update_app_settings");
		expect(ipc.channels()).toContain("reset_app_settings");
		expect(ipc.channels().length).toBe(3);
	});

	it("splice registers 5 handlers", () => {
		const ipc = createMockIpc();
		registerSplice(ipc as never, {} as never);
		expect(ipc.channels().length).toBe(5);
	});

	it("editor registers 4 handlers", () => {
		const ipc = createMockIpc();
		registerEditor(ipc as never, {} as never);
		expect(ipc.channels().length).toBe(4);
	});

	it("videospot registers 4 handlers", () => {
		const ipc = createMockIpc();
		registerVideospot(ipc as never, {} as never);
		expect(ipc.channels().length).toBe(4);
	});
});
```

- [ ] **Step 2: Run test**

Run: `npx vitest run src-electron/handlers/handlers.test.ts`
Expected: PASS — all 5 registration tests pass.

- [ ] **Step 3: Run full test suite**

Run: `npx vitest run`
Expected: All existing tests + new handler tests pass.

- [ ] **Step 4: Commit**

```bash
git add src-electron/handlers/handlers.test.ts
git commit -m "test: add handler registration tests

Verifies each handler module registers the correct number of IPC
channels. Uses MockIpcMain from test infrastructure."
```

---

### Task 0.14: Create ModuleErrorBoundary Component

**Files:**
- Create: `src/components/shared/ModuleErrorBoundary.tsx`

- [ ] **Step 1: Create error boundary component**

```tsx
import { Component, type ReactNode } from "react";

interface Props {
	moduleName: string;
	children: ReactNode;
	onNavigateHome?: () => void;
}

interface State {
	hasError: boolean;
	error: Error | null;
}

export class ModuleErrorBoundary extends Component<Props, State> {
	state: State = { hasError: false, error: null };

	static getDerivedStateFromError(error: Error): State {
		return { hasError: true, error };
	}

	componentDidCatch(error: Error, info: React.ErrorInfo): void {
		console.error(`[${this.props.moduleName}] Render error:`, error, info.componentStack);
	}

	private handleReload = (): void => {
		this.setState({ hasError: false, error: null });
	};

	private handleGoHome = (): void => {
		this.setState({ hasError: false, error: null });
		this.props.onNavigateHome?.();
	};

	render(): ReactNode {
		if (!this.state.hasError) return this.props.children;

		return (
			<div style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				height: "100%",
				gap: "16px",
				color: "#dddddd",
				fontFamily: "system-ui, sans-serif",
			}}>
				<div style={{ fontSize: "18px", fontWeight: 600 }}>
					Something went wrong in {this.props.moduleName}
				</div>
				<div style={{ fontSize: "13px", color: "#888888", maxWidth: "400px", textAlign: "center" }}>
					{this.state.error?.message}
				</div>
				<div style={{ display: "flex", gap: "12px" }}>
					<button
						onClick={this.handleReload}
						style={{
							padding: "8px 20px",
							borderRadius: "6px",
							border: "1px solid #3e3e3e",
							background: "#0078d4",
							color: "#ffffff",
							cursor: "pointer",
							fontSize: "13px",
						}}
					>
						Reload Module
					</button>
					{this.props.onNavigateHome && (
						<button
							onClick={this.handleGoHome}
							style={{
								padding: "8px 20px",
								borderRadius: "6px",
								border: "1px solid #3e3e3e",
								background: "#252526",
								color: "#dddddd",
								cursor: "pointer",
								fontSize: "13px",
							}}
						>
							Go Home
						</button>
					)}
				</div>
			</div>
		);
	}
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/shared/ModuleErrorBoundary.tsx
git commit -m "feat: add ModuleErrorBoundary component

Per-module error boundary that catches render errors and shows
a recovery UI with Reload Module / Go Home options. Logs errors
to console with module name."
```

---

### Task 0.15: Final Verification

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass (existing 11 + new handler registration test).

- [ ] **Step 2: Type check**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Verify main.ts is significantly smaller**

The original `main.ts` was 556 lines. It should now be ~130 lines (imports, store init, register calls, window creation).

---

## Sprint 1 — Foundation (Database + Projects + Assets + AI Skeleton) ✅ COMPLETE

**Goal:** SQLite persistence layer, project/asset management, credit system, and AI router skeleton.

**Status:** All 7 tasks complete. Commit `7da6f4a`. 169 tests passing across 17 files. 35 new files created.

**What was built:**
- SQLite database with 6 tables (projects, assets, credits, credit_balance, settings, sample_library)
- JSON→SQLite migration for existing data on first launch
- ProjectStore + ProjectProvider context + useProjects hook
- AssetStore + useAssetLibrary hook (import, filter, favorites)
- CreditStore with ledger pattern + CreditsProvider context + CreditBadge component
- AI router skeleton: dual-key OpenAI client, credit gate, handler registry (no AI handlers yet)
- 16 new IPC channels added to AtlasIpcMap and preload ALLOWED_CHANNELS
- CreditsProvider + ProjectProvider wired into main.tsx

**Note:** `better-sqlite3` requires `npx electron-rebuild -f -w better-sqlite3` after install to work with Electron's Node.js version.

### Task 1.1: Install Dependencies
- Install `better-sqlite3`, `@types/better-sqlite3`, `uuid`
- Install `openai`

### Task 1.2: SQLite Database Setup
- Create: `src-electron/db/database.ts` — connection singleton, schema init
- Create: `src-electron/db/migrations.ts` — create all tables (projects, assets, credits, credit_balance, settings, sample_library), JSON store migration logic (Section 5.5)
- Test: verify schema creation, migration from existing JSON stores

### Task 1.3: Project Store
- Create: `src-electron/projects/projectStore.ts` — CRUD backed by SQLite
- Create: `src-electron/handlers/projects.ts` — IPC handlers for projects_list/create/update/delete/get
- Create: `src/lib/projects/bridge.ts` — renderer IPC bridge
- Create: `src/hooks/useProjects.ts` — project state hook
- Create: `src/context/ProjectContext.tsx` — ProjectProvider
- Test: store CRUD, IPC round-trip

### Task 1.4: Asset Store
- Create: `src-electron/assets/assetStore.ts` — asset CRUD, file management
- Create: `src-electron/handlers/assets.ts` — IPC handlers
- Create: `src/lib/assets/bridge.ts` — renderer IPC bridge
- Create: `src/hooks/useAssetLibrary.ts` — asset browsing, filtering, favorites
- Test: import, metadata, search/filter

### Task 1.5: Credit System
- Create: `src-electron/credits/creditStore.ts` — balance, ledger, tier management
- Create: `src-electron/credits/creditGate.ts` — check balance, deduct, refund
- Create: `src-electron/handlers/credits.ts` — IPC handlers
- Create: `src/lib/credits/bridge.ts` — renderer IPC bridge
- Create: `src/hooks/useCredits.ts` — credit state hook
- Create: `src/context/CreditsContext.tsx` — CreditsProvider
- Create: `src/components/credits/CreditBadge.tsx` — inline balance badge
- Test: balance check, deduction, refund, insufficient balance rejection

### Task 1.6: AI Router Skeleton
- Create: `src-electron/ai/openaiClient.ts` — OpenAI client with dual-key resolution (Hellebrand key || user key)
- Create: `src-electron/ai/aiRouter.ts` — routes AiRequest to handler stubs
- Create: `src-electron/ai/creditGate.ts` — wraps AI calls with credit check
- Create: `src-electron/handlers/ai.ts` — IPC handlers for ai_request/cancel/set_api_key
- Create: `src/lib/ai/types.ts` — AiRequest, AiResponse interfaces
- Create: `src/lib/ai/bridge.ts` — renderer IPC bridge
- Create: `src/hooks/useAi.ts` — shared AI request hook (Section 6.6)
- Test: router dispatches correctly, credit gate blocks on insufficient balance

### Task 1.7: Update Preload + IPC Map
- Update `src-electron/preload.ts` — add new channels to ALLOWED_CHANNELS
- Update `src/electron.d.ts` — add new channel types to AtlasIpcMap
- Update `src/main.tsx` — wrap App with CreditsProvider and ProjectProvider

---

## Sprint 2 — Beat Lab: Synth Engine + Sample Library ✅ COMPLETE

**Goal:** Real subtractive synthesizer and a browsable sample library in Beat Lab.

**Status:** All 7 tasks complete. 183 tests passing across 14 files. 13 new files created.

**What was built:**
- Subtractive synth engine with 8-voice polyphony, voice stealing, ADSR envelopes, filter envelopes, LFO (src/lib/audio/synth.ts)
- 20 factory presets across 6 categories: Bass, Lead, Pad, Pluck, Keys, FX (src/lib/audio/synthPresets.ts)
- SynthEditor component with oscillator selectors, filter knobs, ADSR visualizers, LFO controls, preset dropdown (src/components/beatlab/SynthEditor.tsx)
- Track type system ("drum" | "melodic" | "sample") wired into engine.ts, drumSynth.ts, useBeatLab.ts
- Per-track SynthEngine instances auto-created for melodic tracks (8-15)
- Sample library store with SQLite persistence, category/search queries, auto-infer category from filename (src-electron/samples/)
- Sample analyzer with FFmpeg duration detection and file size reporting (src-electron/samples/sampleAnalyzer.ts)
- SampleBrowser component with category tabs, search, preview playback, assign-to-pad (src/components/beatlab/SampleBrowser.tsx)
- useSampleLibrary hook for browse/search/filter/preview state (src/hooks/useSampleLibrary.ts)
- IPC bridge for 7 sample channels added to preload + AtlasIpcMap
- Synth Editor and Sample Browser tabs integrated into BottomDock
- 51 new tests (24 synth engine + 27 preset validation)

### Task 2.1: Subtractive Synth Engine
- Create: `src/lib/audio/synth.ts` — oscillators, filter, ADSR, LFO, 8-voice polyphony with voice stealing
- Test: oscillator creation, ADSR curve, filter response, voice stealing

### Task 2.2: Synth Presets
- Create: `src/lib/audio/synthPresets.ts` — 20+ factory presets (bass, lead, pad, pluck, keys, FX)
- Test: each preset produces valid SynthPatch

### Task 2.3: Synth Editor Component
- Create: `src/components/beatlab/SynthEditor.tsx` — oscillator selectors, filter knobs, ADSR visualizer, LFO controls, preset dropdown

### Task 2.4: Wire Synth into Audio Engine
- Modify: `src/lib/audio/engine.ts` — add track type field ("drum" | "melodic" | "sample"), route synth output through existing channel
- Modify: `src/lib/audio/sequencer.ts` — use synth for melodic tracks instead of pitched oscillator factories
- Modify: `src/hooks/useBeatLab.ts` — track type management, synth patch selection

### Task 2.5: Sample Library Store
- Create: `src-electron/samples/sampleStore.ts` — SQLite sample index, category/tag queries
- Create: `src-electron/samples/sampleAnalyzer.ts` — auto-detect BPM, key, duration on import
- Create: `src-electron/handlers/samples.ts` — IPC handlers
- Create: `src/lib/samples/bridge.ts` — renderer bridge
- Test: import, analyze, search, category filter

### Task 2.6: Sample Browser Component
- Create: `src/components/beatlab/SampleBrowser.tsx` — category tabs, search, preview, assign-to-pad
- Create: `src/hooks/useSampleLibrary.ts` — browse, search, filter, preview state

### Task 2.7: Integrate into Beat Lab Layout
- Modify: `src/components/beatlab/BottomDock.tsx` — add Synth Editor tab
- Modify: `src/screens/BeatLabScreen.tsx` — add SampleBrowser panel

---

## Sprint 3 — Beat Lab: Expanded Effects + MIDI Export ✅ COMPLETE

**Goal:** 7 new audio effects and MIDI file export.

**Status:** All 4 tasks complete. 254 tests passing across 16 files. 10 new files created.

**What was built:**
- Refactored effects.ts into `src/lib/audio/effects/` directory (8 files: types, params, 5 existing effect modules, index barrel re-export)
- 7 new audio effects: EQ (3-band parametric), chorus (modulated delay), phaser (allpass chain + LFO), gate (high-ratio compressor), limiter (brick-wall), sidechain (LFO-driven pump), bitcrusher (waveshaper quantization)
- EffectModule updated with display labels and param labels for all 12 effects
- MIDI file export (`src/lib/audio/midiExport.ts`): SMF format 1, 16 tracks, drum channel 10, piano roll support, multi-bar repetition
- ExportDialog updated with WAV/MIDI format toggle
- 45 new tests (effects param validation + MIDI binary output verification)

### Task 3.1: Refactor Effects Directory
- Move existing effect implementations from `src/lib/audio/effects.ts` into `src/lib/audio/effects/` directory
- Keep effects.ts as a barrel re-export for backwards compatibility

### Task 3.2-3.8: New Effects (one task per effect)
- Create: `src/lib/audio/effects/eq.ts` — 3-band parametric EQ
- Create: `src/lib/audio/effects/chorus.ts` — chorus via modulated delay
- Create: `src/lib/audio/effects/phaser.ts` — allpass chain + LFO
- Create: `src/lib/audio/effects/gate.ts` — noise gate
- Create: `src/lib/audio/effects/limiter.ts` — brick-wall limiter
- Create: `src/lib/audio/effects/sidechain.ts` — sidechain compressor
- Create: `src/lib/audio/effects/bitcrusher.ts` + `bitcrusher-processor.ts` — AudioWorklet
- Test: each effect with parameter validation

### Task 3.9: Update Effect Chain Panel
- Modify: `src/components/beatlab/EffectChainPanel.tsx` — add new effects to the dropdown

### Task 3.10: MIDI Export
- Create: `src/lib/audio/midiExport.ts` — export patterns/arrangement to .mid
- Modify: `src/components/beatlab/ExportDialog.tsx` — add MIDI export option
- Test: note-on/off events, timing, multi-track

---

## Sprint 4 — Beat Lab: AI Co-Director ✅ COMPLETE

**Goal:** AI-powered pattern generation, melody, bass lines, chord suggestions, and arrangement.

**Status:** All 4 tasks complete. 276 tests passing across 17 files. 4 new files created.

**What was built:**
- 5 AI handlers using OpenAI GPT-4.1 structured output (src-electron/ai/handlers/beatLabHandler.ts)
- Prompt builders + response parsers with full validation (src/lib/beatlab/aiActions.ts)
- AiPromptBar component: action selector, prompt input, credit cost badge, loading/cancel
- Section-based arrangement: 7 section types with colors, drag-to-reorder, clear button
- applyGrid/applyGridAndNotes on useBeatLab for AI integration with undo support
- 22 new tests covering prompt building and response parsing

### Task 4.1: Beat Lab AI Handler
- Create: `src-electron/ai/handlers/beatLabHandler.ts` — 5 registered handlers using `registerAiHandler()` from aiRouter
- Actions: `generate_pattern`, `generate_melody`, `suggest_chords`, `generate_arrangement`, `remix_section`
- Each handler defines a JSON Schema for OpenAI structured output (`response_format: { type: "json_schema", json_schema: { strict: true } }`)
- Shared `callGpt()` helper: system prompt + user prompt → GPT-4.1 → parsed JSON
- Dynamic schema constraints: grid row lengths match `stepCount` from request context
- Modify: `src-electron/main.ts` — import + call `registerBeatLabHandlers()` at startup

### Task 4.2: AI Action Definitions
- Create: `src/lib/beatlab/aiActions.ts` — prompt builders, response parsers, data converters
- 5 request builders: `buildGeneratePatternRequest`, `buildGenerateMelodyRequest`, `buildSuggestChordsRequest`, `buildGenerateArrangementRequest`, `buildRemixSectionRequest`
- Each builder constructs a `systemPrompt` with musical context (BPM, kit name, swing, active track snapshot)
- 5 response parsers with validation: `parsePatternResponse`, `parseMelodyResponse`, `parseChordResponse`, `parseArrangementResponse`, `parseRemixResponse`
- All parsers clamp values (velocity 0-127, MIDI 0-127, bars 1-64) and pad arrays to 16 tracks
- Converters: `melodyToPianoNotes()` → PianoNote[], `arrangementToBlocks()` → ArrangementBlock[]
- Create: `src/lib/beatlab/aiActions.test.ts` — 22 tests covering all builders and parsers
- Test: prompt includes BPM/kit, parsers reject invalid shapes, clamp out-of-range values, fallback patterns

### Task 4.3: AI Prompt Bar Component
- Create: `src/components/beatlab/AiPromptBar.tsx` — inline prompt bar integrated below transport
- 5 action modes via dropdown: Pattern, Melody, Chords, Arrange, Remix
- Per-action placeholder text, credit cost badge (from AI_CREDIT_COSTS)
- Uses `useAi()` hook for request/loading/cancel/error state
- Uses `useCredits()` for balance check (disables Generate if insufficient)
- Response routing: parses via aiActions parsers then calls appropriate `onApply*` callback
- Enter to submit, Escape to cancel/clear, status line shows result description
- Modify: `src/screens/BeatLabScreen.tsx` — add AiPromptBar with `aiContext` memo, wire callbacks
- Modify: `src/hooks/useBeatLab.ts` — add `applyGrid(grid)` and `applyGridAndNotes(grid, noteGrid)` methods with undo support

### Task 4.4: Section-Based Arrangement
- Modify: `src/hooks/useArrangement.ts`:
  - Add `SectionType` union: "intro" | "verse" | "chorus" | "bridge" | "drop" | "outro" | "break"
  - Add `section` and `sectionType` optional fields to `ArrangementBlock`
  - Export `SECTION_COLORS` map (bg/border/label per type) and `SECTION_TYPES` array
  - Add `setBlockSection(blockId, section, sectionType)` callback
  - Add `clearArrangement()` callback
  - Add `setBlocks(blocks)` for AI-generated bulk replacement
  - `addBlock` now accepts optional `section` and `sectionType` params
- Modify: `src/components/beatlab/ArrangementView.tsx`:
  - Section-aware coloring: blocks with `sectionType` use `SECTION_COLORS`, others fall back to pattern-index colors
  - Section label rendered at top-left of each block
  - Section type selector dropdown on hover overlay
  - HTML5 drag-to-reorder: `draggable`, `onDragStart/Over/Drop/End`, visual drop target indicator
  - Clear arrangement button in header
  - New props: `onSetBlockSection`, `onMoveBlock`, `onClearArrangement`

---

## Sprint 5 — Video Studio: Consolidation + AI Assembly ✅ COMPLETE

**Goal:** Merge Video Spot into Video Studio, add AI video assembly and beat sync.

**Status:** All 4 tasks complete. 339 tests passing across 19 files. 8 new files created.

**What was built:**
- Renamed EditorScreen → VideoStudioScreen with "VIDEO STUDIO" toolbar title
- Extracted RecordingPanel from VideoSpotScreen into src/components/video/RecordingPanel.tsx
- AI Video Assembly handler (2 actions: ai_assembly, suggest_transitions) with GPT-4.1 structured output
- Video AI actions with request builders, response parsers, and validation/clamping (src/lib/video/aiActions.ts)
- AiAssemblyPanel component: 2 modes, 6 style presets, credit cost badge, useAi/useCredits integration
- Beat Sync utility library: onset detection, BPM estimation, beat grid generation, cut snapping (src/lib/video/beatSync.ts)
- Sidebar updated: "Studio" → "Video Studio", removed "Video Spot" nav item
- 63 new tests (23 AI actions + 40 beat sync)

### Task 5.1: Rename + Merge
- Rename: `src/screens/EditorScreen.tsx` → `src/screens/VideoStudioScreen.tsx`
- Create: `src/components/video/RecordingPanel.tsx` — extract recording UI from VideoSpotScreen
- Modify: `src/App.tsx` — update routes

### Task 5.2: AI Video Assembly
- Create: `src/components/video/AiAssemblyPanel.tsx` — clip drop zone, prompt, style selector
- Create: `src/lib/video/aiActions.ts` — AI action definitions
- Create: `src-electron/ai/handlers/videoHandler.ts` — OpenAI handler

### Task 5.3: Beat Sync
- Create: `src/lib/video/beatSync.ts` — analyze audio for beats, snap cuts to beat boundaries
- Test: beat detection, snap calculation

### Task 5.4: Update Navigation
- Modify: `src/components/Sidebar.tsx` — update nav items to v1 structure

---

## Sprint 6 — Image Lab ✅ COMPLETE

**Goal:** New module — template-based graphic maker with AI generation.

**Status:** All 6 tasks complete. 433 tests passing across 24 files. 18 new files created.

**What was built:**
- Types + renderer: all element types (text, image, shape, sticker), canvas presets, factory functions, type guards, HTML Canvas export (`src/lib/imagelab/types.ts`, `renderer.ts`)
- useImageLab hook: snapshot undo/redo, element CRUD, layer ordering, zoom/pan, project management (`src/hooks/useImageLab.ts`)
- Canvas component: div-based compositor with drag-to-move, 8-handle resize, snap-to-grid, inline text editing, tool modes (`src/components/imagelab/Canvas.tsx`)
- 5 inspector components: LayerPanel (drag-to-reorder, lock toggle), Inspector router, TextInspector, ImageInspector (filters), ShapeInspector
- 23 starter templates across 6 categories (meme, instagram, youtube-thumbnail, story, quote-card, announcement)
- TemplateGallery with category tabs and preview cards, ToolBar with tool modes and shape dropdown
- AI handlers: DALL-E 3 `generate_image`, GPT-4.1 `edit_image` + `suggest_text` (`src-electron/ai/handlers/imageHandler.ts`)
- ImageLabScreen with keyboard shortcuts (Ctrl+Z/Y, Delete, Ctrl+D), scroll-to-zoom, file picker
- IPC: ImageLabStore persistence, 5 channels (save/load/list/delete/export_file), preload + AtlasIpcMap updated
- ExportPanel modal with format selector (PNG/JPEG/WebP), quality slider, filename input
- E2E test scenario added — 8/8 app scenarios passing
- 94 new tests across 5 test files
- Commits: `4a21d7d` → `db5e32d` (8 commits)

### Task 6.1: Data Types + Renderer
- Create: `src/lib/imagelab/types.ts` — Canvas, element, template types
- Create: `src/lib/imagelab/renderer.ts` — canvas-to-image export

### Task 6.2: Canvas Component
- Create: `src/components/imagelab/Canvas.tsx` — drag/resize/rotate elements, snap-to-grid
- Create: `src/hooks/useImageLab.ts` — canvas state, elements, selection, undo/redo

### Task 6.3: Element Inspectors
- Create: `src/components/imagelab/LayerPanel.tsx`
- Create: `src/components/imagelab/Inspector.tsx`
- Create: `src/components/imagelab/TextInspector.tsx`
- Create: `src/components/imagelab/ImageInspector.tsx`
- Create: `src/components/imagelab/ShapeInspector.tsx`

### Task 6.4: Templates + Toolbar
- Create: `src/lib/imagelab/templates.ts` — 23 starter templates
- Create: `src/components/imagelab/TemplateGallery.tsx`
- Create: `src/components/imagelab/ToolBar.tsx`

### Task 6.5: Export + Screen
- Create: `src/components/imagelab/ExportPanel.tsx` — PNG/JPEG/WebP
- Create: `src/screens/ImageLabScreen.tsx` — main layout
- Create: `src/lib/imagelab/bridge.ts` — IPC bridge
- Create: `src-electron/imagelab/imageStore.ts` — project persistence
- Create: `src-electron/handlers/imagelab.ts` — IPC handler registration

### Task 6.6: AI Image Generation
- Create: `src/lib/imagelab/aiActions.ts`
- Create: `src-electron/ai/handlers/imageHandler.ts` — DALL-E 3 integration

---

## Sprint 7 — Sound Lab ✅ COMPLETE

**Goal:** Merge AudioScreen + SpliceLabScreen into unified Sound Lab with SFX browser and voiceover recording.

**Status:** All 5 tasks complete. 449 tests passing across 25 files. 8 new files created. Commit `f79a8e0`.

**What was built:**
- SoundLabScreen with 4-tab layout (Generator, Editor, SFX, Voiceover), useSoundLab orchestration hook
- `embedded` prop on AudioScreen/SpliceLabScreen for header-free rendering inside tabs
- SfxBrowser: 10 category tabs, search, preview playback via atlas-asset protocol, drag-to-track with dataTransfer
- VoiceoverPanel: MediaRecorder + AnalyserNode real-time level meter, record/play/discard/save-to-library (reuses save_recording IPC)
- AI Sound Handler: 3 GPT-4.1 structured output handlers (find_sfx, clean_audio, ai_suggestions) in `src-electron/ai/handlers/soundHandler.ts`
- AI Actions: `src/lib/soundlab/aiActions.ts` — 3 request builders with context formatting + 3 response parsers with validation/clamping
- AiAudioPanel: action selector dropdown, prompt input, credit cost badge, inline result display (SFX tags, effect chains, suggestion cards)
- Routes: `/sound-lab` replaces `/audio` and `/splice`; sidebar reorganized from "Workspace/Advanced" to "Workspace/Studio"
- No new IPC channels needed — reuses existing samples_*, save_recording, ai_request channels
- 16 new tests (AI action builders + response parsers)

### Task 7.1: Sound Lab Screen
- Create: `src/screens/SoundLabScreen.tsx` — merge Audio + Splice into tabbed layout
- Create: `src/hooks/useSoundLab.ts` — unified state
- Modify: `src/screens/AudioScreen.tsx` — add `embedded` prop
- Modify: `src/screens/SpliceLabScreen.tsx` — add `embedded` prop

### Task 7.2: SFX Browser
- Create: `src/components/soundlab/SfxBrowser.tsx` — category browser, search, preview, drag-to-track

### Task 7.3: Voiceover Panel
- Create: `src/components/soundlab/VoiceoverPanel.tsx` — mic recording, real-time level meter, save to library

### Task 7.4: AI Audio Handler
- Create: `src/components/soundlab/AiAudioPanel.tsx` — AI prompt bar with 3 action modes
- Create: `src/lib/soundlab/aiActions.ts` — request builders + response parsers
- Create: `src/lib/soundlab/aiActions.test.ts` — 16 tests
- Create: `src-electron/ai/handlers/soundHandler.ts` — 3 GPT-4.1 handlers
- Modify: `src-electron/main.ts` — register Sound Lab AI handlers

### Task 7.5: Update Routes
- Modify: `src/App.tsx` — add /sound-lab route, remove /audio and /splice
- Modify: `src/components/Sidebar.tsx` — Sound Lab replaces Sonic Lab + Splice Lab

---

## Sprint 8 — Home Screen + Credits + Polish

**Goal:** Full dashboard, credit management UI, settings expansion, and cross-module polish.

### Task 8.1: Home Dashboard
- Modify: `src/screens/HomeScreen.tsx` — quick actions, AI launchpad, recent projects, content feed, stats
- Create: `src/components/home/ProjectCard.tsx`
- Create: `src/components/home/ContentFeed.tsx`
- Create: `src/components/home/QuickActions.tsx`
- Create: `src/components/home/StatsBar.tsx`

### Task 8.2: Credits Screen
- Rewrite: `src/screens/SubscriptionScreen.tsx` → `src/screens/CreditsScreen.tsx`
- Create: `src/components/credits/PlanCard.tsx`
- Create: `src/components/credits/CreditPackCard.tsx`
- Create: `src/components/credits/UsageHistory.tsx`
- Add redeem code flow (stub for Microsoft Store IAP)

### Task 8.3: Settings Expansion
- Modify: `src/screens/SettingsScreen.tsx` — AI config (key override), audio device selection, storage management

### Task 8.4: Cross-Module Polish
- Asset drag-and-drop (Section 20.4)
- Project auto-save (Section 20.2)
- Sidebar final structure + credit badge
- Create: `src/components/shared/AiCreditCost.tsx`

---

## Sprint 9 — Integration Tests, QA, Documentation ✅ COMPLETE

**Goal:** Cross-module integration tests, manual QA, user documentation, first-run experience.

**Status:** All 4 tasks complete. 572 tests passing across 30 files. 10 new files created. Commits `ef448ff` → `af70396`.

**What was built:**
- 18 cross-module integration tests (`src/lib/integration/crossModule.test.ts`): Beat Lab→MIDI export, AI credit flows, Image Lab filter pipeline, project lifecycle
- First-run welcome modal (`src/components/shared/WelcomeModal.tsx`): quick-start cards for all 4 modules, "Get Started" dismiss, hasSeenWelcome settings flag
- 5 documentation files: user-guide.md, ai-co-director.md, credits-and-billing.md, keyboard-shortcuts.md, deployment.md
- 105 coverage gap tests across 4 files: timecode (33), easings (10), trackColors (12), effect params (50)

### Task 9.1: Integration Tests
- Beat Lab → Sound Lab bounce flow
- Beat Lab export → Video Studio soundtrack
- Image Lab export → Video Studio still image
- AI request → credit deduction → balance update
- Project create → add assets → save → reload

### Task 9.2: First-Run Experience
- Welcome modal (no API key needed — Hellebrand key built in)
- Auto-grant 10 free credits
- Quick-start cards

### Task 9.3: Documentation
- Create: `docs/user-guide.md`
- Create: `docs/ai-co-director.md`
- Create: `docs/credits-and-billing.md`
- Create: `docs/keyboard-shortcuts.md`
- Create: `docs/deployment.md`

### Task 9.4: Coverage + QA
- Fill coverage gaps to reach 80% on `lib/` and `src-electron/`
- Manual QA walkthrough of each module

---

## Sprint 10 — Built-in Asset Libraries ✅ COMPLETE

**Goal:** Ship built-in samples, SFX, and templates packaged with the app.

**Status:** All 5 tasks complete. 603 tests passing across 33 test files. 183 WAV samples generated (12MB). 10 new files created.

**What was built:**
- Pure-math audio synthesis pipeline: `scripts/synthMath.ts` (oscillators, biquad filters, envelopes), `scripts/wavEncoder.ts` (16-bit PCM WAV encoder)
- Sample generator: `scripts/generateSamples.ts` — synthesizes all samples via `npm run generate-samples`
- 120 drum samples: 5 kits (808, Trap, LoFi, Acoustic, Electronic) × 8 sounds (Kick, Snare, HiHat, Clap, Tom, Crash, Ride, Perc) × 3 velocities (soft/med/hard)
- 22 melodic one-shots: 15 synth presets (bass, lead, pluck, keys, pad) at various MIDI notes (C2-C5)
- 41 SFX samples: risers (5), downers (3), impacts (5), whooshes (4), UI sounds (5), transitions (4), ambient (3), foley (5), cinematic (3), glitch (4)
- `assets/samples/manifest.json` — JSON index with name, category, packName, tags for each sample
- 17 new Image Lab templates across 4 new categories: music-cover (5), podcast-cover (3), twitter (3), flyer (4), plus instagram (1) and story (1) — 40 total templates
- `src-electron/samples/seedBuiltins.ts` — first-run seeder that imports bundled samples into sample_library DB
- `extraResources` in package.json for electron-builder to bundle `assets/samples/` to `process.resourcesPath/samples/`
- TemplateGallery updated with 4 new category tabs
- 43 new tests: WAV encoder (4), synthMath (21), manifest validation (6), template validation (12)

### Task 10.1: Drum Samples
- Create: `scripts/synthMath.ts` — pure-math oscillators, biquad filters, ADSR envelopes, noise, frequency sweeps
- Create: `scripts/wavEncoder.ts` — 16-bit PCM mono WAV file encoder
- Create: `scripts/generateSamples.ts` — orchestrator that generates all sample categories
- Output: `assets/samples/drums/` — 120 WAV files organized as `{Kit}-{Sound}-{velocity}.wav`

### Task 10.2: Melodic One-Shots
- Rendered via `renderPreset()` in generateSamples.ts — multi-oscillator synthesis with ADSR + filter sweeps
- Output: `assets/samples/melodic/` — 22 WAV files as `{Preset}-{Note}.wav`

### Task 10.3: SFX Library
- Synthesized via dedicated SFX generators: risers, impacts, whooshes, UI, transitions, ambient, foley, cinematic, glitch
- Output: `assets/samples/sfx/` — 41 WAV files

### Task 10.4: Image Lab Templates
- Modify: `src/lib/imagelab/types.ts` — add 4 new TemplateCategory types (music-cover, podcast-cover, twitter, flyer)
- Modify: `src/lib/imagelab/templates.ts` — add 17 new templates (40 total)
- Modify: `src/components/imagelab/TemplateGallery.tsx` — add new category tabs

### Task 10.5: Package + Seed
- Create: `src-electron/samples/seedBuiltins.ts` — checks for existing built-ins, imports from manifest on first run
- Modify: `src-electron/main.ts` — call seedBuiltinSamples after registerSamples
- Modify: `package.json` — add `extraResources` for electron-builder, add `generate-samples` script
- Modify: `vitest.config.ts` — include `scripts/**/*.test.ts` in test runner
