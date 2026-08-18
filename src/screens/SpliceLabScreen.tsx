import { useEffect, useState } from "react";
import { useSpliceLab } from "../hooks/useSpliceLab";
import { TransportBar } from "../components/splice/TransportBar";
import { TrackHeader } from "../components/splice/TrackHeader";
import { Timeline } from "../components/splice/Timeline";
import { Toolbar } from "../components/splice/Toolbar";
import { TrackEffectsPanel } from "../components/splice/TrackEffectsPanel";
import { ProjectPicker } from "../components/splice/ProjectPicker";

export function SpliceLabScreen({ embedded }: { embedded?: boolean } = {}) {
	const {
		project, selectedClipId, setSelectedClipId,
		playing, currentPosition, zoom, setZoom,
		scrollOffset, setScrollOffset,
		effectsPanelTrackId, setEffectsPanelTrackId,

		play, pause, stop, seekTo,

		addTrack, removeTrack, renameTrack,
		setTrackVolume, setTrackPan, setTrackMute, setTrackSolo,
		updateTrackEffects,

		importFiles, importFromSonicLab, importFromBeatLab,

		splitAtPlayhead, applyFadeIn, applyFadeOut,
		reverseSelection, applyTimeStretch, applyPitchShift,
		deleteSelected, cutSelected, copySelected, pasteAtPlayhead,

		moveClip, setSelection,
		getPeaks, exportMixdown, fetchSonicLibrary,

		undo, redo, canUndo, canRedo,
		saveProject, loadProject, listProjects, renameProject,
	} = useSpliceLab();

	const [editingName, setEditingName] = useState(false);
	const [nameInput, setNameInput] = useState(project.name);
	const [showProjectPicker, setShowProjectPicker] = useState(false);

	const pixelsPerSecond = zoom;
	const effectsTrack = effectsPanelTrackId
		? project.tracks.find((t) => t.id === effectsPanelTrackId)
		: null;

	// ── Keyboard Shortcuts ─────────────────────────────────────

	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			const el = document.activeElement;
			const tag = el?.tagName.toLowerCase();
			if (tag === "input" || tag === "textarea" || tag === "select") return;
			if (el instanceof HTMLElement && el.contentEditable === "true") return;

			const ctrl = e.ctrlKey || e.metaKey;

			if (e.key === " ") {
				e.preventDefault();
				playing ? pause() : play();
			} else if (e.key === "Escape") {
				stop();
			} else if (e.key === "Delete" || e.key === "Backspace") {
				e.preventDefault();
				deleteSelected();
			} else if (ctrl && e.key === "z" && !e.shiftKey) {
				e.preventDefault();
				undo();
			} else if (ctrl && (e.key === "Z" || e.key === "y")) {
				e.preventDefault();
				redo();
			} else if (ctrl && e.key === "x") {
				e.preventDefault();
				cutSelected();
			} else if (ctrl && e.key === "c") {
				e.preventDefault();
				copySelected();
			} else if (ctrl && e.key === "v") {
				e.preventDefault();
				pasteAtPlayhead();
			} else if (ctrl && e.key === "s") {
				e.preventDefault();
				void saveProject();
			} else if (e.key === "s" && !ctrl) {
				splitAtPlayhead();
			} else if (e.key === "=" || e.key === "+") {
				setZoom(Math.min(500, zoom + 20));
			} else if (e.key === "-") {
				setZoom(Math.max(20, zoom - 20));
			}
		}

		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [
		playing, zoom, play, pause, stop, deleteSelected,
		undo, redo, cutSelected, copySelected, pasteAtPlayhead,
		saveProject, splitAtPlayhead, setZoom,
	]);

	return (
		<div className="h-full flex flex-col">
			{/* Header */}
			<div className="flex items-center justify-between px-6 py-4 border-b border-border">
				<div>
					{!embedded && (
						<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">
							Splice Lab
						</p>
					)}
					{editingName ? (
						<input
							autoFocus
							value={nameInput}
							onChange={(e) => setNameInput(e.target.value)}
							onBlur={() => { renameProject(nameInput); setEditingName(false); }}
							onKeyDown={(e) => {
								if (e.key === "Enter") { renameProject(nameInput); setEditingName(false); }
								if (e.key === "Escape") setEditingName(false);
							}}
							className="text-2xl font-bold text-text-primary bg-panel border border-border rounded px-2 outline-none w-64"
						/>
					) : (
						<h1
							className="text-2xl font-bold text-text-primary cursor-text"
							onDoubleClick={() => { setEditingName(true); setNameInput(project.name); }}
						>
							{project.name}
						</h1>
					)}
				</div>
				<div className="flex items-center gap-2">
					<button
						onClick={undo}
						disabled={!canUndo}
						className="px-2 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
						title="Undo (Ctrl+Z)"
					>
						Undo
					</button>
					<button
						onClick={redo}
						disabled={!canRedo}
						className="px-2 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
						title="Redo (Ctrl+Shift+Z)"
					>
						Redo
					</button>
					<div className="w-px h-5 bg-border mx-1" />
					<button
						onClick={() => void saveProject()}
						className="px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors"
						title="Save (Ctrl+S)"
					>
						Save
					</button>
					<div className="relative">
						<button
							onClick={() => setShowProjectPicker(!showProjectPicker)}
							className="px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors"
						>
							Load
						</button>
						{showProjectPicker && (
							<ProjectPicker
								listProjects={listProjects}
								onLoad={(id) => { void loadProject(id); setShowProjectPicker(false); }}
								onClose={() => setShowProjectPicker(false)}
							/>
						)}
					</div>
					<div className="w-px h-5 bg-border mx-1" />
					<button
						onClick={() => addTrack()}
						className="px-3 py-2 text-sm font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors"
					>
						+ Add Track
					</button>
				</div>
			</div>

			{/* Toolbar */}
			<Toolbar
				hasSelection={project.selection != null}
				hasClipSelected={selectedClipId != null}
				onSplit={splitAtPlayhead}
				onFadeIn={applyFadeIn}
				onFadeOut={applyFadeOut}
				onDelete={deleteSelected}
				onReverse={reverseSelection}
				onCut={cutSelected}
				onCopy={copySelected}
				onPaste={pasteAtPlayhead}
				onTimeStretch={applyTimeStretch}
				onPitchShift={applyPitchShift}
				onImportFiles={importFiles}
				onImportSonicLab={importFromSonicLab}
				onImportBeatLab={importFromBeatLab}
				onExport={exportMixdown}
				fetchSonicLibrary={fetchSonicLibrary}
			/>

			{/* Main area */}
			<div className="flex-1 flex min-h-0">
				{/* Track headers */}
				<div className="w-48 shrink-0 border-r border-border overflow-y-auto bg-card/50">
					<div className="h-8 border-b border-border" />
					{project.tracks.map((track) => (
						<TrackHeader
							key={track.id}
							name={track.name}
							color={track.color}
							volume={track.volume}
							pan={track.pan}
							muted={track.muted}
							solo={track.solo}
							selected={effectsPanelTrackId === track.id}
							onVolumeChange={(v) => setTrackVolume(track.id, v)}
							onPanChange={(v) => setTrackPan(track.id, v)}
							onMuteToggle={() => setTrackMute(track.id, !track.muted)}
							onSoloToggle={() => setTrackSolo(track.id, !track.solo)}
							onRename={(name) => renameTrack(track.id, name)}
							onRemove={() => removeTrack(track.id)}
							onSelect={() => setEffectsPanelTrackId(
								effectsPanelTrackId === track.id ? null : track.id,
							)}
						/>
					))}
				</div>

				{/* Timeline */}
				<Timeline
					tracks={project.tracks}
					sampleRate={project.sampleRate}
					pixelsPerSecond={pixelsPerSecond}
					scrollOffset={scrollOffset}
					currentPosition={currentPosition}
					selection={project.selection}
					selectedClipId={selectedClipId}
					getPeaks={getPeaks}
					onClipSelect={setSelectedClipId}
					onClipMove={moveClip}
					onSetSelection={setSelection}
					onSeek={seekTo}
					onScroll={setScrollOffset}
					onZoom={setZoom}
					zoom={zoom}
				/>

				{/* Effects panel */}
				{effectsTrack && (
					<TrackEffectsPanel
						trackName={effectsTrack.name}
						effects={effectsTrack.effects}
						onEffectsChange={(effects) => updateTrackEffects(effectsTrack.id, effects)}
						onClose={() => setEffectsPanelTrackId(null)}
					/>
				)}
			</div>

			{/* Transport */}
			<TransportBar
				playing={playing}
				currentPosition={currentPosition}
				zoom={zoom}
				loopEnabled={project.transport.loopEnabled}
				onPlay={play}
				onPause={pause}
				onStop={stop}
				onZoomChange={setZoom}
			/>
		</div>
	);
}
