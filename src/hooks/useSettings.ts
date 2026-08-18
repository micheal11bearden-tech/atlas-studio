import { useState, useEffect, useCallback } from "react";
import {
	type AppSettings,
	DEFAULTS,
	getAppSettings,
	updateAppSettings,
	resetAppSettings,
} from "../lib/settings/bridge";

export function useSettings() {
	const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;
		getAppSettings()
			.then((s) => { if (!cancelled) setSettings(s); })
			.catch(() => {})
			.finally(() => { if (!cancelled) setLoading(false); });
		return () => { cancelled = true; };
	}, []);

	const updateSetting = useCallback(<K extends keyof AppSettings>(
		key: K,
		value: AppSettings[K],
	) => {
		setSettings((prev) => ({ ...prev, [key]: value }));
		window.dispatchEvent(new CustomEvent("settings-change", { detail: { [key]: value } }));
		updateAppSettings({ [key]: value }).catch((err) =>
			console.error("Failed to persist setting:", err),
		);
	}, []);

	const resetSettings = useCallback(() => {
		setSettings(DEFAULTS);
		resetAppSettings()
			.then((s) => setSettings(s))
			.catch((err) => console.error("Failed to reset settings:", err));
	}, []);

	return { settings, updateSetting, resetSettings, loading };
}
