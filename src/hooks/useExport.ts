import { useState, useCallback } from "react";
import type { Timeline, ExportState, ClipTransition } from "../lib/encoding/types";
import type { MediaItem } from "../components/MediaPool";
import type { CaptionEntry, CaptionStyle } from "../lib/captions/types";
import { getMissingSegments, exportTimeline } from "../lib/encoding/exportMux";

interface UseExportResult {
	exportState: ExportState | null;
	canExport: boolean;
	missingSegments: string[];
	checkReadiness: (timeline: Timeline, mediaItems: MediaItem[]) => Promise<boolean>;
	startExport: (
		timeline: Timeline,
		mediaItems: MediaItem[],
		captionEntries?: CaptionEntry[],
		captionStyle?: CaptionStyle,
		clipTransitions?: Record<string, ClipTransition>,
	) => Promise<void>;
}

export function useExport(): UseExportResult {
	const [exportState, setExportState] = useState<ExportState | null>(null);
	const [missingSegments, setMissingSegments] = useState<string[]>([]);
	const [hasClipsOnTimeline, setHasClipsOnTimeline] = useState(false);

	const checkReadiness = useCallback(
		async (timeline: Timeline, mediaItems: MediaItem[]): Promise<boolean> => {
			if (timeline.clips.length === 0) {
				setHasClipsOnTimeline(false);
				setMissingSegments([]);
				return false;
			}
			setHasClipsOnTimeline(true);
			const missing = await getMissingSegments(timeline, mediaItems);
			setMissingSegments(missing);
			return missing.length === 0;
		},
		[],
	);

	const startExport = useCallback(
		async (
			timeline: Timeline,
			mediaItems: MediaItem[],
			captionEntries?: CaptionEntry[],
			captionStyle?: CaptionStyle,
			clipTransitions?: Record<string, ClipTransition>,
		) => {
			setExportState(null);

			if (timeline.clips.length === 0) {
				setExportState({
					status: "error",
					progress: 0,
					errorMessage: "Add at least one video clip to the timeline before exporting.",
				});
				return;
			}

			const missing = await getMissingSegments(timeline, mediaItems);
			if (missing.length > 0) {
				setMissingSegments(missing);
				setExportState({
					status: "error",
					progress: 0,
					errorMessage: `Waiting for ${missing.length} clip${missing.length > 1 ? "s" : ""} to finish encoding.`,
				});
				return;
			}

			let outputPath: string | null;
			try {
				outputPath = await window.atlas.invoke("show_save_dialog", {
					defaultPath: "export.mp4",
					filters: [{ name: "MP4 Video", extensions: ["mp4"] }],
				}) as string | null;
			} catch (err) {
				setExportState({
					status: "error",
					progress: 0,
					errorMessage: err instanceof Error ? err.message : String(err),
				});
				return;
			}

			if (!outputPath) return;

			try {
				await exportTimeline(timeline, mediaItems, outputPath, setExportState, captionEntries, captionStyle, clipTransitions);
			} catch (err) {
				setExportState({
					status: "error",
					progress: 0,
					errorMessage: err instanceof Error ? err.message : String(err),
				});
			}
		},
		[],
	);

	const canExport = hasClipsOnTimeline && missingSegments.length === 0;

	return { exportState, canExport, missingSegments, checkReadiness, startExport };
}
