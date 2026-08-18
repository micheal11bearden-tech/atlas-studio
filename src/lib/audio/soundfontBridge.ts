import { isElectron } from "../encoding/rustBridge";

export async function loadBundledSoundFont(): Promise<ArrayBuffer | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("soundfont_load_bundled");
}

export async function loadSoundFontFile(filePath: string): Promise<ArrayBuffer | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("soundfont_load_file", { filePath });
}

export async function listBundledSoundFonts(): Promise<string[]> {
	if (!isElectron()) return [];
	return await window.atlas.invoke("soundfont_list_bundled");
}
