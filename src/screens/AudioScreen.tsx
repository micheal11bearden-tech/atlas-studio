import { useState, useCallback } from "react";
import { useSonicLab } from "../hooks/useSonicLab";
import { isElectron } from "../lib/encoding/rustBridge";

const MOODS = [
	"Energetic", "Chill", "Cinematic", "Dark Trap",
	"Romantic", "Inspirational", "Sad", "Epic",
];

const DURATIONS = [
	{ value: 10, label: "10s" },
	{ value: 15, label: "15s" },
	{ value: 22, label: "22s" },
	{ value: 30, label: "30s" },
];

function formatDate(ts: number): string {
	const d = new Date(ts);
	return d.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AudioScreen({ embedded }: { embedded?: boolean } = {}) {
	const {
		tracks, status, error, playingId,
		generate, remove, play,
		importFiles, importFolder,
	} = useSonicLab();
	const [importCount, setImportCount] = useState<number | null>(null);

	const [prompt, setPrompt] = useState("");
	const [mood, setMood] = useState<string | null>(null);
	const [duration, setDuration] = useState(22);
	const [bpm, setBpm] = useState(128);

	const handleGenerate = useCallback(() => {
		if (!prompt.trim() || status === "generating") return;
		generate(prompt.trim(), mood ?? "", duration, bpm);
	}, [prompt, mood, duration, bpm, status, generate]);

	const handleImportFiles = useCallback(async () => {
		if (!isElectron() || status === "generating") return;
		const filePaths = await window.atlas.invoke("show_open_dialog", {
			filters: [{ name: "Audio Files", extensions: ["mp3", "wav", "ogg", "flac", "m4a", "aac"] }],
			properties: ["openFile", "multiSelections"],
		}) as string[] | null;
		if (!filePaths || filePaths.length === 0) return;
		const count = await importFiles(filePaths);
		setImportCount(count);
		setTimeout(() => setImportCount(null), 3000);
	}, [importFiles, status]);

	const handleImportFolder = useCallback(async () => {
		if (!isElectron() || status === "generating") return;
		const paths = await window.atlas.invoke("show_open_dialog", {
			properties: ["openDirectory"],
		}) as string[] | null;
		if (!paths || paths.length === 0) return;
		const count = await importFolder(paths[0]);
		setImportCount(count);
		setTimeout(() => setImportCount(null), 3000);
	}, [importFolder, status]);

	const generating = status === "generating";

	return (
		<div className="h-full flex flex-col">
			{!embedded && (
				<div className="px-6 py-4 border-b border-border">
					<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">
						Sonic Lab
					</p>
					<h1 className="text-2xl font-bold text-text-primary">AI Music Studio</h1>
					<p className="text-sm text-text-muted mt-0.5">
						Generate, edit, and mix audio tracks
					</p>
				</div>
			)}

			<div className="flex-1 flex min-h-0">
				{/* Generator panel */}
				<div className="flex-1 p-6 overflow-y-auto">
					<div className="max-w-2xl">
						<h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wide mb-4">
							Generate Track
						</h2>

						{/* Prompt input */}
						<div className="bg-card rounded-xl p-4 border border-border mb-6">
							<label className="text-xs text-text-muted block mb-2">Describe your track</label>
							<textarea
								value={prompt}
								onChange={(e) => setPrompt(e.target.value)}
								placeholder="e.g., Upbeat lo-fi hip hop with jazzy piano and vinyl crackle..."
								className="w-full h-24 bg-panel rounded-lg px-4 py-3 text-sm text-text-primary placeholder:text-text-muted/50 border border-border focus:border-accent focus:outline-none resize-none"
							/>
						</div>

						{/* Mood selector */}
						<div className="mb-6">
							<p className="text-xs text-text-muted mb-2">Mood</p>
							<div className="flex flex-wrap gap-2">
								{MOODS.map((m) => (
									<button
										key={m}
										onClick={() => setMood(mood === m ? null : m)}
										className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
											mood === m
												? "border-accent bg-accent/20 text-accent-soft"
												: "border-border text-text-secondary hover:border-accent/50 hover:text-accent-soft"
										}`}
									>
										{m}
									</button>
								))}
							</div>
						</div>

						{/* Duration / BPM */}
						<div className="grid grid-cols-2 gap-4 mb-6">
							<div className="bg-card rounded-lg p-3 border border-border">
								<label className="text-[11px] text-text-muted block mb-2">Duration</label>
								<div className="flex gap-1.5">
									{DURATIONS.map((d) => (
										<button
											key={d.value}
											onClick={() => setDuration(d.value)}
											className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
												duration === d.value
													? "bg-accent text-white"
													: "bg-panel text-text-muted hover:text-text-primary"
											}`}
										>
											{d.label}
										</button>
									))}
								</div>
							</div>
							<div className="bg-card rounded-lg p-3 border border-border">
								<label className="text-[11px] text-text-muted block mb-2">Target BPM</label>
								<div className="flex items-center gap-2">
									<input
										type="range"
										min={60}
										max={200}
										value={bpm}
										onChange={(e) => setBpm(Number(e.target.value))}
										className="flex-1"
									/>
									<span className="text-sm font-bold text-text-primary w-8 text-right">{bpm}</span>
								</div>
							</div>
						</div>

						{/* Error message */}
						{error && (
							<div className="mb-4 p-3 rounded-lg bg-red-950/30 border border-red-500/30 text-xs text-red-400">
								{error}
							</div>
						)}

						{/* Generate button */}
						<button
							onClick={handleGenerate}
							disabled={!prompt.trim() || generating}
							className={`w-full py-3 font-semibold rounded-xl transition-colors text-sm ${
								generating
									? "bg-accent/50 text-white/70 cursor-wait"
									: !prompt.trim()
										? "bg-card text-text-muted cursor-not-allowed border border-border"
										: "bg-accent hover:bg-accent-soft text-white cursor-pointer"
							}`}
						>
							{generating ? "Generating..." : "Generate Track"}
						</button>
					</div>
				</div>

				{/* Library panel */}
				<div className="w-80 border-l border-border flex flex-col">
					<div className="px-4 pt-4 pb-2">
						<div className="flex items-center justify-between mb-1">
							<p className="text-xs uppercase tracking-widest text-slate-hint font-semibold">
								Music Library
							</p>
							<div className="flex gap-1">
								<button
									onClick={handleImportFiles}
									disabled={generating}
									className="px-2 py-0.5 text-[10px] font-medium text-text-secondary hover:text-accent-soft border border-border hover:border-accent/50 rounded transition-colors disabled:opacity-40"
									title="Import audio files"
								>
									+ Files
								</button>
								<button
									onClick={handleImportFolder}
									disabled={generating}
									className="px-2 py-0.5 text-[10px] font-medium text-text-secondary hover:text-accent-soft border border-border hover:border-accent/50 rounded transition-colors disabled:opacity-40"
									title="Import all audio from a folder"
								>
									+ Folder
								</button>
							</div>
						</div>
						<p className="text-[10px] text-text-muted">
							{tracks.length} track{tracks.length !== 1 ? "s" : ""}
						</p>
						{importCount !== null && (
							<p className="text-[10px] text-green-400 mt-1">
								Imported {importCount} track{importCount !== 1 ? "s" : ""}
							</p>
						)}
					</div>

					<div className="flex-1 overflow-y-auto px-4 pb-4">
						{tracks.length === 0 ? (
							<div className="border border-dashed border-border rounded-xl p-8 flex flex-col items-center mt-2">
								<span className="text-2xl mb-2">🎵</span>
								<p className="text-xs text-text-muted text-center">
									Generated tracks appear here
								</p>
							</div>
						) : (
							<div className="space-y-2 mt-2">
								{tracks.map((track) => (
									<div
										key={track.id}
										className={`group rounded-lg border p-3 transition-colors ${
											playingId === track.id
												? "border-accent bg-accent/10"
												: "border-border bg-card hover:border-border-strong"
										}`}
									>
										<div className="flex items-start justify-between gap-2">
											<button
												onClick={() => play(track)}
												className="flex items-center gap-2 min-w-0 flex-1 text-left"
											>
												<span className="text-sm shrink-0">
													{playingId === track.id ? "⏸" : "▶️"}
												</span>
												<div className="min-w-0">
													<p className="text-xs font-semibold text-text-primary truncate">
														{track.name}
													</p>
													<p className="text-[10px] text-text-muted truncate">
														{track.mood && `${track.mood} · `}{track.durationSeconds}s · {track.bpm} BPM
													</p>
												</div>
											</button>
											<button
												onClick={() => remove(track.id)}
												className="text-[10px] text-text-muted hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 p-1"
												title="Delete track"
											>
												✕
											</button>
										</div>
										<div className="flex items-center justify-between mt-1.5">
											<span className="text-[9px] text-text-tertiary">
												{formatDate(track.createdAt)}
											</span>
											<span className="text-[9px] text-text-tertiary">
												{formatSize(track.fileSize)}
											</span>
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
