import type { AppSettings } from "./lib/settings/bridge";
import type { EditorProjectMeta } from "./lib/editor/bridge";
import type { Track, GenerateRequest, ImportResult } from "./lib/music/bridge";
import type { RecordingMeta } from "./lib/videospot/bridge";
import type {
	MediaInfo,
	SegmentIdentity,
	HwEncoder,
	CacheStats,
	EncodeSettingsRust,
	MuxSegment,
	MuxTransition,
	JobInfo,
} from "./lib/encoding/rustBridge";
import type { CaptionEntry, CaptionStyle } from "./lib/captions/types";
import type { SpliceProjectMeta } from "./lib/splice/types";
import type { Project } from "./lib/projects/bridge";
import type { Asset, AssetMetadata, AssetFilter } from "./lib/assets/bridge";
import type { CreditBalance, CreditTransaction, RedeemResult } from "./lib/credits/bridge";
import type { AiRequest, AiResponse } from "./lib/ai/types";
import type { Sample, SampleFilter, SampleAnalysis, SampleCategory } from "./lib/samples/bridge";

export interface AtlasIpcMap {
	// ── Encoding ──
	probe_media: { args: [args: { path: string }]; return: MediaInfo };
	detect_hardware_encoders: { args: []; return: HwEncoder[] };
	compute_segment_key: { args: [args: { identity: SegmentIdentity }]; return: string };
	has_cached_segment: { args: [args: { segmentId: string }]; return: boolean };
	get_cache_stats: { args: []; return: CacheStats };
	evict_cache: { args: [args: { maxBytes: number | null }]; return: number };
	clear_cache: { args: []; return: number };
	enqueue_encode: { args: [args: { identity: SegmentIdentity; priority: number | null }]; return: string };
	cancel_encode: { args: [args: { jobId: string }]; return: boolean };
	pending_jobs: { args: []; return: JobInfo[] };
	set_encoder: { args: [args: { codec: string }]; return: void };
	get_encode_settings: { args: []; return: EncodeSettingsRust };
	update_encode_settings: { args: [args: { codec?: string | null; width?: number | null; height?: number | null; fps?: number | null; crf?: number | null; preset?: string | null }]; return: void };
	get_segment_path: { args: [args: { segmentId: string }]; return: string | null };

	// ── Settings ──
	get_app_settings: { args: []; return: AppSettings };
	update_app_settings: { args: [args: Partial<AppSettings>]; return: AppSettings };
	reset_app_settings: { args: []; return: AppSettings };

	// ── Music ──
	generate_music: { args: [args: GenerateRequest & { name: string }]; return: Track };
	get_music_library: { args: []; return: Track[] };
	delete_track: { args: [args: { id: string }]; return: boolean };
	get_track_path: { args: [args: { id: string }]; return: string | null };
	import_music_files: { args: [args: { filePaths: string[] }]; return: ImportResult };
	import_music_folder: { args: [args: { folderPath: string }]; return: ImportResult };

	// ── System ──
	get_app_local_data_dir: { args: []; return: string };
	reveal_in_explorer: { args: [args: { path: string }]; return: void };
	export_timeline: { args: [args: { segments: MuxSegment[]; transitions: MuxTransition[]; outputPath: string; assFilePath?: string }]; return: string };
	show_open_dialog: { args: [args: { filters?: { name: string; extensions: string[] }[]; properties?: ("openFile" | "openDirectory" | "multiSelections")[] }]; return: string[] | null };
	show_save_dialog: { args: [args: { defaultPath?: string; filters?: { name: string; extensions: string[] }[] }]; return: string | null };

	// ── Splice ──
	read_audio_file: { args: [args: { path: string }]; return: ArrayBuffer };
	save_audio_file: { args: [args: { path: string; data: ArrayBuffer }]; return: void };
	get_splice_projects: { args: []; return: SpliceProjectMeta[] };
	save_splice_project: { args: [args: { id: string; data: string }]; return: void };
	load_splice_project: { args: [args: { id: string }]; return: string | null };

	// ── Editor ──
	get_editor_projects: { args: []; return: EditorProjectMeta[] };
	save_editor_project: { args: [args: { id: string; data: string }]; return: void };
	load_editor_project: { args: [args: { id: string }]; return: string | null };
	delete_editor_project: { args: [args: { id: string }]; return: boolean };

	// ── Video Spot ──
	save_recording: { args: [args: { name: string; data: number[]; durationMs: number }]; return: RecordingMeta };
	list_recordings: { args: []; return: RecordingMeta[] };
	delete_recording: { args: [args: { id: string }]; return: boolean };
	get_recording_path: { args: [args: { id: string }]; return: string | null };

	// ── Captions ──
	transcribe_video: { args: [args: { videoPath: string }]; return: CaptionEntry[] };
	import_subtitles: { args: [args: { path: string }]; return: CaptionEntry[] };
	export_subtitles: { args: [args: { entries: CaptionEntry[]; outputPath: string }]; return: string };
	generate_ass_file: { args: [args: { entries: CaptionEntry[]; style: CaptionStyle; videoWidth: number; videoHeight: number }]; return: string };

	// ── Projects ──
	projects_list: { args: [filter?: { search?: string; limit?: number }]; return: Project[] };
	projects_get: { args: [args: { id: string }]; return: Project | null };
	projects_create: { args: [args: { name: string; description?: string }]; return: Project };
	projects_update: { args: [args: { id: string; changes: Partial<Omit<Project, "id" | "createdAt">> }]; return: Project };
	projects_delete: { args: [args: { id: string }]; return: boolean };

	// ── Assets ──
	assets_list: { args: [filter?: AssetFilter]; return: Asset[] };
	assets_get: { args: [args: { id: string }]; return: Asset | null };
	assets_import: { args: [args: { filePath: string; type: Asset["type"]; subtype: string; name?: string; durationMs?: number; width?: number; height?: number; mimeType: string; metadata?: Partial<AssetMetadata>; projectId?: string; tags?: string[] }]; return: Asset };
	assets_update: { args: [args: { id: string; changes: Partial<Pick<Asset, "name" | "tags" | "isFavorite" | "projectId" | "metadata">> }]; return: Asset };
	assets_delete: { args: [args: { id: string }]; return: boolean };

	// ── Credits ──
	credits_balance: { args: []; return: CreditBalance };
	credits_history: { args: [args?: { limit?: number }]; return: CreditTransaction[] };
	credits_redeem: { args: [args: { code: string }]; return: RedeemResult };

	// ── AI ──
	ai_request: { args: [args: AiRequest & { requestId?: string }]; return: AiResponse };
	ai_cancel: { args: [args: { requestId: string }]; return: void };
	ai_set_api_key: { args: [args: { key: string }]; return: void };

	// ── Image Lab ──
	imagelab_save: { args: [args: { id: string; data: string }]; return: void };
	imagelab_load: { args: [args: { id: string }]; return: string | null };
	imagelab_list: { args: []; return: string[] };
	imagelab_delete: { args: [args: { id: string }]; return: boolean };
	imagelab_export_file: { args: [args: { dataUrl: string }]; return: string | null };

	// ── Sample Library ──
	samples_list: { args: [filter?: SampleFilter]; return: Sample[] };
	samples_search: { args: [args: { query: string }]; return: Sample[] };
	samples_get: { args: [args: { id: string }]; return: Sample | null };
	samples_import: { args: [args: { filePath: string; name?: string; category?: SampleCategory; tags?: string[]; packName?: string }]; return: Sample };
	samples_analyze: { args: [args: { filePath: string }]; return: SampleAnalysis };
	samples_delete: { args: [args: { id: string }]; return: boolean };
	samples_categories: { args: []; return: { category: SampleCategory; count: number }[] };

	// ── SoundFont ──
	soundfont_load_bundled: { args: []; return: ArrayBuffer | null };
	soundfont_load_file: { args: [args: { filePath: string }]; return: ArrayBuffer | null };
	soundfont_list_bundled: { args: []; return: string[] };
}

export type AtlasChannel = keyof AtlasIpcMap;

interface AtlasBridge {
	invoke<K extends AtlasChannel>(
		channel: K,
		...args: AtlasIpcMap[K]["args"]
	): Promise<AtlasIpcMap[K]["return"]>;
	on(channel: string, callback: (...args: unknown[]) => void): void;
	removeListener(channel: string, callback: (...args: unknown[]) => void): void;
}

declare global {
	interface Window {
		atlas: AtlasBridge;
		electronAPI?: {
			invokeAi: (channel: string, prompt: string, options: Record<string, unknown>) => Promise<string | undefined>;
		};
	}
}

export {};
