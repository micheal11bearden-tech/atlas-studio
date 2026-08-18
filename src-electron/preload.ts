import { contextBridge, ipcRenderer } from "electron";

const ALLOWED_CHANNELS = new Set([
	"probe_media",
	"detect_hardware_encoders",
	"compute_segment_key",
	"has_cached_segment",
	"get_cache_stats",
	"evict_cache",
	"clear_cache",
	"enqueue_encode",
	"cancel_encode",
	"pending_jobs",
	"set_encoder",
	"get_encode_settings",
	"update_encode_settings",
	"get_segment_path",
	"generate_music",
	"get_music_library",
	"delete_track",
	"get_track_path",
	"get_app_settings",
	"update_app_settings",
	"reset_app_settings",
	"get_app_local_data_dir",
	"reveal_in_explorer",
	"export_timeline",
	"show_open_dialog",
	"show_save_dialog",
	"read_audio_file",
	"save_audio_file",
	"get_splice_projects",
	"save_splice_project",
	"load_splice_project",
	"get_editor_projects",
	"save_editor_project",
	"load_editor_project",
	"delete_editor_project",
	"save_recording",
	"list_recordings",
	"delete_recording",
	"get_recording_path",
	"transcribe_video",
	"import_subtitles",
	"export_subtitles",
	"generate_ass_file",
	"import_music_files",
	"import_music_folder",
	"projects_list",
	"projects_get",
	"projects_create",
	"projects_update",
	"projects_delete",
	"assets_list",
	"assets_get",
	"assets_import",
	"assets_update",
	"assets_delete",
	"credits_balance",
	"credits_history",
	"credits_redeem",
	"ai_request",
	"ai_cancel",
	"ai_set_api_key",
	"samples_list",
	"samples_search",
	"samples_get",
	"samples_import",
	"samples_analyze",
	"samples_delete",
	"samples_categories",
	"imagelab_save",
	"imagelab_load",
	"imagelab_list",
	"imagelab_delete",
	"imagelab_export_file",
]);

const ALLOWED_EVENTS = new Set([
	"encode-progress",
	"transcription-progress",
]);

contextBridge.exposeInMainWorld("atlas", {
	invoke: (channel: string, ...args: unknown[]): Promise<unknown> => {
		if (!ALLOWED_CHANNELS.has(channel)) {
			return Promise.reject(new Error(`IPC channel "${channel}" is not allowed`));
		}
		return ipcRenderer.invoke(channel, ...args);
	},
	on: (channel: string, callback: (...args: unknown[]) => void): void => {
		if (!ALLOWED_EVENTS.has(channel)) return;
		ipcRenderer.on(channel, (_event, ...args) => callback(...args));
	},
	removeListener: (channel: string, callback: (...args: unknown[]) => void): void => {
		if (!ALLOWED_EVENTS.has(channel)) return;
		ipcRenderer.removeListener(channel, callback);
	},
});
