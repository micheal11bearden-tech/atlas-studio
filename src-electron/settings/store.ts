import path from "node:path";
import fs from "node:fs";

const SETTINGS_FILE = "app-settings.json";
const SETTINGS_VERSION = 1;

export interface AppSettings {
	theme: "dark" | "light" | "system";
	openaiApiKey: string;
	elevenlabsApiKey: string;
	defaultResolution: "720p" | "1080p" | "4k";
	gpuAcceleration: "auto" | "on" | "off";
}

interface SettingsFile {
	version: number;
	settings: AppSettings;
}

const DEFAULTS: AppSettings = {
	theme: "dark",
	openaiApiKey: "",
	elevenlabsApiKey: "",
	defaultResolution: "1080p",
	gpuAcceleration: "auto",
};

export class SettingsStore {
	private dir: string;
	private data: AppSettings;

	constructor(dir: string) {
		this.dir = dir;
		fs.mkdirSync(dir, { recursive: true });

		const filePath = path.join(dir, SETTINGS_FILE);
		if (fs.existsSync(filePath)) {
			try {
				const raw = fs.readFileSync(filePath, "utf-8");
				const parsed: SettingsFile = JSON.parse(raw);
				this.data = { ...DEFAULTS, ...parsed.settings };
			} catch {
				this.data = { ...DEFAULTS };
			}
		} else {
			this.data = { ...DEFAULTS };
		}
	}

	getAll(): AppSettings {
		return { ...this.data };
	}

	update(changes: Partial<AppSettings>): AppSettings {
		Object.assign(this.data, changes);
		this.flush();
		return { ...this.data };
	}

	reset(): AppSettings {
		this.data = { ...DEFAULTS };
		this.flush();
		return { ...this.data };
	}

	private flush(): void {
		const filePath = path.join(this.dir, SETTINGS_FILE);
		const file: SettingsFile = {
			version: SETTINGS_VERSION,
			settings: this.data,
		};
		fs.writeFileSync(filePath, JSON.stringify(file, null, "\t"));
	}
}
