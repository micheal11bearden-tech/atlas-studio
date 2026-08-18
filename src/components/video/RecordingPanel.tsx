import { useEffect, useRef } from "react";
import { useVideoSpot } from "../../hooks/useVideoSpot";

function formatTime(ms: number): string {
	const totalSeconds = Math.floor(ms / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatDate(ts: number): string {
	return new Date(ts).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function TeleprompterOverlay({
	text,
	speed,
}: {
	text: string;
	speed: number;
}) {
	const containerRef = useRef<HTMLDivElement>(null);
	const scrollRef = useRef<number>(0);

	useEffect(() => {
		if (!containerRef.current || !text.trim()) return;
		const el = containerRef.current;
		el.scrollTop = 0;
		const interval = window.setInterval(() => {
			el.scrollTop += speed * 0.5;
		}, 50);
		scrollRef.current = interval;
		return () => window.clearInterval(interval);
	}, [text, speed]);

	if (!text.trim()) return null;

	return (
		<div className="absolute inset-x-0 bottom-24 top-12 pointer-events-none flex justify-center px-8">
			<div
				ref={containerRef}
				className="w-full max-w-md overflow-hidden"
				style={{ maskImage: "linear-gradient(to bottom, transparent 0%, black 15%, black 70%, transparent 100%)" }}
			>
				<div className="text-white text-xl leading-relaxed font-medium text-center drop-shadow-lg whitespace-pre-wrap py-24">
					{text}
				</div>
			</div>
		</div>
	);
}

export function RecordingPanel() {
	const {
		videoRef,
		cameraStatus,
		recordingStatus,
		countdown,
		elapsedMs,
		devices,
		activeDeviceId,
		mirrored,
		recordings,
		reviewUrl,
		reviewId,
		error,
		teleprompterText,
		teleprompterVisible,
		teleprompterSpeed,

		startCamera,
		switchDevice,
		toggleMirror,
		startRecording,
		stopRecording,
		removeRecording,
		reviewRecording,
		closeReview,
		setTeleprompterText,
		setTeleprompterVisible,
		setTeleprompterSpeed,
	} = useVideoSpot();

	const isRecording = recordingStatus === "recording";
	const isCountdown = recordingStatus === "countdown";
	const isSaving = recordingStatus === "saving";
	const cameraReady = cameraStatus === "active";

	return (
		<div className="h-full flex flex-col">
			{/* Header */}
			<div className="flex items-center justify-between px-6 py-4 border-b border-border">
				<div>
					<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">
						Video Spot
					</p>
					<h1 className="text-2xl font-bold text-text-primary">Camera & Record</h1>
				</div>
				<div className="flex items-center gap-3">
					{/* Device selector */}
					{devices.length > 1 && (
						<select
							value={activeDeviceId ?? ""}
							onChange={(e) => switchDevice(e.target.value)}
							disabled={isRecording}
							className="px-3 py-1.5 text-xs font-medium bg-card border border-border rounded-lg text-text-primary outline-none focus:border-accent"
						>
							{devices.map((d) => (
								<option key={d.deviceId} value={d.deviceId}>
									{d.label || `Camera ${devices.indexOf(d) + 1}`}
								</option>
							))}
						</select>
					)}

					{/* Mirror toggle */}
					{cameraReady && (
						<button
							onClick={toggleMirror}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
								mirrored
									? "border-accent bg-accent/20 text-accent-soft"
									: "border-border bg-card text-text-muted hover:text-text-primary"
							}`}
							title="Mirror preview"
						>
							Mirror
						</button>
					)}

					{/* Teleprompter toggle */}
					{cameraReady && (
						<button
							onClick={() => setTeleprompterVisible(!teleprompterVisible)}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
								teleprompterVisible
									? "border-accent bg-accent/20 text-accent-soft"
									: "border-border bg-card text-text-muted hover:text-text-primary"
							}`}
						>
							Teleprompter
						</button>
					)}
				</div>
			</div>

			{/* Main area */}
			<div className="flex-1 flex min-h-0">
				{/* Viewfinder */}
				<div className="flex-1 flex flex-col items-center justify-center p-6 relative">
					{cameraStatus === "idle" && (
						<div className="w-full max-w-[640px] h-full max-h-[520px] bg-black/60 rounded-2xl border border-border flex flex-col items-center justify-center gap-4">
							<span className="text-5xl">📹</span>
							<p className="text-sm text-text-muted">Ready to connect camera</p>
							<p className="text-xs text-text-tertiary">
								Click below to start your webcam
							</p>
							<button
								onClick={() => startCamera()}
								className="mt-2 px-6 py-3 bg-accent hover:bg-accent-soft text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
							>
								Start Camera
							</button>
						</div>
					)}

					{cameraStatus === "requesting" && (
						<div className="w-full max-w-[640px] h-full max-h-[520px] bg-black/60 rounded-2xl border border-border flex flex-col items-center justify-center">
							<div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mb-4" />
							<p className="text-sm text-text-muted">Requesting camera access...</p>
						</div>
					)}

					{(cameraStatus === "denied" || cameraStatus === "error") && (
						<div className="w-full max-w-[640px] h-full max-h-[520px] bg-black/60 rounded-2xl border border-red-500/30 flex flex-col items-center justify-center gap-4 px-8">
							<span className="text-4xl">
								{cameraStatus === "denied" ? "🚫" : "⚠️"}
							</span>
							<p className="text-sm text-red-400 text-center">{error}</p>
							<button
								onClick={() => startCamera()}
								className="mt-2 px-6 py-3 bg-card hover:bg-border text-text-primary text-sm font-semibold rounded-xl border border-border transition-colors cursor-pointer"
							>
								Try Again
							</button>
						</div>
					)}

					{cameraReady && (
						<div className="relative w-full max-w-[640px] h-full max-h-[520px]">
							{/* Video element */}
							{!reviewUrl ? (
								<video
									ref={videoRef}
									autoPlay
									playsInline
									muted
									className="w-full h-full object-cover rounded-2xl border border-border bg-black"
									style={{ transform: mirrored ? "scaleX(-1)" : "none" }}
								/>
							) : (
								<div className="relative w-full h-full">
									<video
										src={reviewUrl}
										controls
										className="w-full h-full object-cover rounded-2xl border border-border bg-black"
										style={{ transform: mirrored ? "scaleX(-1)" : "none" }}
									/>
									<button
										onClick={closeReview}
										className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white text-sm flex items-center justify-center hover:bg-black/80 transition-colors"
									>
										✕
									</button>
								</div>
							)}

							{/* Viewfinder grid overlay */}
							{!reviewUrl && (
								<div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
									<div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
										{Array.from({ length: 9 }).map((_, i) => (
											<div key={i} className="border border-white/5" />
										))}
									</div>
								</div>
							)}

							{/* Countdown overlay */}
							{isCountdown && (
								<div className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center">
									<span className="text-8xl font-bold text-white animate-pulse">
										{countdown}
									</span>
								</div>
							)}

							{/* Recording indicator */}
							{isRecording && (
								<div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 rounded-full px-3 py-1.5">
									<span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
									<span className="text-xs font-bold text-white font-mono">
										{formatTime(elapsedMs)}
									</span>
								</div>
							)}

							{/* Teleprompter overlay */}
							{teleprompterVisible && !reviewUrl && (
								<TeleprompterOverlay
									text={teleprompterText}
									speed={teleprompterSpeed}
								/>
							)}

							{/* Bottom controls */}
							{!reviewUrl && (
								<div className="absolute bottom-0 inset-x-0 p-5 flex items-center justify-center gap-6 bg-gradient-to-t from-black/70 to-transparent rounded-b-2xl">
									{/* Switch camera */}
									<button
										onClick={() => {
											const idx = devices.findIndex((d) => d.deviceId === activeDeviceId);
											const next = devices[(idx + 1) % devices.length];
											if (next) switchDevice(next.deviceId);
										}}
										disabled={devices.length < 2 || isRecording}
										className="w-11 h-11 rounded-full bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center text-base hover:bg-white/20 transition-colors disabled:opacity-30"
									>
										🔄
									</button>

									{/* Record / Stop */}
									{isRecording ? (
										<button
											onClick={stopRecording}
											className="w-18 h-18 rounded-full bg-red-500 hover:bg-red-400 border-4 border-white/30 transition-all flex items-center justify-center"
											style={{ width: 72, height: 72 }}
										>
											<span className="w-6 h-6 rounded-sm bg-white" />
										</button>
									) : (
										<button
											onClick={startRecording}
											disabled={isCountdown || isSaving}
											className="rounded-full bg-red-500 hover:bg-red-400 border-4 border-white/30 transition-all disabled:opacity-50"
											style={{ width: 72, height: 72 }}
										/>
									)}

									{/* Filters placeholder */}
									<button
										className="w-11 h-11 rounded-full bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center text-base hover:bg-white/20 transition-colors"
										title="Filters (coming soon)"
									>
										✨
									</button>
								</div>
							)}

							{/* Saving indicator */}
							{isSaving && (
								<div className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center">
									<div className="text-center">
										<div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto mb-3" />
										<p className="text-sm text-white font-medium">Saving recording...</p>
									</div>
								</div>
							)}
						</div>
					)}

					{/* Error banner */}
					{error && cameraReady && (
						<div className="mt-4 px-4 py-2 bg-red-950/30 border border-red-500/30 rounded-lg text-xs text-red-400 max-w-[480px]">
							{error}
						</div>
					)}
				</div>

				{/* Right sidebar: teleprompter + recordings */}
				<div className="w-80 border-l border-border flex flex-col">
					{/* Teleprompter editor */}
					{teleprompterVisible && (
						<div className="p-4 border-b border-border">
							<p className="text-xs uppercase tracking-widest text-slate-hint font-semibold mb-2">
								Teleprompter
							</p>
							<textarea
								value={teleprompterText}
								onChange={(e) => setTeleprompterText(e.target.value)}
								placeholder="Enter your script here..."
								className="w-full h-28 bg-panel rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 border border-border focus:border-accent focus:outline-none resize-none"
							/>
							<div className="flex items-center gap-2 mt-2">
								<span className="text-[11px] text-text-muted">Speed</span>
								<input
									type="range"
									min={1}
									max={5}
									step={0.5}
									value={teleprompterSpeed}
									onChange={(e) => setTeleprompterSpeed(Number(e.target.value))}
									className="flex-1"
								/>
								<span className="text-[11px] text-text-muted w-6 text-right">
									{teleprompterSpeed}x
								</span>
							</div>
						</div>
					)}

					{/* Recordings list */}
					<div className="flex-1 flex flex-col overflow-hidden">
						<div className="px-4 pt-4 pb-2">
							<p className="text-xs uppercase tracking-widest text-slate-hint font-semibold">
								Recordings
							</p>
							<p className="text-[10px] text-text-muted mt-0.5">
								{recordings.length} clip{recordings.length !== 1 ? "s" : ""}
							</p>
						</div>
						<div className="flex-1 overflow-y-auto px-4 pb-4">
							{recordings.length === 0 ? (
								<div className="border border-dashed border-border rounded-xl p-8 flex flex-col items-center mt-2">
									<span className="text-2xl mb-2">🎥</span>
									<p className="text-xs text-text-muted text-center">
										Recordings will appear here
									</p>
								</div>
							) : (
								<div className="space-y-2 mt-2">
									{recordings.map((rec) => (
										<div
											key={rec.id}
											className={`group rounded-lg border p-3 transition-colors ${
												reviewId === rec.id
													? "border-accent bg-accent/10"
													: "border-border bg-card hover:border-border-strong"
											}`}
										>
											<div className="flex items-start justify-between gap-2">
												<button
													onClick={() => reviewRecording(rec.id)}
													className="flex items-center gap-2 min-w-0 flex-1 text-left"
												>
													<span className="text-sm shrink-0">
														{reviewId === rec.id ? "⏸" : "▶️"}
													</span>
													<div className="min-w-0">
														<p className="text-xs font-semibold text-text-primary truncate">
															{rec.name}
														</p>
														<p className="text-[10px] text-text-muted">
															{formatTime(rec.durationMs)} · {formatSize(rec.sizeBytes)}
														</p>
													</div>
												</button>
												<button
													onClick={() => removeRecording(rec.id)}
													className="text-[10px] text-text-muted hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 p-1"
													title="Delete recording"
												>
													✕
												</button>
											</div>
											<p className="text-[9px] text-text-tertiary mt-1">
												{formatDate(rec.createdAt)}
											</p>
										</div>
									))}
								</div>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
