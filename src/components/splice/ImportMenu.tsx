import { useState, useRef, useEffect } from "react";
import type { Track as SonicTrack } from "../../lib/music/bridge";

interface ImportMenuProps {
	onImportFiles: () => void;
	onImportSonicLab: (track: SonicTrack) => void;
	onImportBeatLab: (bpm: number, pattern: boolean[][], steps: number) => void;
	fetchSonicLibrary: () => Promise<SonicTrack[]>;
}

export function ImportMenu({
	onImportFiles, onImportSonicLab, onImportBeatLab, fetchSonicLibrary,
}: ImportMenuProps) {
	const [open, setOpen] = useState(false);
	const [view, setView] = useState<"main" | "sonic" | "beat">("main");
	const [sonicTracks, setSonicTracks] = useState<SonicTrack[]>([]);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		function handleClickOutside(e: MouseEvent) {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				setOpen(false);
				setView("main");
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, []);

	const openSonicView = async () => {
		setView("sonic");
		const tracks = await fetchSonicLibrary();
		setSonicTracks(tracks);
	};

	return (
		<div className="relative" ref={ref}>
			<button
				onClick={() => { setOpen(!open); setView("main"); }}
				className="px-3 py-1.5 text-xs font-semibold text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors"
			>
				Import ▾
			</button>

			{open && (
				<div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-50 min-w-[200px]">
					{view === "main" && (
						<>
							<button
								onClick={() => { onImportFiles(); setOpen(false); }}
								className="w-full text-left px-4 py-2 text-sm text-text-primary hover:bg-border/50 rounded-t-lg"
							>
								From File...
							</button>
							<button
								onClick={openSonicView}
								className="w-full text-left px-4 py-2 text-sm text-text-primary hover:bg-border/50"
							>
								From Sonic Lab
							</button>
							<button
								onClick={() => setView("beat")}
								className="w-full text-left px-4 py-2 text-sm text-text-primary hover:bg-border/50 rounded-b-lg"
							>
								From Beat Lab
							</button>
						</>
					)}

					{view === "sonic" && (
						<div className="max-h-60 overflow-y-auto p-2">
							{sonicTracks.length === 0 ? (
								<p className="text-xs text-text-muted p-2">No tracks in Sonic Lab library</p>
							) : (
								sonicTracks.map((t) => (
									<button
										key={t.id}
										onClick={() => { onImportSonicLab(t); setOpen(false); setView("main"); }}
										className="w-full text-left px-3 py-1.5 text-sm text-text-primary hover:bg-border/50 rounded"
									>
										<div className="font-medium truncate">{t.name}</div>
										<div className="text-[10px] text-text-muted">
											{t.durationSeconds}s · {t.bpm} BPM
										</div>
									</button>
								))
							)}
							<button
								onClick={() => setView("main")}
								className="w-full text-left px-3 py-1 text-xs text-text-muted hover:text-text-primary mt-1"
							>
								← Back
							</button>
						</div>
					)}

					{view === "beat" && (
						<div className="p-3">
							{(() => {
								const stored = sessionStorage.getItem("beatlab-bounce");
								const beatLabData = stored ? JSON.parse(stored) as { bpm: number; pattern: boolean[][] } : null;

								if (beatLabData) {
									return (
										<>
											<p className="text-xs text-text-primary mb-2 font-medium">
												Beat Lab pattern ready ({beatLabData.bpm} BPM)
											</p>
											<button
												onClick={() => {
													onImportBeatLab(beatLabData.bpm, beatLabData.pattern, 16);
													sessionStorage.removeItem("beatlab-bounce");
													setOpen(false);
													setView("main");
												}}
												className="w-full text-xs font-semibold text-white bg-accent hover:bg-accent-soft rounded px-3 py-1.5 transition-colors"
											>
												Bounce to Audio
											</button>
										</>
									);
								}

								return (
									<p className="text-xs text-text-muted mb-1">
										Create a pattern in Beat Lab first, then click "Bounce to Splice Lab" to send it here.
									</p>
								);
							})()}
							<button
								onClick={() => setView("main")}
								className="w-full text-left px-3 py-1 text-xs text-text-muted hover:text-text-primary mt-1"
							>
								← Back
							</button>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
