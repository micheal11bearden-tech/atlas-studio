import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { nanoid } from "nanoid";
import { MediaPool, type MediaItem } from "../components/MediaPool";
import { useEncodingQueue } from "../context/EncodingContext";
import { useEncodingPipeline } from "../hooks/useEncodingPipeline";
import { useExport } from "../hooks/useExport";
import { useDebouncedEncode } from "../hooks/useDebouncedEncode";
import { useCaptions } from "../hooks/useCaptions";
import { useEditorState } from "../hooks/useEditorState";
import { useTimelinePlayback } from "../hooks/useTimelinePlayback";
import type { Timeline, ClipTrim } from "../lib/encoding/types";
import { DEFAULT_IMAGE_DURATION, DEFAULT_TRANSITION } from "../lib/encoding/types";
import { DEFAULT_CLIP_CAPTIONS } from "../lib/captions/types";
import type { EditorProjectFile } from "../lib/editor/types";
import { isLegacyState } from "../lib/editor/types";
import { buildVideoTimeline } from "../lib/editor/buildVideoTimeline";
import { probeMedia } from "../lib/encoding/rustBridge";
import { saveEditorProject, loadEditorProject, getEditorProjects } from "../lib/editor/bridge";
import type { EffectInstance } from "../lib/video/effects/types";
import type { VideoClipInstance, VideoTrack } from "../lib/video/timeline/types";
import { createVideoTrack, isVideoTrack } from "../lib/video/timeline/types";
import { migrateV1toV2 } from "../lib/video/timeline/migration";
import { EffectChainPanel } from "../components/inspector/EffectChainPanel";
import { FilterBrowser } from "../components/inspector/FilterBrowser";
import { getSpeedFromChain } from "../lib/video/effects/apply";
import { TrimPanel } from "../components/inspector/TrimPanel";
import { ImageDurationPanel } from "../components/inspector/ImageDurationPanel";
import { CaptionStylePanel } from "../components/inspector/CaptionStylePanel";
import { CaptionEntryPanel } from "../components/inspector/CaptionEntryPanel";
import { TimelinePreview } from "../components/TimelinePreview";
import { TransitionPanel } from "../components/inspector/TransitionPanel";
import { LoopPanel } from "../components/inspector/LoopPanel";
import { SpeedRampPanel } from "../components/inspector/SpeedRampPanel";
import { TimelinePanel } from "../components/timeline/TimelinePanel";
import { ExportSettingsPanel } from "../components/inspector/ExportSettingsPanel";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { stepFrame } from "../lib/editor/timecode";
import { AiAssemblyPanel } from "../components/video/AiAssemblyPanel";
import { RecordingPanel } from "../components/video/RecordingPanel";
import type { AssemblyResult, TransitionsResult } from "../lib/video/aiActions";

async function probeVideoDuration(path: string): Promise<{ durationSec: number; fps: number }> {
	const info = await probeMedia(path);
	return { durationSec: info.duration_ms / 1000, fps: info.fps };
}

export function VideoStudioScreen() {
	const editor = useEditorState();
	const {
		state: {
			mediaItems, tracks, selectedClipId, selectedTrackId,
			clipTransitions, clipDurations, clipFps,
		},
		undo, redo, canUndo, canRedo,
	} = editor;

	// Transient UI state (not undoable, not saved)
	const [selectedTransitionId, setSelectedTransitionId] = useState<string | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const [razorMode, setRazorMode] = useState(false);
	const [showExportSettings, setShowExportSettings] = useState(false);
	const [projectId, setProjectId] = useState<string | null>(null);
	const [projectName, setProjectName] = useState("Untitled");
	const [showLoadDialog, setShowLoadDialog] = useState(false);
	const [projectList, setProjectList] = useState<{ id: string; name: string; clipCount: number; updatedAt: number }[]>([]);
	const [showRecordOverlay, setShowRecordOverlay] = useState(false);

	const { scheduleEncode } = useEncodingPipeline();
	const encodingQueue = useEncodingQueue();
	const { exportState, startExport, checkReadiness, canExport, missingSegments } = useExport();
	const debouncedEncode = useDebouncedEncode(scheduleEncode, encodingQueue);
	const captions = useCaptions();

	const firstVideoTrack = useMemo(
		() => tracks.find(isVideoTrack) ?? null,
		[tracks],
	);

	const allVideoClips = useMemo(() => {
		const clips: (VideoClipInstance & { trackId: string })[] = [];
		for (const track of tracks) {
			if (!isVideoTrack(track)) continue;
			for (const clip of track.clips) {
				clips.push({ ...clip, trackId: track.id });
			}
		}
		return clips;
	}, [tracks]);

	const selectedClip = useMemo(
		() => allVideoClips.find((c) => c.id === selectedClipId) ?? null,
		[allVideoClips, selectedClipId],
	);

	const selectedTrackIdForClip = selectedClip?.trackId ?? selectedTrackId ?? firstVideoTrack?.id ?? null;

	const selectedMediaItem = useMemo(() => {
		if (!selectedClip) return null;
		return mediaItems.find((m) => m.id === selectedClip.mediaItemId) ?? null;
	}, [selectedClip, mediaItems]);

	const timeline: Timeline = useMemo(() => {
		if (!firstVideoTrack) return { clips: [], durationSeconds: 0 };
		const legacyClips = firstVideoTrack.clips.map((c) => ({
			...c,
			effects: { brightness: 1, contrast: 1, saturation: 1, speed: getSpeedFromChain(c.effects) > 0 ? getSpeedFromChain(c.effects) : 1 },
		}));
		return buildVideoTimeline(legacyClips as any, mediaItems, clipDurations);
	}, [firstVideoTrack, mediaItems, clipDurations]);

	const playback = useTimelinePlayback(timeline, mediaItems, clipTransitions, canvasRef);

	useEffect(() => {
		checkReadiness(timeline, mediaItems);
	}, [timeline, mediaItems, checkReadiness]);

	useEffect(() => {
		return encodingQueue.addListener((progress) => {
			if (
				progress.status === "done" ||
				progress.status === "error" ||
				progress.status === "cancelled"
			) {
				void checkReadiness(timeline, mediaItems);
			}
		});
	}, [encodingQueue, checkReadiness, timeline, mediaItems]);

	// ── Handlers with side effects (encoding) ──────────────────

	const handleImport = useCallback(async (newItems: MediaItem[]) => {
		editor.addMediaItems(newItems);

		let trackId = firstVideoTrack?.id;
		if (!trackId) {
			const newTrack = createVideoTrack("Video 1");
			editor.addTrack(newTrack);
			trackId = newTrack.id;
		}

		for (const item of newItems) {
			try {
				if (item.type === "video") {
					const { durationSec, fps } = await probeVideoDuration(item.path);
					editor.setClipDuration(item.id, durationSec);
					editor.setClipFps(item.id, fps);

					const clip = editor.addClipForMedia(trackId, item, durationSec);

					await scheduleEncode({
						mediaItemId: clip.id,
						sourcePath: item.path,
						trim: clip.trim,
						effects: clip.effects,
					});
				} else if (item.type === "image") {
					editor.setClipDuration(item.id, DEFAULT_IMAGE_DURATION);

					const clip = editor.addClipForMedia(trackId, item, DEFAULT_IMAGE_DURATION);

					await scheduleEncode({
						mediaItemId: clip.id,
						sourcePath: item.path,
						trim: clip.trim,
						effects: clip.effects,
					});
				}
			} catch (err) {
				console.error("Failed to schedule encode:", err);
			}
		}
	}, [editor, firstVideoTrack, scheduleEncode]);

	const handleEffectsChange = useCallback((trackId: string, clipId: string, effects: EffectInstance[]) => {
		editor.setEffects(trackId, clipId, effects);
		const clip = allVideoClips.find((c) => c.id === clipId);
		if (!clip) return;
		const item = mediaItems.find((m) => m.id === clip.mediaItemId);
		if (!item) return;
		debouncedEncode({
			mediaItemId: clipId,
			sourcePath: item.path,
			trim: clip.trim,
			effects,
		});
	}, [editor, allVideoClips, mediaItems, debouncedEncode]);

	const handleTrimChange = useCallback((trackId: string, clipId: string, trim: ClipTrim) => {
		editor.setTrim(trackId, clipId, trim);
		const clip = allVideoClips.find((c) => c.id === clipId);
		if (!clip) return;
		const item = mediaItems.find((m) => m.id === clip.mediaItemId);
		if (!item) return;
		debouncedEncode({
			mediaItemId: clipId,
			sourcePath: item.path,
			trim,
			effects: clip.effects,
		});
	}, [editor, allVideoClips, mediaItems, debouncedEncode]);

	const handleImageDurationChange = useCallback((trackId: string, clipId: string, duration: number) => {
		const trim = { inPoint: 0, outPoint: duration };
		editor.setTrim(trackId, clipId, trim);
		const clip = allVideoClips.find((c) => c.id === clipId);
		if (!clip) return;
		const item = mediaItems.find((m) => m.id === clip.mediaItemId);
		if (!item) return;
		debouncedEncode({
			mediaItemId: clipId,
			sourcePath: item.path,
			trim,
			effects: clip.effects,
		});
	}, [editor, allVideoClips, mediaItems, debouncedEncode]);

	const handleAddToTimeline = useCallback((mediaItem: MediaItem) => {
		let trackId = firstVideoTrack?.id;
		if (!trackId) {
			const newTrack = createVideoTrack("Video 1");
			editor.addTrack(newTrack);
			trackId = newTrack.id;
		}
		const durationSec = clipDurations[mediaItem.id]
			?? (mediaItem.type === "image" ? DEFAULT_IMAGE_DURATION : 10);
		const clip = editor.addClipForMedia(trackId, mediaItem, durationSec);
		setSelectedTransitionId(null);

		scheduleEncode({
			mediaItemId: clip.id,
			sourcePath: mediaItem.path,
			trim: clip.trim,
			effects: clip.effects,
		});
	}, [editor, firstVideoTrack, clipDurations, scheduleEncode]);

	// ── Simple handlers (pure state, no side effects) ──────────

	const handleSplitClip = useCallback((clipId: string, splitAtSec: number) => {
		if (!selectedTrackIdForClip) return;
		editor.splitClipAt(selectedTrackIdForClip, clipId, splitAtSec);
		setSelectedTransitionId(null);
	}, [editor, selectedTrackIdForClip]);

	const handleRemoveClip = useCallback((clipId: string) => {
		if (!selectedTrackIdForClip) return;
		editor.removeClip(selectedTrackIdForClip, clipId);
	}, [editor, selectedTrackIdForClip]);

	const handleSeek = useCallback((timeMs: number) => {
		playback.seek(timeMs);
	}, [playback]);

	const handlePlayPause = useCallback(() => {
		playback.togglePlayPause();
	}, [playback]);

	const handleSaveProject = useCallback(async () => {
		const id = projectId ?? nanoid();
		const now = Date.now();
		const project: EditorProjectFile = {
			version: 2,
			id,
			name: projectName,
			createdAt: now,
			updatedAt: now,
			state: editor.state,
		};
		await saveEditorProject(id, JSON.stringify(project));
		setProjectId(id);
	}, [editor.state, projectId, projectName]);

	const handleLoadProject = useCallback(async (id: string) => {
		const raw = await loadEditorProject(id);
		if (!raw) return;
		const project: EditorProjectFile = JSON.parse(raw);
		const loadedState = isLegacyState(project.state)
			? migrateV1toV2(project.state)
			: project.state;
		editor.resetHistory(loadedState);
		setProjectId(project.id);
		setProjectName(project.name);
		setShowLoadDialog(false);
		setSelectedTransitionId(null);
	}, [editor]);

	const handleShowLoadDialog = useCallback(async () => {
		const projects = await getEditorProjects();
		setProjectList(projects);
		setShowLoadDialog(true);
	}, []);

	// ── AI Assembly integration ──────────────────────────────
	const aiClips = useMemo(() => {
		return mediaItems.map((item) => ({
			name: item.name,
			type: item.type,
			durationSec: clipDurations[item.id] ?? (item.type === "image" ? DEFAULT_IMAGE_DURATION : 10),
		}));
	}, [mediaItems, clipDurations]);

	const handleApplyAssembly = useCallback((result: AssemblyResult) => {
		let trackId = firstVideoTrack?.id;
		if (!trackId) {
			const newTrack = createVideoTrack("Video 1");
			editor.addTrack(newTrack);
			trackId = newTrack.id;
		}
		for (const ac of result.clips) {
			const item = mediaItems[ac.clipIndex];
			if (!item) continue;
			const durationSec = clipDurations[item.id] ?? (item.type === "image" ? DEFAULT_IMAGE_DURATION : 10);
			const clip = editor.addClipForMedia(trackId, item, durationSec);
			editor.setTrim(trackId, clip.id, { inPoint: ac.trimStart, outPoint: Math.min(ac.trimEnd, durationSec) });
			if (ac.transitionType && ac.transitionType !== "none") {
				editor.setTransition(clip.id, {
					type: ac.transitionType as import("../lib/encoding/types").TransitionType,
					durationMs: ac.transitionDurationMs,
				});
			}
			scheduleEncode({
				mediaItemId: clip.id,
				sourcePath: item.path,
				trim: { inPoint: ac.trimStart, outPoint: Math.min(ac.trimEnd, durationSec) },
				effects: clip.effects,
			});
		}
	}, [mediaItems, clipDurations, editor, firstVideoTrack, scheduleEncode]);

	const handleApplyTransitions = useCallback((result: TransitionsResult) => {
		if (!firstVideoTrack) return;
		for (const ts of result.transitions) {
			const clip = firstVideoTrack.clips[ts.afterClipIndex + 1];
			if (!clip) continue;
			editor.setTransition(clip.id, {
				type: ts.type as import("../lib/encoding/types").TransitionType,
				durationMs: ts.durationMs,
			});
		}
	}, [firstVideoTrack, editor]);

	useKeyboardShortcuts(useMemo(() => ({
		" ": handlePlayPause,
		"Delete": () => selectedClipId && selectedTrackIdForClip && editor.removeClip(selectedTrackIdForClip, selectedClipId),
		"Backspace": () => selectedClipId && selectedTrackIdForClip && editor.removeClip(selectedTrackIdForClip, selectedClipId),
		"Ctrl+d": () => selectedClipId && selectedTrackIdForClip && editor.duplicateClip(selectedTrackIdForClip, selectedClipId),
		"Ctrl+s": () => { void handleSaveProject(); },
		"Ctrl+z": undo,
		"Ctrl+Shift+Z": redo,
		"Ctrl+y": redo,
		"r": () => setRazorMode((prev) => !prev),
		"Home": () => handleSeek(0),
		"End": () => handleSeek(timeline.durationSeconds * 1000),
		"ArrowLeft": () => {
			const fps = selectedClip ? (clipFps[selectedClip.mediaItemId] ?? 30) : 30;
			handleSeek(stepFrame(playback.currentTimeMs, fps, -1));
		},
		"ArrowRight": () => {
			const fps = selectedClip ? (clipFps[selectedClip.mediaItemId] ?? 30) : 30;
			handleSeek(stepFrame(playback.currentTimeMs, fps, 1));
		},
	}), [
		handlePlayPause, selectedClipId, selectedTrackIdForClip, editor,
		undo, redo, handleSeek, handleSaveProject, timeline.durationSeconds,
		selectedClip, clipFps, playback.currentTimeMs,
	]));

	const handleSelectFromPool = useCallback((item: MediaItem) => {
		const existingClip = allVideoClips.find((c) => c.mediaItemId === item.id);
		if (existingClip) {
			editor.selectClip(existingClip.id);
			setSelectedTransitionId(null);
		}
	}, [editor, allVideoClips]);

	return (
		<div className="h-full flex flex-col">
			{/* Toolbar */}
			<div className="flex flex-col border-b border-border bg-panel-elevated/50">
				<div className="flex items-center justify-between px-6 py-3">
					<div className="flex items-center gap-4">
						<h2 className="text-sm font-bold text-text-primary tracking-wide">VIDEO STUDIO</h2>
						<div className="flex items-center gap-1 flex-wrap">
							<button
								type="button"
								onClick={() => setShowRecordOverlay(true)}
								className="px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-card rounded-md transition-colors"
							>
								Record
							</button>
							{["Import", "Effects", "Captions"].map((action) => (
								<button
									key={action}
									type="button"
									className="px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-card rounded-md transition-colors"
								>
									{action}
								</button>
							))}
							<button
								type="button"
								onClick={undo}
								disabled={!canUndo}
								className="px-2 py-1.5 text-xs rounded-md transition-colors text-text-muted hover:text-text-primary hover:bg-card disabled:opacity-30 disabled:pointer-events-none"
								title="Undo (Ctrl+Z)"
							>
								&#x21B6;
							</button>
							<button
								type="button"
								onClick={redo}
								disabled={!canRedo}
								className="px-2 py-1.5 text-xs rounded-md transition-colors text-text-muted hover:text-text-primary hover:bg-card disabled:opacity-30 disabled:pointer-events-none"
								title="Redo (Ctrl+Y)"
							>
								&#x21B7;
							</button>
							<button
								type="button"
								onClick={() => setShowExportSettings((p) => !p)}
								className={`px-2 py-1.5 text-xs rounded-md transition-colors ${
									showExportSettings
										? "bg-accent/20 text-accent-soft"
										: "text-text-muted hover:text-text-primary hover:bg-card"
								}`}
								title="Export settings"
							>
								&#9881;
							</button>
							<button
								type="button"
								title={
									!canExport && missingSegments.length === 0
										? "Add a video clip, then wait for encoding"
										: !canExport
											? "Clips still encoding"
											: "Export timeline as MP4"
								}
								onClick={() => {
									const clipOrder = timeline.clips.map((clip) => ({
										clipId: clip.mediaItemId,
										offsetMs: clip.startOnTimeline * 1000,
									}));
									const allCaptions = captions.getAllCaptionsForExport(clipOrder);
									void startExport(
										timeline,
										mediaItems,
										allCaptions.length > 0 ? allCaptions : undefined,
										allCaptions.length > 0 ? captions.captionStyle : undefined,
										clipTransitions,
									);
								}}
								disabled={
									exportState?.status === "muxing" ||
									exportState?.status === "preparing"
								}
								className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
									canExport
										? "bg-accent text-white hover:bg-accent/80"
										: "text-text-muted hover:text-text-primary hover:bg-card"
								}`}
							>
								{exportState?.status === "muxing"
									? `${Math.round(exportState.progress * 100)}%`
									: missingSegments.length > 0
										? `Export (${missingSegments.length} encoding...)`
										: "Export"}
							</button>
						</div>
					</div>
					<div className="flex items-center gap-2">
						<input
							type="text"
							value={projectName}
							onChange={(e) => setProjectName(e.target.value)}
							className="w-32 text-xs bg-transparent border border-border/50 rounded px-2 py-1 text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none"
							placeholder="Project name"
						/>
						<button
							type="button"
							onClick={() => { void handleSaveProject(); }}
							className="px-2 py-1 text-[10px] font-medium rounded bg-accent/20 text-accent-soft hover:bg-accent/30 transition-colors"
							title="Save project (Ctrl+S)"
						>
							Save
						</button>
						<button
							type="button"
							onClick={handleShowLoadDialog}
							className="px-2 py-1 text-[10px] font-medium rounded text-text-muted hover:text-text-primary hover:bg-card transition-colors"
							title="Load project"
						>
							Load
						</button>
						<span className="text-xs text-text-muted ml-1">
							{allVideoClips.length > 0
								? `${allVideoClips.length} clip${allVideoClips.length > 1 ? "s" : ""}`
								: ""}
						</span>
					</div>
				</div>
				{exportState?.status === "error" && exportState.errorMessage ? (
					<div className="px-6 pb-3 text-xs text-red-400 border-t border-border/40 bg-red-950/20">
						{exportState.errorMessage}
					</div>
				) : null}
			</div>

			{/* Main editor area */}
			<div className="flex-1 flex min-h-0">
				{/* Media pool */}
				<MediaPool
					items={mediaItems}
					selectedId={selectedMediaItem?.id ?? null}
					onImport={handleImport}
					onSelect={handleSelectFromPool}
					onAddToTimeline={handleAddToTimeline}
					onRemove={editor.removeMedia}
				/>

				{/* Preview / Canvas */}
				<div className="flex-1 flex flex-col items-center justify-center bg-black/20 p-4">
					<TimelinePreview
						canvasRef={canvasRef}
						hasContent={timeline.clips.length > 0}
						activeCaption={
							selectedClip
								? captions.getActiveCaption(selectedClip.mediaItemId, playback.currentTimeMs)
								: null
						}
						captionStyle={captions.captionStyle}
						currentTimeMs={playback.currentTimeMs}
					/>
				</div>

				{/* Inspector */}
				<div className="w-72 border-l border-border p-4 overflow-y-auto">
					<div className="mb-4">
						<AiAssemblyPanel
							clips={aiClips}
							onApplyAssembly={handleApplyAssembly}
							onApplyTransitions={handleApplyTransitions}
						/>
					</div>
					<p className="text-xs uppercase tracking-widest text-slate-hint font-semibold mb-3">Inspector</p>
					{showExportSettings && <ExportSettingsPanel />}
					{selectedTransitionId && !selectedClip ? (() => {
						const idx = allVideoClips.findIndex((c) => c.id === selectedTransitionId);
						const prevClip = idx > 0 ? allVideoClips[idx - 1] : null;
						const nextClip = idx >= 0 ? allVideoClips[idx] : null;
						const prevMedia = prevClip ? mediaItems.find((m) => m.id === prevClip.mediaItemId) : null;
						const nextMedia = nextClip ? mediaItems.find((m) => m.id === nextClip.mediaItemId) : null;
						if (!prevMedia || !nextMedia) return null;
						return (
							<div className="space-y-4">
								<TransitionPanel
									transition={clipTransitions[selectedTransitionId] ?? DEFAULT_TRANSITION}
									onChange={(tr) => editor.setTransition(selectedTransitionId, tr)}
									prevClipName={prevMedia.name}
									nextClipName={nextMedia.name}
									prevSrc={prevMedia.src}
									nextSrc={nextMedia.src}
									prevType={prevMedia.type}
									nextType={nextMedia.type}
									clipId={selectedTransitionId}
									customScene={editor.state.customTransitions?.[selectedTransitionId]}
									onCustomSceneChange={(scene) => editor.setCustomTransition(selectedTransitionId, scene)}
								/>
							</div>
						);
					})() : selectedClip && selectedMediaItem ? (
						<div className="space-y-4">
							<div className="bg-card rounded-lg p-3">
								<p className="text-xs font-semibold text-text-secondary">Clip Info</p>
								<div className="mt-2 space-y-1.5">
									<div className="flex justify-between">
										<span className="text-[11px] text-text-muted">Source</span>
										<span className="text-[11px] text-text-primary truncate ml-2 max-w-[140px]">
											{selectedMediaItem.name}
										</span>
									</div>
									<div className="flex justify-between">
										<span className="text-[11px] text-text-muted">Type</span>
										<span className="text-[11px] text-text-primary capitalize">
											{selectedMediaItem.type}
										</span>
									</div>
									<div className="flex justify-between">
										<span className="text-[11px] text-text-muted">Instance</span>
										<span className="text-[11px] text-text-tertiary font-mono">
											{selectedClip.id.slice(0, 8)}
										</span>
									</div>
								</div>
							</div>
							{selectedMediaItem.type === "video" && (
								<TrimPanel
									trim={selectedClip.trim}
									maxDuration={clipDurations[selectedClip.mediaItemId] ?? 10}
									fps={clipFps[selectedClip.mediaItemId] ?? 30}
									onChange={(trim) => handleTrimChange(selectedTrackIdForClip!, selectedClip.id, trim)}
									onSeek={(timeSec) => handleSeek(timeSec * 1000)}
								/>
							)}
							{selectedMediaItem.type === "image" && (
								<ImageDurationPanel
									duration={selectedClip.trim.outPoint}
									onChange={(d) => handleImageDurationChange(selectedTrackIdForClip!, selectedClip.id, d)}
								/>
							)}
							{(selectedMediaItem.type === "video" || selectedMediaItem.type === "image") && (
								<>
									<EffectChainPanel
										effects={selectedClip.effects}
										onChange={(effects) => handleEffectsChange(selectedTrackIdForClip!, selectedClip.id, effects)}
									/>
									<FilterBrowser
										onApply={(effects) => handleEffectsChange(selectedTrackIdForClip!, selectedClip.id, effects)}
									/>
								</>
							)}
							{(selectedMediaItem.type === "video" || selectedMediaItem.type === "image") && (
								<LoopPanel
									loopCount={selectedClip.loopCount}
									loopRegions={selectedClip.loopRegions ?? []}
									clipDurationSec={selectedClip.trim.outPoint - selectedClip.trim.inPoint}
									onLoopCountChange={(count) => editor.updateClip(selectedTrackIdForClip!, selectedClip.id, { loopCount: count })}
									onLoopRegionsChange={(regions) => editor.updateClip(selectedTrackIdForClip!, selectedClip.id, { loopRegions: regions })}
								/>
							)}
							{selectedMediaItem.type === "video" && (
								<SpeedRampPanel
									speedMap={selectedClip.speedMap ?? []}
									baseSpeed={getSpeedFromChain(selectedClip.effects)}
									clipDurationMs={(selectedClip.trim.outPoint - selectedClip.trim.inPoint) * 1000}
									onChange={(map) => editor.updateClip(selectedTrackIdForClip!, selectedClip.id, { speedMap: map })}
									onBaseSpeedChange={(speed) => {
										const speedEffect = selectedClip.effects.filter(e => e.type !== "speed");
										speedEffect.push({ id: nanoid(8), type: "speed" as const, params: { amount: speed }, enabled: true });
										handleEffectsChange(selectedTrackIdForClip!, selectedClip.id, speedEffect);
									}}
								/>
							)}
							{(selectedMediaItem.type === "video" || selectedMediaItem.type === "image") && (
								<>
									<CaptionStylePanel
										style={captions.captionStyle}
										onStyleChange={captions.setCaptionStyle}
										onApplyPreset={captions.applyPreset}
										onTranscribe={() => captions.transcribe(selectedClip.mediaItemId, selectedMediaItem.path)}
										onImport={() => captions.importSubs(selectedClip.mediaItemId)}
										onExport={() => captions.exportSubs(selectedClip.mediaItemId)}
										onClear={() => captions.clearClipCaptions(selectedClip.mediaItemId)}
										transcriptionStatus={captions.transcriptionStatus}
										transcriptionMessage={captions.transcriptionMessage}
										hasEntries={(captions.clipCaptions.get(selectedClip.mediaItemId)?.entries.length ?? 0) > 0}
									/>
									<CaptionEntryPanel
										captions={captions.clipCaptions.get(selectedClip.mediaItemId) ?? DEFAULT_CLIP_CAPTIONS}
										onAddEntry={(entry) => captions.addEntry(selectedClip.mediaItemId, entry)}
										onUpdateEntry={(entryId, updates) => captions.updateEntry(selectedClip.mediaItemId, entryId, updates)}
										onRemoveEntry={(entryId) => captions.removeEntry(selectedClip.mediaItemId, entryId)}
										onSeek={(timeMs) => handleSeek(timeMs)}
										currentTimeMs={playback.currentTimeMs}
									/>
								</>
							)}
						</div>
					) : (
						<div className="space-y-4">
							{["Transform", "Effects", "Caption Style", "Audio"].map((panel) => (
								<div key={panel} className="bg-card rounded-lg p-3">
									<p className="text-xs font-semibold text-text-secondary">{panel}</p>
									<p className="text-[11px] text-text-muted mt-1">Select a clip to edit</p>
								</div>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Load project dialog */}
			{showLoadDialog && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
					<div className="bg-panel border border-border rounded-xl p-5 w-80 max-h-[60vh] flex flex-col">
						<div className="flex items-center justify-between mb-4">
							<p className="text-sm font-semibold text-text-primary">Load Project</p>
							<button
								onClick={() => setShowLoadDialog(false)}
								className="text-text-muted hover:text-text-primary text-sm"
							>
								&#x2715;
							</button>
						</div>
						<div className="flex-1 overflow-y-auto space-y-1.5">
							{projectList.length === 0 ? (
								<p className="text-xs text-text-muted text-center py-4">No saved projects</p>
							) : (
								projectList.map((p) => (
									<button
										key={p.id}
										onClick={() => { void handleLoadProject(p.id); }}
										className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-card transition-colors"
									>
										<p className="text-xs font-medium text-text-primary">{p.name}</p>
										<p className="text-[10px] text-text-muted mt-0.5">
											{p.clipCount} clip{p.clipCount !== 1 ? "s" : ""} &middot; {new Date(p.updatedAt).toLocaleDateString()}
										</p>
									</button>
								))
							)}
						</div>
					</div>
				</div>
			)}

			{/* Recording overlay */}
			{showRecordOverlay && (
				<div className="fixed inset-0 bg-panel z-50 flex flex-col">
					<div className="flex items-center justify-between px-6 py-3 border-b border-border bg-panel-elevated/50">
						<h2 className="text-sm font-bold text-text-primary tracking-wide">RECORD</h2>
						<button
							onClick={() => setShowRecordOverlay(false)}
							className="px-3 py-1.5 text-xs font-medium rounded-md text-text-muted hover:text-text-primary hover:bg-card transition-colors"
						>
							Back to Editor
						</button>
					</div>
					<div className="flex-1 min-h-0">
						<RecordingPanel />
					</div>
				</div>
			)}

			{/* Timeline */}
			<TimelinePanel
				timelineClips={firstVideoTrack?.clips.map((c) => ({
					...c,
					effects: { brightness: 1, contrast: 1, saturation: 1, speed: getSpeedFromChain(c.effects) > 0 ? getSpeedFromChain(c.effects) : 1 },
				})) as any ?? []}
				timeline={timeline}
				mediaItems={mediaItems}
				clipDurations={clipDurations}
				clipTransitions={clipTransitions}
				selectedClipId={selectedClipId}
				selectedTransitionId={selectedTransitionId}
				onSelectClip={(id) => { editor.selectClip(id); setSelectedTransitionId(null); }}
				onSelectTransition={(id) => { setSelectedTransitionId(id); editor.selectClip(null); }}
				onTrimChange={(clipId, trim) => selectedTrackIdForClip && handleTrimChange(selectedTrackIdForClip, clipId, trim)}
				onSplitClip={(clipId, sec) => selectedTrackIdForClip && editor.splitClipAt(selectedTrackIdForClip, clipId, sec)}
				onDuplicateClip={(clipId) => selectedTrackIdForClip && editor.duplicateClip(selectedTrackIdForClip, clipId)}
				onRemoveClip={(clipId) => selectedTrackIdForClip && editor.removeClip(selectedTrackIdForClip, clipId)}
				onMoveClip={(from, to) => selectedTrackIdForClip && editor.moveClip(selectedTrackIdForClip, from, to)}
				currentTimeMs={playback.currentTimeMs}
				getTimeSec={playback.getTimeSec}
				onSeek={handleSeek}
				isPlaying={playback.isPlaying}
				onPlayPause={handlePlayPause}
				razorMode={razorMode}
				onRazorModeToggle={() => setRazorMode((v) => !v)}
			/>
		</div>
	);
}
