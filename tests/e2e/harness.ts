import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { spawn, type ChildProcess } from "node:child_process";
import { _electron as electron, type ElectronApplication, type Page } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");
const SHOTS_DIR = path.join(__dirname, "shots");

export interface StudioSession {
	app: ElectronApplication;
	page: Page;
	dataDir: string;
	viteProcess: ChildProcess;
}

async function findFreePort(): Promise<number> {
	return new Promise((resolve) => {
		const server = net.createServer();
		server.listen(0, () => {
			const port = (server.address() as net.AddressInfo).port;
			server.close(() => resolve(port));
		});
	});
}

async function startViteDevServer(port: number): Promise<ChildProcess> {
	const vite = spawn("npx", ["vite", "--port", String(port), "--strictPort"], {
		cwd: PROJECT_ROOT,
		shell: true,
		stdio: ["ignore", "pipe", "pipe"],
	});

	await new Promise<void>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error("Vite dev server startup timed out")), 30_000);

		function onData(chunk: Buffer) {
			const text = chunk.toString();
			if (text.includes("Local:") || text.includes("ready in")) {
				clearTimeout(timeout);
				resolve();
			}
		}

		vite.stdout?.on("data", onData);
		vite.stderr?.on("data", onData);
		vite.on("error", (err) => { clearTimeout(timeout); reject(err); });
		vite.on("exit", (code) => {
			clearTimeout(timeout);
			reject(new Error(`Vite exited with code ${code}`));
		});
	});

	return vite;
}

export async function launch(): Promise<StudioSession> {
	const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-test-"));
	fs.mkdirSync(SHOTS_DIR, { recursive: true });

	const mainPath = path.resolve(PROJECT_ROOT, "dist-electron/main/main.js");
	if (!fs.existsSync(mainPath)) {
		throw new Error(
			`Built main not found at ${mainPath}. Run "npm run build" first.`,
		);
	}

	const port = await findFreePort();
	console.log(`Starting Vite dev server on port ${port}...`);
	const viteProcess = await startViteDevServer(port);
	console.log("Vite dev server ready.");

	const app = await electron.launch({
		args: [mainPath],
		env: {
			...process.env,
			ATLAS_TEST_DATA_DIR: dataDir,
			ELECTRON_RENDERER_URL: `http://localhost:${port}`,
			NODE_ENV: "test",
		},
	});

	const page = await app.firstWindow();
	await page.waitForLoadState("domcontentloaded");
	await page.waitForTimeout(1000);

	return { app, page, dataDir, viteProcess };
}

export async function screenshot(page: Page, name: string): Promise<string> {
	const filePath = path.join(SHOTS_DIR, `${name}.png`);
	await page.screenshot({ path: filePath, fullPage: true });
	console.log(`Screenshot saved: ${filePath}`);
	return filePath;
}

export async function clickNav(page: Page, label: string): Promise<void> {
	await page.click(`nav >> text="${label}"`);
	await page.waitForLoadState("domcontentloaded");
	await page.waitForTimeout(500);
}

export async function cleanup(session: StudioSession): Promise<void> {
	await session.app.close();
	session.viteProcess.kill();
	fs.rmSync(session.dataDir, { recursive: true, force: true });
}
