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
