import path from "node:path";
import { pathToFileURL } from "node:url";
import {
	app,
	BrowserWindow,
	ipcMain,
	protocol,
	net,
	session,
} from "electron";

import { CacheManager } from "./encoding/cache";
import { SettingsStore } from "./settings/store";
import { JobQueue } from "./encoding/queue";
import { type EncodeSettings, DEFAULT_ENCODE_SETTINGS } from "./encoding/ffmpeg";
import { spawnWorker } from "./encoding/worker";
import { MusicLibrary } from "./music/library";
import { SpliceProjectStore } from "./splice/fileIO";
import { RecordingsStore } from "./videospot/recordings";
import { EditorProjectStore } from "./editor/projectStore";

import { register as registerEncoding } from "./handlers/encoding";
import { register as registerSettings } from "./handlers/settings";
import { register as registerMusic } from "./handlers/music";
import { register as registerSplice } from "./handlers/splice";
import { register as registerEditor } from "./handlers/editor";
import { register as registerVideospot } from "./handlers/videospot";
import { register as registerCaptions } from "./handlers/captions";
import { register as registerSystem } from "./handlers/system";
import { register as registerProjects } from "./handlers/projects";
import { register as registerAssets } from "./handlers/assets";
import { register as registerCredits } from "./handlers/credits";
import { register as registerAi } from "./handlers/ai";
import { getDb, closeDb } from "./db/database";
import { migrateFromJsonStores } from "./db/migrations";
import { ProjectStore } from "./projects/projectStore";
import { AssetStore } from "./assets/assetStore";
import { CreditStore } from "./credits/creditStore";
import { CreditGate } from "./ai/creditGate";
import { SampleStore } from "./samples/sampleStore";
import { seedBuiltinSamples } from "./samples/seedBuiltins";
import { register as registerSamples } from "./handlers/samples";
import { register as registerSoundfont } from "./handlers/soundfont";
import { registerBeatLabHandlers } from "./ai/handlers/beatLabHandler";
import { registerVideoHandlers } from "./ai/handlers/videoHandler";
import { registerImageLabHandlers } from "./ai/handlers/imageHandler";
import { registerSoundLabHandlers } from "./ai/handlers/soundHandler";
import { registerTransitionHandlers } from "./ai/handlers/transitionHandler";
import { ImageLabStore } from "./imagelab/imageStore";
import { register as registerImageLab } from "./handlers/imagelab";

if (process.env.ATLAS_TEST_DATA_DIR) {
	app.setPath("userData", process.env.ATLAS_TEST_DATA_DIR);
}

let mainWindow: BrowserWindow | null = null;
let cache: CacheManager;
let queue: JobQueue;
let settings: EncodeSettings;
let appSettings: SettingsStore;
let musicLibrary: MusicLibrary;
let spliceProjectStore: SpliceProjectStore;
let recordingsStore: RecordingsStore;
let editorProjectStore: EditorProjectStore;
let activeCancels: Map<string, AbortController>;

function getMainWindow(): BrowserWindow | null {
	return mainWindow;
}

protocol.registerSchemesAsPrivileged([
	{
		scheme: "atlas-asset",
		privileges: {
			standard: true,
			secure: true,
			supportFetchAPI: true,
			stream: true,
		},
	},
]);

app.whenReady().then(() => {
	protocol.handle("atlas-asset", (request) => {
		const url = new URL(request.url);
		const filePath = url.searchParams.get("path");
		if (!filePath) return new Response("Missing path", { status: 400 });
		return net.fetch(pathToFileURL(filePath).toString());
	});

	const cacheDir = path.join(app.getPath("userData"), "segment-cache");
	const settingsDir = path.join(app.getPath("userData"), "settings");
	cache = new CacheManager(cacheDir);
	queue = new JobQueue();
	settings = { ...DEFAULT_ENCODE_SETTINGS };
	appSettings = new SettingsStore(settingsDir);
	const musicDir = path.join(app.getPath("userData"), "music-library");
	musicLibrary = new MusicLibrary(musicDir);
	const spliceDir = path.join(app.getPath("userData"), "splice-projects");
	spliceProjectStore = new SpliceProjectStore(spliceDir);
	const recordingsDir = path.join(app.getPath("userData"), "recordings");
	recordingsStore = new RecordingsStore(recordingsDir);
	const editorProjectDir = path.join(app.getPath("userData"), "editor-projects");
	editorProjectStore = new EditorProjectStore(editorProjectDir);
	activeCancels = new Map();

	spawnWorker(getMainWindow, queue, cache, {
		get: () => ({ ...settings }),
	});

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

	const db = getDb();
	migrateFromJsonStores(db, app.getPath("userData")).catch((err) => {
		console.error("JSON→SQLite migration failed:", err);
	});

	const projectStore = new ProjectStore(db);
	const assetsDir = path.join(app.getPath("userData"), "assets");
	const assetStore = new AssetStore(db, assetsDir);
	const creditStore = new CreditStore(db);
	const creditGate = new CreditGate(creditStore);

	const samplesDir = path.join(app.getPath("userData"), "samples");
	const sampleStore = new SampleStore(db, samplesDir);

	registerProjects(ipcMain, projectStore);
	registerAssets(ipcMain, assetStore);
	registerCredits(ipcMain, creditStore);
	registerAi(ipcMain, creditGate);
	registerBeatLabHandlers();
	registerVideoHandlers();
	registerImageLabHandlers();
	registerSoundLabHandlers();
	registerTransitionHandlers();
	registerSamples(ipcMain, sampleStore);
	registerSoundfont(ipcMain, app.isPackaged ? path.join(process.resourcesPath) : path.join(__dirname, "..", "..", "src-electron"));

	seedBuiltinSamples(sampleStore).catch((err) => {
		console.error("[seed] Built-in sample seeding failed:", err);
	});

	const imageLabDir = path.join(app.getPath("userData"), "imagelab-projects");
	const imageLabStore = new ImageLabStore(imageLabDir);
	registerImageLab(ipcMain, imageLabStore, getMainWindow);

	session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
		const allowed = ["media", "mediaKeySystem", "display-capture", "midi", "midiSysex"];
		callback(allowed.includes(permission));
	});

	const preloadPath = path.join(__dirname, "../preload/preload.cjs");

	mainWindow = new BrowserWindow({
		title: "ATLAS STUDIO",
		width: 1400,
		height: 900,
		minWidth: 1024,
		minHeight: 700,
		webPreferences: {
			preload: preloadPath,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: false,
		},
	});

	const rendererUrl = process.env["ELECTRON_RENDERER_URL"];
	if (rendererUrl) {
		mainWindow.loadURL(rendererUrl);
	} else {
		mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
	}

	mainWindow.on("closed", () => {
		mainWindow = null;
	});
});

app.on("window-all-closed", () => {
	closeDb();
	app.quit();
});
