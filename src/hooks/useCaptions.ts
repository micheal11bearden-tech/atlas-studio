import { useState, useCallback, useEffect } from "react";
import type {
	CaptionEntry,
	CaptionStyle,
	ClipCaptions,
	TranscriptionStatus,
} from "../lib/captions/types";
import {
	DEFAULT_CAPTION_STYLE,
	DEFAULT_CLIP_CAPTIONS,
	CAPTION_PRESETS,
} from "../lib/captions/types";
import {
	transcribeVideo,
	importSubtitles,
	exportSubtitles,
	onTranscriptionProgress,
} from "../lib/captions/bridge";
import { isElectron } from "../lib/encoding/rustBridge";

export interface UseCaptionsResult {
	clipCaptions: Map<string, ClipCaptions>;
	captionStyle: CaptionStyle;
	transcriptionStatus: TranscriptionStatus;
	transcriptionMessage: string;

	setCaptionStyle: (style: CaptionStyle) => void;
	applyPreset: (presetId: string) => void;
	setClipCaptions: (clipId: string, captions: ClipCaptions) => void;
	addEntry: (clipId: string, entry: CaptionEntry) => void;
	updateEntry: (clipId: string, entryId: string, updates: Partial<CaptionEntry>) => void;
	removeEntry: (clipId: string, entryId: string) => void;
	clearClipCaptions: (clipId: string) => void;
	transcribe: (clipId: string, videoPath: string) => Promise<void>;
	importSubs: (clipId: string) => Promise<void>;
	exportSubs: (clipId: string) => Promise<void>;
	getActiveCaption: (clipId: string, timeMs: number) => CaptionEntry | null;
	getActiveWordIndex: (entry: CaptionEntry, timeMs: number) => number;
	getAllCaptionsForExport: (
		clipOrder: { clipId: string; offsetMs: number }[],
	) => CaptionEntry[];
}

export function useCaptions(): UseCaptionsResult {
	const [clipCaptions, setClipCaptionsMap] = useState<Map<string, ClipCaptions>>(new Map());
	const [captionStyle, setCaptionStyle] = useState<CaptionStyle>(DEFAULT_CAPTION_STYLE);
	const [transcriptionStatus, setTranscriptionStatus] = useState<TranscriptionStatus>("idle");
	const [transcriptionMessage, setTranscriptionMessage] = useState("");

	useEffect(() => {
		const unsub = onTranscriptionProgress((progress) => {
			setTranscriptionStatus(progress.status);
			setTranscriptionMessage(progress.message);
		});
		return unsub;
	}, []);

	const applyPreset = useCallback((presetId: string) => {
		const preset = CAPTION_PRESETS.find((p) => p.id === presetId);
		if (preset) setCaptionStyle(preset.style);
	}, []);

	const setClipCaptions = useCallback((clipId: string, captions: ClipCaptions) => {
		setClipCaptionsMap((prev) => new Map(prev).set(clipId, captions));
	}, []);

	const addEntry = useCallback((clipId: string, entry: CaptionEntry) => {
		setClipCaptionsMap((prev) => {
			const next = new Map(prev);
			const existing = next.get(clipId) ?? DEFAULT_CLIP_CAPTIONS;
			next.set(clipId, {
				entries: [...existing.entries, entry].sort((a, b) => a.startMs - b.startMs),
			});
			return next;
		});
	}, []);

	const updateEntry = useCallback((clipId: string, entryId: string, updates: Partial<CaptionEntry>) => {
		setClipCaptionsMap((prev) => {
			const next = new Map(prev);
			const existing = next.get(clipId);
			if (!existing) return prev;
			next.set(clipId, {
				entries: existing.entries.map((e) =>
					e.id === entryId ? { ...e, ...updates } : e,
				),
			});
			return next;
		});
	}, []);

	const removeEntry = useCallback((clipId: string, entryId: string) => {
		setClipCaptionsMap((prev) => {
			const next = new Map(prev);
			const existing = next.get(clipId);
			if (!existing) return prev;
			next.set(clipId, {
				entries: existing.entries.filter((e) => e.id !== entryId),
			});
			return next;
		});
	}, []);

	const clearClipCaptions = useCallback((clipId: string) => {
		setClipCaptionsMap((prev) => {
			const next = new Map(prev);
			next.set(clipId, { entries: [] });
			return next;
		});
	}, []);

	const transcribe = useCallback(async (clipId: string, videoPath: string) => {
		setTranscriptionStatus("extracting-audio");
		setTranscriptionMessage("Starting transcription...");
		try {
			const entries = await transcribeVideo(videoPath);
			setClipCaptionsMap((prev) => new Map(prev).set(clipId, { entries }));
			setTranscriptionStatus("done");
			setTranscriptionMessage(`Generated ${entries.length} caption${entries.length !== 1 ? "s" : ""}`);
		} catch (err) {
			setTranscriptionStatus("error");
			setTranscriptionMessage(err instanceof Error ? err.message : String(err));
		}
	}, []);

	const importSubs = useCallback(async (clipId: string) => {
		if (!isElectron()) return;
		try {
			const paths = await window.atlas.invoke("show_open_dialog", {
				filters: [{ name: "Subtitles", extensions: ["srt", "vtt"] }],
			}) as string[] | null;
			if (!paths || paths.length === 0) return;
			const entries = await importSubtitles(paths[0]);
			setClipCaptionsMap((prev) => new Map(prev).set(clipId, { entries }));
		} catch (err) {
			console.error("Import subtitles failed:", err);
		}
	}, []);

	const exportSubs = useCallback(async (clipId: string) => {
		if (!isElectron()) return;
		const captions = clipCaptions.get(clipId);
		if (!captions || captions.entries.length === 0) return;
		try {
			const outputPath = await window.atlas.invoke("show_save_dialog", {
				defaultPath: "captions.srt",
				filters: [
					{ name: "SRT Subtitles", extensions: ["srt"] },
					{ name: "VTT Subtitles", extensions: ["vtt"] },
				],
			}) as string | null;
			if (!outputPath) return;
			await exportSubtitles(captions.entries, outputPath);
		} catch (err) {
			console.error("Export subtitles failed:", err);
		}
	}, [clipCaptions]);

	const getActiveCaption = useCallback((clipId: string, timeMs: number): CaptionEntry | null => {
		const captions = clipCaptions.get(clipId);
		if (!captions) return null;
		return captions.entries.find(
			(e) => timeMs >= e.startMs && timeMs < e.endMs,
		) ?? null;
	}, [clipCaptions]);

	const getActiveWordIndex = useCallback((entry: CaptionEntry, timeMs: number): number => {
		if (entry.words.length === 0) return -1;
		for (let i = entry.words.length - 1; i >= 0; i--) {
			if (timeMs >= entry.words[i].startMs) return i;
		}
		return -1;
	}, []);

	const getAllCaptionsForExport = useCallback((
		clipOrder: { clipId: string; offsetMs: number }[],
	): CaptionEntry[] => {
		const merged: CaptionEntry[] = [];
		for (const { clipId, offsetMs } of clipOrder) {
			const captions = clipCaptions.get(clipId);
			if (!captions) continue;
			for (const entry of captions.entries) {
				merged.push({
					...entry,
					id: `export-${entry.id}`,
					startMs: entry.startMs + offsetMs,
					endMs: entry.endMs + offsetMs,
					words: entry.words.map((w) => ({
						...w,
						startMs: w.startMs + offsetMs,
						endMs: w.endMs + offsetMs,
					})),
				});
			}
		}
		return merged.sort((a, b) => a.startMs - b.startMs);
	}, [clipCaptions]);

	return {
		clipCaptions,
		captionStyle,
		transcriptionStatus,
		transcriptionMessage,
		setCaptionStyle,
		applyPreset,
		setClipCaptions,
		addEntry,
		updateEntry,
		removeEntry,
		clearClipCaptions,
		transcribe,
		importSubs,
		exportSubs,
		getActiveCaption,
		getActiveWordIndex,
		getAllCaptionsForExport,
	};
}
