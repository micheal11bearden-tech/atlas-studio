import { useState, useCallback, useRef, useEffect } from "react";
import { useSampleLibrary } from "../../hooks/useSampleLibrary";
import type { Sample, SampleCategory } from "../../lib/samples/bridge";
import { isElectron } from "../../lib/encoding/rustBridge";

const CATEGORY_LABELS: Record<SampleCategory, string> = {
	kick: "Kicks",
	snare: "Snares",
	hihat: "Hi-Hats",
	clap: "Claps",
	perc: "Percussion",
	bass: "Bass",
	synth: "Synth",
	pad: "Pads",
	fx: "FX",
	vocal: "Vocals",
	loop: "Loops",
	"one-shot": "One-Shots",
};

const CATEGORY_ICONS: Record<SampleCategory, string> = {
	kick: "⬤",
	snare: "◎",
	hihat: "△",
	clap: "✋",
	perc: "◆",
	bass: "〰",
	synth: "♪",
	pad: "▬",
	fx: "✦",
	vocal: "🎤",
	loop: "↻",
	"one-shot": "⚡",
};

interface Props {
	onAssignSample?: (sample: Sample) => void;
}

function formatDuration(ms: number): string {
	if (ms < 1000) return `${ms}ms`;
	return `${(ms / 1000).toFixed(1)}s`;
}

function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes}B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

function MiniWaveform({ sample, isPlaying }: { sample: Sample; isPlaying: boolean }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const w = canvas.width;
		const h = canvas.height;
		ctx.clearRect(0, 0, w, h);

		// Generate a deterministic waveform shape from sample properties
		const seed = sample.id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
		const barCount = 24;
		const barW = w / barCount;
		const color = isPlaying ? "rgba(0,120,212,0.8)" : "rgba(255,255,255,0.3)";

		ctx.fillStyle = color;
		for (let i = 0; i < barCount; i++) {
			const t = i / barCount;
			// Create a plausible envelope shape: attack then decay
			const envelope = Math.min(1, t * 4) * Math.exp(-t * 2.5);
			const noise = Math.sin(seed * (i + 1) * 0.7) * 0.3 + 0.7;
			const amplitude = Math.max(0.05, envelope * noise);
			const barH = amplitude * h;
			ctx.fillRect(i * barW + 1, (h - barH) / 2, barW - 1, barH);
		}
	}, [sample.id, isPlaying]);

	return (
		<canvas
			ref={canvasRef}
			width={72}
			height={20}
			className="block"
			style={{ width: 72, height: 20 }}
		/>
	);
}

export function SampleBrowser({ onAssignSample }: Props) {
	const {
		samples,
		categories,
		activeCategory,
		searchQuery,
		loading,
		previewingSampleId,
		selectCategory,
		search,
		importFile,
		previewSample,
		stopPreview,
	} = useSampleLibrary();

	const [draggedSample, setDraggedSample] = useState<Sample | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const folderInputRef = useRef<HTMLInputElement>(null);
	const [importing, setImporting] = useState(false);
	const [importCount, setImportCount] = useState(0);

	const handleFileImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (!files || files.length === 0) return;

		setImporting(true);
		setImportCount(0);
		let count = 0;
		for (const file of Array.from(files)) {
			if (!file.name.match(/\.(wav|mp3|ogg|flac|aiff|aif|m4a)$/i)) continue;
			try {
				// In Electron, we can get the path
				const filePath = (file as any).path ?? file.name;
				await importFile(filePath, { name: file.name.replace(/\.[^.]+$/, "") });
				count++;
				setImportCount(count);
			} catch {
				// Skip failed imports
			}
		}
		setImporting(false);
		e.target.value = "";
	}, [importFile]);

	const handleDragStart = useCallback((e: React.DragEvent, sample: Sample) => {
		setDraggedSample(sample);
		e.dataTransfer.setData("text/plain", sample.filePath);
		e.dataTransfer.setData("application/x-atlas-sample", JSON.stringify({
			id: sample.id,
			name: sample.name,
			filePath: sample.filePath,
			category: sample.category,
		}));
		e.dataTransfer.effectAllowed = "copy";
	}, []);

	const handleDragEnd = useCallback(() => {
		setDraggedSample(null);
	}, []);

	const electron = isElectron();

	return (
		<div className="flex h-full text-text-primary text-[11px]">
			{/* Category sidebar */}
			<div className="w-[110px] flex-shrink-0 border-r border-border overflow-y-auto">
				<button
					onClick={() => selectCategory(null)}
					className={`w-full text-left px-2 py-1.5 text-[10px] transition-colors flex items-center gap-1.5 ${
						!activeCategory
							? "bg-brand/20 text-brand font-semibold"
							: "text-text-muted hover:text-text-primary hover:bg-panel/50"
					}`}
				>
					<span className="text-[8px]">◉</span>
					<span className="flex-1">All</span>
					<span className="opacity-40 text-[9px]">{samples.length}</span>
				</button>
				{categories.map(({ category, count }) => (
					<button
						key={category}
						onClick={() => selectCategory(category)}
						className={`w-full text-left px-2 py-1.5 text-[10px] flex items-center gap-1.5 transition-colors ${
							activeCategory === category
								? "bg-brand/20 text-brand font-semibold"
								: "text-text-muted hover:text-text-primary hover:bg-panel/50"
						}`}
					>
						<span className="text-[8px]">{CATEGORY_ICONS[category] ?? "●"}</span>
						<span className="flex-1 truncate">{CATEGORY_LABELS[category] ?? category}</span>
						<span className="opacity-40 text-[9px]">{count}</span>
					</button>
				))}

				{/* Import buttons */}
				{electron && (
					<div className="border-t border-border/50 mt-1 pt-1 px-1">
						<button
							onClick={() => fileInputRef.current?.click()}
							className="w-full text-left px-2 py-1 text-[9px] text-accent/70 hover:text-accent hover:bg-accent/10 rounded transition-colors"
						>
							+ Import Files
						</button>
						<button
							onClick={() => folderInputRef.current?.click()}
							className="w-full text-left px-2 py-1 text-[9px] text-accent/70 hover:text-accent hover:bg-accent/10 rounded transition-colors"
						>
							+ Scan Folder
						</button>
						<input
							ref={fileInputRef}
							type="file"
							accept=".wav,.mp3,.ogg,.flac,.aiff,.aif,.m4a"
							multiple
							className="hidden"
							onChange={handleFileImport}
						/>
						<input
							ref={folderInputRef}
							type="file"
							accept=".wav,.mp3,.ogg,.flac,.aiff,.aif,.m4a"
							multiple
							{...(({ webkitdirectory: "" }) as any)}
							className="hidden"
							onChange={handleFileImport}
						/>
					</div>
				)}
			</div>

			{/* Main content */}
			<div className="flex-1 flex flex-col min-w-0">
				{/* Search bar */}
				<div className="flex items-center gap-1.5 p-1.5 border-b border-border">
					<input
						type="text"
						value={searchQuery}
						onChange={(e) => search(e.target.value)}
						placeholder="Search samples..."
						className="flex-1 bg-panel border border-border rounded px-2 py-1 text-[10px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand"
					/>
					{previewingSampleId && (
						<button
							onClick={stopPreview}
							className="px-2 py-1 rounded text-[9px] font-bold text-red-400 bg-red-400/10 hover:bg-red-400/20 transition-colors"
						>
							■ Stop
						</button>
					)}
				</div>

				{/* Import progress */}
				{importing && (
					<div className="px-3 py-1.5 bg-accent/10 border-b border-border text-[9px] text-accent">
						Importing... {importCount} files added
					</div>
				)}

				{/* Sample list */}
				<div className="flex-1 overflow-y-auto">
					{loading ? (
						<div className="p-4 text-center text-text-muted text-[10px]">Loading...</div>
					) : samples.length === 0 ? (
						<div className="flex flex-col items-center justify-center h-full p-4 text-center">
							<span className="text-2xl mb-2 opacity-30">🎵</span>
							<span className="text-text-muted text-[10px]">
								{searchQuery
									? "No samples found"
									: electron
										? "No samples yet — click Import Files to add some"
										: "Sample library available in desktop app"}
							</span>
						</div>
					) : (
						<table className="w-full">
							<thead>
								<tr className="text-[8px] uppercase tracking-wider text-text-muted border-b border-border/50 sticky top-0 bg-card z-10">
									<th className="text-left px-2 py-1 font-medium w-[18px]"></th>
									<th className="text-left px-2 py-1 font-medium">Name</th>
									<th className="text-center px-1 py-1 font-medium w-[76px]">Wave</th>
									<th className="text-left px-2 py-1 font-medium w-[44px]">Cat</th>
									<th className="text-right px-2 py-1 font-medium w-[44px]">Dur</th>
									<th className="text-right px-2 py-1 font-medium w-[35px]">BPM</th>
									<th className="text-right px-2 py-1 font-medium w-[30px]">Key</th>
									<th className="text-right px-2 py-1 font-medium w-[40px]">Size</th>
									{onAssignSample && <th className="w-[45px]"></th>}
								</tr>
							</thead>
							<tbody>
								{samples.map((sample) => {
									const isPlaying = previewingSampleId === sample.id;
									return (
										<tr
											key={sample.id}
											draggable
											onDragStart={(e) => handleDragStart(e, sample)}
											onDragEnd={handleDragEnd}
											onClick={() => previewSample(sample)}
											className={`border-b border-border/20 hover:bg-panel/50 cursor-pointer transition-colors ${
												isPlaying ? "bg-brand/10" : ""
											} ${draggedSample?.id === sample.id ? "opacity-50" : ""}`}
										>
											<td className="px-2 py-0.5">
												<span className={`text-[9px] ${isPlaying ? "text-brand" : "text-text-muted/50"}`}>
													{isPlaying ? "■" : "▶"}
												</span>
											</td>
											<td className="px-2 py-0.5 truncate max-w-[140px]">
												<span className="text-[10px]">{sample.name}</span>
												{sample.isBuiltin && (
													<span className="ml-1 text-[7px] text-accent/50 uppercase">built-in</span>
												)}
											</td>
											<td className="px-1 py-0.5">
												<MiniWaveform sample={sample} isPlaying={isPlaying} />
											</td>
											<td className="px-2 py-0.5 text-text-muted text-[8px]">
												<span title={CATEGORY_LABELS[sample.category] ?? sample.category}>
													{CATEGORY_ICONS[sample.category] ?? "●"} {sample.category}
												</span>
											</td>
											<td className="px-2 py-0.5 text-right text-text-muted text-[9px] font-mono">
												{formatDuration(sample.durationMs)}
											</td>
											<td className="px-2 py-0.5 text-right text-text-muted text-[9px] font-mono">
												{sample.bpm ?? "—"}
											</td>
											<td className="px-2 py-0.5 text-right text-text-muted text-[9px] font-mono">
												{sample.key ?? "—"}
											</td>
											<td className="px-2 py-0.5 text-right text-text-muted text-[9px] font-mono">
												{formatSize(sample.fileSize)}
											</td>
											{onAssignSample && (
												<td className="px-1 py-0.5 text-right">
													<button
														onClick={(e) => {
															e.stopPropagation();
															onAssignSample(sample);
														}}
														className="text-[8px] px-1.5 py-0.5 rounded bg-brand/20 text-brand hover:bg-brand/30 active:bg-brand/40 transition-colors"
													>
														Load
													</button>
												</td>
											)}
										</tr>
									);
								})}
							</tbody>
						</table>
					)}
				</div>

				{/* Footer: sample count */}
				<div className="flex items-center justify-between px-3 py-1 border-t border-border/30 text-[8px] text-text-muted">
					<span>{samples.length} sample{samples.length !== 1 ? "s" : ""}</span>
					{activeCategory && (
						<span>{CATEGORY_LABELS[activeCategory]}</span>
					)}
				</div>
			</div>
		</div>
	);
}
