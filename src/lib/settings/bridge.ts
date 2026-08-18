import { isElectron } from "../encoding/rustBridge";

export interface AppSettings {
	theme: "dark" | "light" | "system";
	openaiApiKey: string;
	elevenlabsApiKey: string;
	defaultResolution: "720p" | "1080p" | "4k";
	gpuAcceleration: "auto" | "on" | "off";
	aiModel: "gpt-4.1" | "gpt-4.1-mini" | "gpt-4.1-nano";
	audioInputDevice: string;
	audioOutputDevice: string;
	sampleRate: "44100" | "48000" | "96000";
	storageLocation: string;
	autosaveInterval: "off" | "30" | "60" | "120" | "300";
	hasSeenWelcome: boolean;
}

export const DEFAULTS: AppSettings = {
	theme: "dark",
	openaiApiKey: "",
	elevenlabsApiKey: "",
	defaultResolution: "1080p",
	gpuAcceleration: "auto",
	aiModel: "gpt-4.1",
	audioInputDevice: "default",
	audioOutputDevice: "default",
	sampleRate: "48000",
	storageLocation: "",
	autosaveInterval: "60",
	hasSeenWelcome: false,
};

export function getAppSettings(): Promise<AppSettings> {
	if (!isElectron()) return Promise.resolve({ ...DEFAULTS });
	return window.atlas.invoke("get_app_settings") as Promise<AppSettings>;
}

export function updateAppSettings(changes: Partial<AppSettings>): Promise<AppSettings> {
	if (!isElectron()) return Promise.resolve({ ...DEFAULTS, ...changes });
	return window.atlas.invoke("update_app_settings", changes) as Promise<AppSettings>;
}

export function resetAppSettings(): Promise<AppSettings> {
	if (!isElectron()) return Promise.resolve({ ...DEFAULTS });
	return window.atlas.invoke("reset_app_settings") as Promise<AppSettings>;
}
