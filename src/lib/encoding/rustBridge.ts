export function isElectron(): boolean {
	return typeof window !== "undefined" && "atlas" in window;
}

// ── Types mirroring backend structs ────────────────────────────

export interface MediaInfo {
	duration_ms: number;
	width: number;
	height: number;
	fps: number;
	codec: string;
	has_audio: boolean;
	audio_codec: string | null;
	file_size_bytes: number;
}

export interface SegmentIdentity {
	source_path: string;
	in_point_ms: number;
	out_point_ms: number;
	effects: SegmentEffectsRust;
}

export interface SegmentEffectsRust {
	brightness: number;
	contrast: number;
	saturation: number;
	speed: number;
}

export interface HwEncoder {
	codec: string;
	label: string;
}

export interface CacheStats {
	segment_count: number;
	total_bytes: number;
	max_bytes: number;
	usage_percent: number;
}

export interface EncodeSettingsRust {
	codec: string;
	width: number;
	height: number;
	fps: number;
	crf: number;
	preset: string;
	pix_fmt: string;
}

export interface EncodeProgressEvent {
	job_id: string;
	segment_id: string;
	status: string;
	frames_done: number;
	frames_total: number;
	speed: number;
}

export interface MuxSegment {
	path: string;
	in_point_ms: number | null;
	out_point_ms: number | null;
}

export interface MuxTransition {
	transition_type: string;
	duration_ms: number;
	after_segment_index: number;
	expr?: string;
}

export interface JobInfo {
	job_id: string;
	segment_id: string;
	priority: number;
}

// ── Encoding commands ───────────────────────────────────────────

export function probeMedia(path: string): Promise<MediaInfo> {
	return window.atlas.invoke("probe_media", { path }) as Promise<MediaInfo>;
}

export function detectHardwareEncoders(): Promise<HwEncoder[]> {
	return window.atlas.invoke("detect_hardware_encoders") as Promise<HwEncoder[]>;
}

export function computeSegmentKey(identity: SegmentIdentity): Promise<string> {
	return window.atlas.invoke("compute_segment_key", { identity }) as Promise<string>;
}

export function hasCachedSegment(segmentId: string): Promise<boolean> {
	return window.atlas.invoke("has_cached_segment", { segmentId }) as Promise<boolean>;
}

export function getCacheStats(): Promise<CacheStats> {
	return window.atlas.invoke("get_cache_stats") as Promise<CacheStats>;
}

export function evictCache(maxBytes?: number): Promise<number> {
	return window.atlas.invoke("evict_cache", { maxBytes: maxBytes ?? null }) as Promise<number>;
}

export function clearCache(): Promise<number> {
	return window.atlas.invoke("clear_cache") as Promise<number>;
}

export function enqueueEncode(
	identity: SegmentIdentity,
	priority?: number,
): Promise<string> {
	return window.atlas.invoke("enqueue_encode", { identity, priority: priority ?? null }) as Promise<string>;
}

export function cancelEncode(jobId: string): Promise<boolean> {
	return window.atlas.invoke("cancel_encode", { jobId }) as Promise<boolean>;
}

export function pendingJobs(): Promise<JobInfo[]> {
	return window.atlas.invoke("pending_jobs") as Promise<JobInfo[]>;
}

export function setEncoder(codec: string): Promise<void> {
	return window.atlas.invoke("set_encoder", { codec }) as Promise<void>;
}

export function getEncodeSettings(): Promise<EncodeSettingsRust> {
	return window.atlas.invoke("get_encode_settings") as Promise<EncodeSettingsRust>;
}

export function updateEncodeSettings(settings: Partial<EncodeSettingsRust>): Promise<void> {
	return window.atlas.invoke("update_encode_settings", {
		codec: settings.codec ?? null,
		width: settings.width ?? null,
		height: settings.height ?? null,
		fps: settings.fps ?? null,
		crf: settings.crf ?? null,
		preset: settings.preset ?? null,
	}) as Promise<void>;
}

export function getSegmentPath(segmentId: string): Promise<string | null> {
	return window.atlas.invoke("get_segment_path", { segmentId }) as Promise<string | null>;
}

// ── Export commands ──────────────────────────────────────────────

export function exportTimeline(
	segments: MuxSegment[],
	transitions: MuxTransition[],
	outputPath: string,
	assFilePath?: string,
): Promise<string> {
	return window.atlas.invoke("export_timeline", { segments, transitions, outputPath, assFilePath }) as Promise<string>;
}

// ── Events ──────────────────────────────────────────────────────

export function onEncodeProgress(
	callback: (event: EncodeProgressEvent) => void,
): () => void {
	if (!isElectron()) return () => {};

	const handler = (data: unknown) => callback(data as EncodeProgressEvent);
	window.atlas.on("encode-progress", handler);
	return () => window.atlas.removeListener("encode-progress", handler);
}
