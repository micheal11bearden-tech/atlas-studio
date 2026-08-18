import { useEffect, useCallback, useState, useMemo, useRef } from "react";
import { useBeatLabV2 } from "../hooks/useBeatLabV2";
import { useEffectsChain } from "../hooks/useEffectsChain";
import { useArrangement } from "../hooks/useArrangement";
import { usePeakMeters } from "../hooks/usePeakMeters";
import { DEFAULT_PATCH } from "../lib/audio/synth";
import { StepSequencer } from "../components/beatlab/StepSequencer";
import { TrackStrip } from "../components/beatlab/TrackStrip";
import { SceneBar } from "../components/beatlab/SceneBar";
import { StarterPicker } from "../components/beatlab/StarterPicker";
import { OnboardingTooltip } from "../components/beatlab/OnboardingTooltip";
import { EffectChainPanel } from "../components/beatlab/EffectChainPanel";
import { ResizableSplit } from "../components/beatlab/ResizableSplit";
import { CenterView } from "../components/beatlab/CenterView";
import { BottomDock } from "../components/beatlab/BottomDock";
import { PianoRoll } from "../components/beatlab/PianoRoll";
import { SynthEditor } from "../components/beatlab/SynthEditor";
import { InstrumentPicker } from "../components/beatlab/InstrumentPicker";
import { SampleBrowser } from "../components/beatlab/SampleBrowser";
import { ExportDialog } from "../components/beatlab/ExportDialog";
import { SendPanel } from "../components/beatlab/SendPanel";
import { ArrangementView } from "../components/beatlab/ArrangementView";
import { AutomationLaneEditor } from "../components/beatlab/AutomationLaneEditor";
import { SamplerEditor } from "../components/beatlab/SamplerEditor";
import { MixerStrip } from "../components/beatlab/MixerStrip";
import { ClipLauncher } from "../components/beatlab/ClipLauncher";
import { Knob } from "../components/beatlab/Knob";
import { DEFAULT_SAMPLER_CONFIG } from "../lib/audio/sampler";
import { useMidi } from "../hooks/useMidi";
import { MidiPanel } from "../components/beatlab/MidiPanel";
import { PianoKeyboard } from "../components/beatlab/PianoKeyboard";
import { ProjectMenu } from "../components/beatlab/ProjectMenu";
import { serializeProject, deserializeTracks, deserializeScenes } from "../lib/beatlab/projectSerializer";
import { listProjects, loadProject, saveProject, deleteProject, generateProjectId, type ProjectMeta } from "../lib/beatlab/projectStore";
import { getSequencer } from "../lib/audio/sequencerV2";
import { useMidiRecord } from "../hooks/useMidiRecord";
import type { TrackPatternData } from "../lib/audio/trackConfig";
import { FillContextMenu } from "../components/beatlab/FillContextMenu";
import { FillPanel } from "../components/beatlab/FillPanel";
import { generateFill, humanize, generateVariation, type FillConfig, type HumanizeConfig, type VariationConfig } from "../lib/beatlab/fillGenerator";

export function BeatLabScreen() {
	const lab = useBeatLabV2();
	const fx = useEffectsChain();
	const arr = useArrangement();
	const midi = useMidi();
	const rec = useMidiRecord();
	const meters = usePeakMeters(lab.getAudioEngine, lab.playing);

	const [centerView, setCenterView] = useState<"auto" | "steps" | "pianoroll" | "session">("auto");
	const [showExport, setShowExport] = useState(false);
	const clipboardRef = useRef<TrackPatternData | null>(null);
	const [ctxMenu, setCtxMenu] = useState<{ trackId: string; x: number; y: number } | null>(null);
	const [showFillPanel, setShowFillPanel] = useState(false);

	// ── Project persistence ────────────────────────────────
	const [projectId, setProjectId] = useState(() => generateProjectId());
	const [projectName, setProjectName] = useState("Untitled");
	const [projectList, setProjectList] = useState<ProjectMeta[]>([]);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		listProjects().then(setProjectList).catch(() => {});
	}, []);

	const handleSave = useCallback(async () => {
		setSaving(true);
		try {
			const data = serializeProject(
				projectName,
				lab.tracks,
				lab.scenes,
				lab.activeSceneIndex,
				{ bpm: lab.bpm, swing: lab.swing, masterVolume: lab.masterVolume, autoAdvance: lab.autoAdvance, chainMode: lab.chainMode },
				lab.buses,
				lab.automationLanes,
				arr.blocks,
			);
			await saveProject(projectId, projectName, data);
			setProjectList(await listProjects());
		} finally {
			setSaving(false);
		}
	}, [projectId, projectName, lab, arr.blocks]);

	const handleSaveAs = useCallback(async (name: string) => {
		const newId = generateProjectId();
		setProjectId(newId);
		setProjectName(name);
		setSaving(true);
		try {
			const data = serializeProject(
				name,
				lab.tracks,
				lab.scenes,
				lab.activeSceneIndex,
				{ bpm: lab.bpm, swing: lab.swing, masterVolume: lab.masterVolume, autoAdvance: lab.autoAdvance, chainMode: lab.chainMode },
				lab.buses,
				lab.automationLanes,
				arr.blocks,
			);
			await saveProject(newId, name, data);
			setProjectList(await listProjects());
		} finally {
			setSaving(false);
		}
	}, [lab, arr.blocks]);

	const handleLoad = useCallback(async (id: string) => {
		const stored = await loadProject(id);
		if (!stored) return;
		setProjectId(stored.id);
		setProjectName(stored.name);
		const { data } = stored;
		const tracks = deserializeTracks(data.tracks);
		const scenes = deserializeScenes(data.scenes);
		lab.loadProjectState({
			tracks,
			scenes,
			activeSceneIndex: data.activeSceneIndex,
			bpm: data.transport.bpm,
			swing: data.transport.swing,
			masterVolume: data.transport.masterVolume,
			autoAdvance: data.transport.autoAdvance,
			chainMode: data.transport.chainMode,
			automationLanes: data.automationLanes,
		});
		arr.setBlocks(data.arrangement);
	}, [lab, arr]);

	const handleDeleteProject = useCallback(async (id: string) => {
		await deleteProject(id);
		setProjectList(await listProjects());
	}, []);

	const handleNewProject = useCallback(() => {
		setProjectId(generateProjectId());
		setProjectName("Untitled");
		lab.loadProjectState({
			tracks: [],
			scenes: [{ id: `scn-${Date.now()}-0`, name: "Scene 1", steps: 16, trackData: {}, trackMutes: {}, color: "#3498db" }],
			activeSceneIndex: 0,
			bpm: 128,
			swing: 50,
			masterVolume: 0.8,
			autoAdvance: false,
			chainMode: false,
			automationLanes: [],
		});
		arr.clearArrangement();
	}, [lab, arr]);

	const selectedTrack = useMemo(() =>
		lab.tracks.find(t => t.config.id === lab.selectedTrackId) ?? null,
	[lab.tracks, lab.selectedTrackId]);

	const selectedTrackIndex = useMemo(() =>
		lab.tracks.findIndex(t => t.config.id === lab.selectedTrackId),
	[lab.tracks, lab.selectedTrackId]);

	const activeScene = lab.scenes[lab.activeSceneIndex];
	const stepCount = activeScene?.steps ?? 16;

	// ── MIDI recording callbacks ──────────────────────────
	useEffect(() => {
		rec.setCallbacks({
			getTrackMode: () => {
				const t = lab.tracks.find((t) => t.config.id === lab.selectedTrackId);
				return t?.config.mode ?? "rhythm";
			},
			getCurrentTick: () => lab.getCurrentTick(),
			getCurrentStep: () => lab.currentStep,
			getStepCount: () => activeScene?.steps ?? 16,
			isPlaying: () => lab.playing,
			onStepHit: (step, velocity) => {
				if (!lab.selectedTrackId) return;
				const pattern = lab.getTrackPattern(lab.selectedTrackId);
				if (pattern.grid[step] === 0) {
					lab.setVelocity(lab.selectedTrackId, step, velocity);
				}
			},
			onPianoNotesAdd: (notes) => {
				if (!lab.selectedTrackId) return;
				const pattern = lab.getTrackPattern(lab.selectedTrackId);
				const merged = rec.overdub
					? [...pattern.pianoNotes, ...notes]
					: notes;
				lab.setPianoNotes(lab.selectedTrackId, merged);
			},
		});
	}, [rec, lab, activeScene]);

	// Auto-start/stop recording with transport
	useEffect(() => {
		if (lab.playing && rec.armed && !rec.recording) {
			rec.startRecording();
		}
		if (!lab.playing && rec.recording) {
			rec.stopRecording();
		}
	}, [lab.playing, rec.armed, rec.recording, rec.startRecording, rec.stopRecording]);

	// ── MIDI input → preview + record ─────────────────────
	useEffect(() => {
		midi.setOnNoteOn((note, velocity, _channel) => {
			if (lab.selectedTrackId) {
				lab.previewNote(lab.selectedTrackId, note, velocity / 127, 0.3);
			}
			if (rec.recording) {
				rec.handleNoteOn(note, velocity);
			}
		});
		midi.setOnNoteOff((note, _velocity, _channel) => {
			if (rec.recording) {
				rec.handleNoteOff(note);
			}
		});
		return () => {
			midi.setOnNoteOn(null);
			midi.setOnNoteOff(null);
		};
	}, [midi, lab.selectedTrackId, lab.previewNote, rec]);

	// ── Arrangement playback ──────────────────────────────
	const handlePlayArrangement = useCallback(() => {
		if (lab.playing && arr.isArranging) {
			lab.stop();
			arr.setPlaybackIndex(-1);
			arr.setArranging(false);
		} else {
			const seqBlocks = arr.blocks.map((b) => ({ sceneId: b.patternId, bars: b.bars }));
			lab.playArrangement(seqBlocks);
			arr.setPlaybackIndex(0);
			arr.setArranging(true);
		}
	}, [lab, arr]);

	useEffect(() => {
		const seq = getSequencer();
		if (!seq) return;
		const unsub = seq.onBlockChange((index) => {
			arr.setPlaybackIndex(index);
		});
		return unsub;
	}, [arr.setPlaybackIndex]);

	useEffect(() => {
		if (!lab.playing && arr.isArranging) {
			arr.setPlaybackIndex(-1);
			arr.setArranging(false);
		}
	}, [lab.playing, arr.isArranging, arr.setPlaybackIndex, arr.setArranging]);

	// ── Fill / Humanize / Variation handlers ─────────────

	const handleFill = useCallback((trackId: string, config: FillConfig) => {
		const pattern = lab.getTrackPattern(trackId);
		const result = generateFill(pattern, config, 16);
		lab.setTrackPattern(trackId, result);
	}, [lab]);

	const handleHumanize = useCallback((trackId: string, config: HumanizeConfig) => {
		const track = lab.tracks.find((t) => t.config.id === trackId);
		const mode = track?.config.mode === "melody" ? "melody" : "rhythm";
		const pattern = lab.getTrackPattern(trackId);
		const result = humanize(pattern, config, mode);
		lab.setTrackPattern(trackId, result);
	}, [lab]);

	const handleVariation = useCallback((trackId: string, config: VariationConfig) => {
		const pattern = lab.getTrackPattern(trackId);
		const result = generateVariation(pattern, config, 16);
		lab.setTrackPattern(trackId, result);
	}, [lab]);

	// ── Keyboard shortcuts ─────────────────────────────────

	const handleKeyDown = useCallback((e: KeyboardEvent) => {
		const el = document.activeElement;
		const tag = el?.tagName.toLowerCase();
		if (tag === "input" || tag === "textarea" || tag === "select") return;
		if (el instanceof HTMLElement && el.contentEditable === "true") return;

		const ctrl = e.ctrlKey || e.metaKey;

		// Transport
		if (e.key === " ") {
			e.preventDefault();
			lab.playing ? lab.stop() : lab.play();
			return;
		}

		// Undo / redo
		if (ctrl && e.key === "z" && !e.shiftKey) {
			e.preventDefault();
			lab.undo();
			return;
		}
		if (ctrl && (e.key === "Z" || e.key === "y")) {
			e.preventDefault();
			lab.redo();
			return;
		}

		// Save
		if (ctrl && e.key === "s") {
			e.preventDefault();
			handleSave();
			return;
		}

		// Record arm
		if (e.key === "r" && !ctrl) {
			e.preventDefault();
			rec.toggleArm();
			return;
		}

		// Copy pattern
		if (ctrl && e.key === "c" && lab.selectedTrackId) {
			e.preventDefault();
			const pattern = lab.getTrackPattern(lab.selectedTrackId);
			clipboardRef.current = {
				grid: [...pattern.grid],
				noteGrid: [...pattern.noteGrid],
				pianoNotes: pattern.pianoNotes.map((n) => ({ ...n })),
			};
			return;
		}

		// Paste pattern
		if (ctrl && e.key === "v" && lab.selectedTrackId && clipboardRef.current) {
			e.preventDefault();
			const clip = clipboardRef.current;
			lab.setTrackPattern(lab.selectedTrackId, {
				grid: [...clip.grid],
				noteGrid: [...clip.noteGrid],
				pianoNotes: clip.pianoNotes.map((n) => ({ ...n, id: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` })),
			});
			return;
		}

		// Cut pattern
		if (ctrl && e.key === "x" && lab.selectedTrackId) {
			e.preventDefault();
			const pattern = lab.getTrackPattern(lab.selectedTrackId);
			clipboardRef.current = {
				grid: [...pattern.grid],
				noteGrid: [...pattern.noteGrid],
				pianoNotes: pattern.pianoNotes.map((n) => ({ ...n })),
			};
			lab.clearTrack(lab.selectedTrackId);
			return;
		}

		// Clear selected track
		if (e.key === "Delete" && ctrl && lab.selectedTrackId) {
			e.preventDefault();
			lab.clearTrack(lab.selectedTrackId);
			return;
		}
	}, [lab, handleSave, rec]);

	useEffect(() => {
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [handleKeyDown]);

	return (
		<div className="h-full flex flex-col">
			{/* ── Header / Transport ─────────────────────────── */}
			<div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/30">
				{/* Left: project name */}
				<div className="flex items-center gap-4">
					<div>
						<p className="text-[10px] uppercase tracking-widest text-brand font-semibold">
							Beat Lab
						</p>
						<ProjectMenu
							currentProjectName={projectName}
							projects={projectList}
							saving={saving}
							onNew={handleNewProject}
							onSave={handleSave}
							onSaveAs={handleSaveAs}
							onLoad={handleLoad}
							onDelete={handleDeleteProject}
							onRename={setProjectName}
						/>
					</div>
				</div>

				{/* Center: transport controls */}
				<div className="flex items-center gap-3">
					{/* BPM knob */}
					<Knob
						value={lab.bpm}
						min={40}
						max={300}
						label="BPM"
						onChange={lab.setBpm}
						size={32}
						color="var(--color-brand)"
					/>

					{/* Play / Stop / Record */}
					<div className="flex items-center gap-1">
						<button
							onClick={rec.toggleArm}
							className={`w-8 h-8 rounded-full text-xs font-bold transition-all flex items-center justify-center ${
								rec.armed
									? rec.recording
										? "bg-red-500 text-white animate-pulse"
										: "bg-red-500/60 text-white"
									: "bg-card text-text-muted hover:bg-card/80"
							}`}
							title={rec.armed ? (rec.recording ? "Recording..." : "Record armed — press Play") : "Arm record"}
						>
							●
						</button>
						<button
							onClick={lab.playing ? lab.stop : lab.play}
							className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
								lab.playing
									? "bg-red-500/80 hover:bg-red-500 text-white"
									: "bg-accent hover:bg-accent-soft text-white"
							}`}
						>
							{lab.playing ? "■ Stop" : "▶ Play"}
						</button>
					</div>

					{/* Swing knob */}
					<Knob
						value={lab.swing}
						min={0}
						max={100}
						label="Swing"
						onChange={lab.setSwing}
						size={32}
						color="var(--color-accent)"
					/>

					{/* Master volume knob */}
					<Knob
						value={lab.masterVolume}
						min={0}
						max={1}
						label="Master"
						onChange={lab.setMasterVolume}
						size={32}
						color="#2ecc71"
					/>
				</div>

				{/* Right: actions */}
				<div className="flex items-center gap-2">
					<div className="w-px h-5 bg-border" />

					<button
						onClick={lab.undo}
						disabled={!lab.canUndo}
						className="px-2 py-1 text-[10px] font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded border border-border transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
						title={lab.undoLabel ? `Undo: ${lab.undoLabel} (Ctrl+Z)` : "Undo (Ctrl+Z)"}
					>
						Undo
					</button>
					<button
						onClick={lab.redo}
						disabled={!lab.canRedo}
						className="px-2 py-1 text-[10px] font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded border border-border transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
						title={lab.redoLabel ? `Redo: ${lab.redoLabel} (Ctrl+Y)` : "Redo (Ctrl+Y)"}
					>
						Redo
					</button>

					<button
						onClick={() => setShowFillPanel((v) => !v)}
						className={`px-2 py-1 text-[10px] font-medium ${showFillPanel ? "text-accent bg-accent/10" : "text-text-muted"} hover:text-text-primary bg-card hover:bg-border rounded border border-border transition-colors`}
						title="Fill Tools"
					>
						Fill Tools
					</button>

					<div className="w-px h-5 bg-border" />

					<button
						onClick={() => setShowExport(true)}
						className="px-2 py-1 text-[10px] font-medium text-text-muted hover:text-accent bg-card hover:bg-border rounded border border-border transition-colors"
						title="Export WAV / MIDI"
					>
						Export
					</button>
				</div>
			</div>

			{/* ── Scene Bar ────────────────────────────────── */}
			<SceneBar
				scenes={lab.scenes}
				activeIndex={lab.activeSceneIndex}
				onSelect={lab.selectScene}
				onAdd={lab.addScene}
				onDuplicate={lab.duplicateScene}
				onDelete={lab.deleteScene}
				onRename={lab.renameScene}
				autoAdvance={lab.autoAdvance}
				onToggleAutoAdvance={lab.toggleAutoAdvance}
				chainMode={lab.chainMode}
				onToggleChainMode={lab.toggleChainMode}
			/>

			{/* ── Zone layout ───────────────────────────────── */}
			<ResizableSplit
				direction="vertical"
				initialSize={200}
				minSize={32}
				maxSize={400}
				side="second"
				storageKey="bottom-dock"
				first={
					<ResizableSplit
						direction="horizontal"
						initialSize={180}
						minSize={120}
						maxSize={300}
						side="first"
						storageKey="track-list"
						first={
							<div className="flex flex-col h-full">
								<TrackStrip
									tracks={lab.tracks}
									selectedTrackId={lab.selectedTrackId}
									getTrackPattern={lab.getTrackPattern}
									meterLevels={meters.tracks}
									onSetVolume={lab.setTrackVolume}
									onSetPan={lab.setTrackPan}
									onToggleMute={lab.toggleTrackMute}
									onToggleSolo={lab.toggleTrackSolo}
									onSelectTrack={lab.selectTrack}
									onSetSource={lab.setTrackSource}
									onSetMode={lab.setTrackMode}
									onRename={lab.setTrackName}
									onReorder={lab.reorderTracks}
									onContextMenu={(trackId, x, y) => setCtxMenu({ trackId, x, y })}
								/>
								<button
									onClick={() => lab.addTrack({ name: "New Track" })}
									className="mx-2 my-1 px-2 py-1 text-[10px] font-medium text-text-muted hover:text-accent bg-panel hover:bg-panel-hover rounded border border-border/50 transition-colors"
									data-tooltip-target="add-track"
								>
									+ Add Track
								</button>
							</div>
						}
						second={
							<CenterView
								selectedTrackMode={selectedTrack?.config.mode ?? null}
								centerView={centerView}
								onSetCenterView={setCenterView}
								stepSequencer={
									<StepSequencer
										tracks={lab.tracks}
										stepCount={stepCount}
										currentStep={lab.currentStep}
										getTrackPattern={lab.getTrackPattern}
										onToggleStep={lab.toggleStep}
										onSetVelocity={lab.setVelocity}
										onClearTrack={lab.clearTrack}
										onSetNote={lab.setNote}
										selectedTrackId={lab.selectedTrackId}
										onSelectTrack={lab.selectTrack}
									/>
								}
								pianoRoll={
									<PianoRoll
										trackId={lab.selectedTrackId ?? ""}
										trackIndex={selectedTrackIndex}
										trackName={selectedTrack?.config.name}
										notes={selectedTrack ? lab.getTrackPattern(selectedTrack.config.id).pianoNotes : []}
										onNotesChange={(notes) => lab.selectedTrackId && lab.setPianoNotes(lab.selectedTrackId, notes)}
										onNotesChangeSilent={(notes) => lab.selectedTrackId && lab.setPianoNotesSilent(lab.selectedTrackId, notes)}
										onPushSnapshot={lab.pushSnapshot}
										onUndo={lab.undo}
										onRedo={lab.redo}
										onPreviewNote={(note, velocity, duration) =>
											lab.selectedTrackId && lab.previewNote(lab.selectedTrackId, note, velocity, duration)
										}
										stepCount={stepCount}
										currentStep={lab.currentStep}
										playing={lab.playing}
									/>
								}
								clipLauncher={
									<ClipLauncher
										scenes={lab.scenes}
										tracks={lab.tracks}
										activeSceneIndex={lab.activeSceneIndex}
										clipStates={lab.clipStates}
										currentStep={lab.currentStep}
										playing={lab.playing}
										onLaunchClip={lab.launchClip}
										onLaunchScene={lab.launchSceneClips}
										onStopClip={lab.stopClip}
										onStopAll={lab.stopAllClips}
										onSelectScene={lab.selectScene}
									/>
								}
							/>
						}
					/>
				}
				second={
					<BottomDock
						tabs={[
							{
								id: "fx",
								label: "FX Chain",
								content: (
									<EffectChainPanel
										track={selectedTrackIndex}
										chain={fx.chains[selectedTrackIndex] ?? []}
										onAddEffect={(type) => fx.addEffect(selectedTrackIndex, type)}
										onRemoveEffect={(index) => fx.removeEffect(selectedTrackIndex, index)}
										onToggleEffect={(index) => fx.toggleEffect(selectedTrackIndex, index)}
										onSetParam={(index, param, val) => fx.setParam(selectedTrackIndex, index, param, val)}
										onClose={() => {}}
									/>
								),
							},
							{
								id: "mixer",
								label: "Mixer",
								content: (
									<MixerStrip
										tracks={lab.tracks}
										selectedTrackId={lab.selectedTrackId}
										meterLevels={meters.tracks}
										masterMeter={meters.master}
										onSetVolume={lab.setTrackVolume}
										onSetPan={lab.setTrackPan}
										onToggleMute={lab.toggleTrackMute}
										onToggleSolo={lab.toggleTrackSolo}
										onSelectTrack={lab.selectTrack}
										onRename={lab.setTrackName}
									/>
								),
							},
							{
								id: "synth",
								label: "Synth",
								content: selectedTrack?.config.mode === "melody" ? (
									<SynthEditor
										patch={selectedTrack.config.synthPatch ?? DEFAULT_PATCH}
										onChange={(patch) => {
											if (lab.selectedTrackId) lab.updateTrackSynthPatch(lab.selectedTrackId, patch);
										}}
									/>
								) : (
									<div className="flex items-center justify-center h-full text-text-muted text-[11px] py-4">
										Select a melodic track to edit its synth patch
									</div>
								),
							},
							{
								id: "instrument",
								label: "Instrument",
								content: (
									<InstrumentPicker
										trackId={lab.selectedTrackId}
										currentPatchName={selectedTrack?.config.synthPatch?.name}
										onSelectPatch={(patch) => {
											if (lab.selectedTrackId) lab.setTrackSynthPatch(lab.selectedTrackId, patch);
										}}
										onPreviewNote={(note, vel, dur) => {
											if (lab.selectedTrackId) lab.previewNote(lab.selectedTrackId, note, vel, dur);
										}}
									/>
								),
							},
							{
								id: "samples",
								label: "Samples",
								content: (
									<SampleBrowser
										onAssignSample={(sample) => {
											if (!lab.selectedTrackId) return;
											lab.loadSampleForTrack(
												lab.selectedTrackId,
												sample.filePath,
												sample.name,
												sample.category,
											);
										}}
									/>
								),
							},
							{
								id: "sampler",
								label: "Sampler",
								content: (
									<SamplerEditor
										config={selectedTrack?.config.samplerConfig ?? DEFAULT_SAMPLER_CONFIG}
										sampleDuration={selectedTrack?.config.sampleRef?.buffer?.duration ?? 0}
										sampleName={selectedTrack?.config.sampleRef?.name}
										sampleBuffer={selectedTrack?.config.sampleRef?.buffer}
										trackColor={selectedTrack?.config.color}
										onConfigChange={(cfg) => {
											if (lab.selectedTrackId) lab.setSamplerConfig(lab.selectedTrackId, cfg);
										}}
										onAutoSlice={(count) => {
											if (lab.selectedTrackId) lab.autoSliceSampler(lab.selectedTrackId, count);
										}}
										onTransientSlice={() => {
											if (lab.selectedTrackId) lab.transientSliceSampler(lab.selectedTrackId);
										}}
									/>
								),
							},
							{
								id: "automation",
								label: "Automation",
								content: (
									<AutomationLaneEditor
										lanes={lab.automationLanes}
										tracks={lab.tracks}
										selectedTrackId={lab.selectedTrackId}
										stepCount={stepCount}
										currentStep={lab.currentStep}
										playing={lab.playing}
										onAddLane={lab.addAutomationLane}
										onRemoveLane={lab.removeAutomationLane}
										onToggleLane={lab.toggleAutomationLane}
										onAddBreakpoint={lab.addAutomationBreakpoint}
										onRemoveBreakpoint={lab.removeAutomationBreakpoint}
										onMoveBreakpoint={lab.moveAutomationBreakpoint}
									/>
								),
							},
							{
								id: "sends",
								label: "Sends",
								content: (
									<SendPanel
										buses={lab.buses}
										tracks={lab.tracks}
										selectedTrackId={lab.selectedTrackId}
										onAddBus={lab.addBus}
										onRemoveBus={lab.removeBus}
										onRenameBus={lab.renameBus}
										onSetReturnLevel={lab.setBusReturnLevel}
										onAddBusEffect={lab.addBusEffect}
										onRemoveBusEffect={lab.removeBusEffect}
										onToggleBusEffect={lab.toggleBusEffect}
										onSetBusEffectParam={lab.setBusEffectParam}
										onSetSendLevel={lab.setSendLevel}
										onGetSendLevel={lab.getSendLevel}
									/>
								),
							},
							{
								id: "arrange",
								label: "Arrange",
								content: (
									<ArrangementView
										blocks={arr.blocks}
										scenes={lab.scenes}
										playbackIndex={arr.playbackIndex}
										totalBars={arr.totalBars}
										onAddBlock={arr.addBlock}
										onRemoveBlock={arr.removeBlock}
										onDuplicateBlock={arr.duplicateBlock}
										onSetBlockBars={arr.setBlockBars}
										onSetBlockSection={arr.setBlockSection}
										onMoveBlock={arr.moveBlock}
										onClearArrangement={arr.clearArrangement}
										onPlayArrangement={handlePlayArrangement}
										playing={lab.playing && arr.isArranging}
									/>
								),
							},
							{
								id: "keyboard",
								label: "Keyboard",
								content: (
									<PianoKeyboard
										trackName={selectedTrack?.config.name}
										trackMode={selectedTrack?.config.mode}
										trackColor={selectedTrack?.config.color}
										onNoteOn={(note, velocity) => {
											if (lab.selectedTrackId) {
												lab.previewNote(lab.selectedTrackId, note, velocity / 127, 0.3);
											}
											if (rec.recording) {
												rec.handleNoteOn(note, velocity);
											}
										}}
										onNoteOff={(note) => {
											if (rec.recording) {
												rec.handleNoteOff(note);
											}
										}}
									/>
								),
							},
							{
								id: "midi",
								label: "MIDI",
								content: (
									<MidiPanel
										supported={midi.supported}
										inputs={midi.inputs}
										outputs={midi.outputs}
										activeInputId={midi.activeInputId}
										activeOutputId={midi.activeOutputId}
										listening={midi.listening}
										lastEvent={midi.lastEvent}
										onSelectInput={midi.selectInput}
										onSelectOutput={midi.selectOutput}
										onPanic={midi.panic}
									/>
								),
							},
						]}
						defaultTab="fx"
					/>
				}
			/>

			{showFillPanel && (
				<FillPanel
					trackId={lab.selectedTrackId}
					trackName={lab.tracks.find((t) => t.config.id === lab.selectedTrackId)?.config.name ?? ""}
					trackMode={lab.tracks.find((t) => t.config.id === lab.selectedTrackId)?.config.mode ?? "rhythm"}
					trackNames={lab.tracks.map((t) => t.config.name)}
					getPattern={lab.getTrackPattern}
					onApply={(trackId, pattern) => lab.setTrackPattern(trackId, pattern)}
					onApplySilent={(trackId, pattern) => lab.setTrackPatternSilent(trackId, pattern)}
					onApplyToNewScene={(trackId, pattern) => {
						lab.duplicateScene(lab.activeSceneIndex);
						lab.setTrackPattern(trackId, pattern);
					}}
				/>
			)}

			{showExport && (
				<ExportDialog
					bpm={lab.bpm}
					swing={lab.swing}
					tracks={lab.tracks}
					getTrackPattern={lab.getTrackPattern}
					stepCount={stepCount}
					masterVolume={lab.masterVolume}
					onClose={() => setShowExport(false)}
				/>
			)}

			{/* ── StarterPicker modal ───────────────────────── */}
			<StarterPicker
				open={lab.showStarterPicker}
				onSelect={(starter) => lab.loadStarter(starter)}
				onStartBlank={() => lab.dismissStarterPicker()}
			/>

			{/* ── Onboarding tooltip ────────────────────────── */}
			<OnboardingTooltip />

			{/* ── Fill / Humanize / Variation context menu ─── */}
			{ctxMenu && (
				<FillContextMenu
					x={ctxMenu.x}
					y={ctxMenu.y}
					trackId={ctxMenu.trackId}
					trackName={lab.tracks.find((t) => t.config.id === ctxMenu.trackId)?.config.name ?? ""}
					onClose={() => setCtxMenu(null)}
					onGenerateFill={handleFill}
					onHumanize={handleHumanize}
					onVariation={handleVariation}
				/>
			)}
		</div>
	);
}
