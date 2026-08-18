import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
	main: {
		plugins: [externalizeDepsPlugin()],
		build: {
			outDir: "dist-electron/main",
			rollupOptions: {
				input: "src-electron/main.ts",
			},
		},
	},
	preload: {
		plugins: [externalizeDepsPlugin()],
		build: {
			outDir: "dist-electron/preload",
			lib: {
				entry: "src-electron/preload.ts",
			},
			rollupOptions: {
				output: {
					format: "cjs",
					entryFileNames: "preload.cjs",
				},
			},
		},
	},
	renderer: {
		plugins: [react(), tailwindcss()],
		root: ".",
		build: {
			outDir: "dist",
			rollupOptions: {
				input: "index.html",
			},
		},
	},
});
