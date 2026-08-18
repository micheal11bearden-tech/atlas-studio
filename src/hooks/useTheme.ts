import { useEffect } from "react";
import { useSettings } from "./useSettings";

type ResolvedTheme = "dark" | "light";

function resolveTheme(preference: string): ResolvedTheme {
	if (preference === "light") return "light";
	if (preference === "dark") return "dark";
	return window.matchMedia("(prefers-color-scheme: light)").matches
		? "light"
		: "dark";
}

export function useTheme() {
	const { settings } = useSettings();

	useEffect(() => {
		const doc = document.documentElement;
		doc.dataset.theme = resolveTheme(settings.theme);

		requestAnimationFrame(() => {
			doc.dataset.themeReady = "";
		});

		if (settings.theme !== "system") return;

		const mq = window.matchMedia("(prefers-color-scheme: light)");
		const handler = (e: MediaQueryListEvent) => {
			doc.dataset.theme = e.matches ? "light" : "dark";
		};
		mq.addEventListener("change", handler);
		return () => mq.removeEventListener("change", handler);
	}, [settings.theme]);

	useEffect(() => {
		const doc = document.documentElement;
		const handler = (e: Event) => {
			const theme = (e as CustomEvent).detail?.theme;
			if (theme) doc.dataset.theme = resolveTheme(theme);
		};
		window.addEventListener("settings-change", handler);
		return () => window.removeEventListener("settings-change", handler);
	}, []);
}
