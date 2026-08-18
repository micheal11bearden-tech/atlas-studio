import { useState, useCallback, useRef, useEffect } from "react";

type RecordingState = "idle" | "recording" | "recorded";

interface VoiceoverRecording {
	blob: Blob;
	url: string;
	durationMs: number;
}

export function VoiceoverPanel() {
	const {
		state, recording, elapsed,
		startRecording, stopRecording, discardRecording,
		playRecording, pausePlayback, isPlaying,
		exportRecording, inputLevel,
	} = useVoiceover();

	return (
		<div className="h-full flex flex-col items-center justify-center p-8">
			<div className="max-w-lg w-full">
				{/* Level meter */}
				<div className="mb-6">
					<div className="flex items-center justify-between mb-1">
						<span className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">
							Input Level
						</span>
						<span className="text-[10px] text-text-tertiary">
							{state === "recording" ? "Recording..." : state === "recorded" ? "Ready" : "Waiting"}
						</span>
					</div>
					<div className="h-3 bg-card rounded-full border border-border overflow-hidden">
						<div
							className="h-full rounded-full transition-all duration-75"
							style={{
								width: `${Math.min(100, inputLevel * 100)}%`,
								background: inputLevel > 0.8
									? "var(--color-red-400, #f87171)"
									: inputLevel > 0.5
										? "var(--color-amber-400, #fbbf24)"
										: "var(--color-accent)",
							}}
						/>
					</div>
				</div>

				{/* Timer display */}
				<div className="text-center mb-8">
					<p className="text-5xl font-mono font-bold text-text-primary tabular-nums">
						{formatTime(state === "recording" ? elapsed : recording?.durationMs ?? 0)}
					</p>
				</div>

				{/* Controls */}
				<div className="flex items-center justify-center gap-4">
					{state === "idle" && (
						<button
							onClick={startRecording}
							className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-lg shadow-red-500/30"
							title="Start Recording"
						>
							<div className="w-5 h-5 rounded-full bg-white" />
						</button>
					)}

					{state === "recording" && (
						<button
							onClick={stopRecording}
							className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-lg shadow-red-500/30 animate-pulse"
							title="Stop Recording"
						>
							<div className="w-5 h-5 rounded-sm bg-white" />
						</button>
					)}

					{state === "recorded" && (
						<>
							<button
								onClick={discardRecording}
								className="px-4 py-2.5 text-xs font-medium text-text-muted hover:text-red-400 bg-card hover:bg-card/80 rounded-lg border border-border transition-colors"
								title="Discard"
							>
								Discard
							</button>
							<button
								onClick={isPlaying ? pausePlayback : playRecording}
								className="w-14 h-14 rounded-full bg-accent hover:bg-accent-soft text-white flex items-center justify-center transition-colors shadow-lg"
								title={isPlaying ? "Pause" : "Play"}
							>
								<span className="text-lg">{isPlaying ? "⏸" : "▶"}</span>
							</button>
							<button
								onClick={exportRecording}
								className="px-4 py-2.5 text-xs font-medium text-white bg-accent hover:bg-accent-soft rounded-lg transition-colors"
								title="Save to Library"
							>
								Save to Library
							</button>
						</>
					)}
				</div>

				{/* Help text */}
				<p className="text-center text-[11px] text-text-tertiary mt-6">
					{state === "idle"
						? "Click the record button or press R to start recording"
						: state === "recording"
							? "Press Space or click Stop to finish"
							: "Preview your recording, then save or discard"}
				</p>
			</div>
		</div>
	);
}

// ── Voiceover Hook ──────────────────────────────────────────

function useVoiceover() {
	const [state, setState] = useState<RecordingState>("idle");
	const [recording, setRecording] = useState<VoiceoverRecording | null>(null);
	const [elapsed, setElapsed] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);
	const [inputLevel, setInputLevel] = useState(0);

	const mediaRecorderRef = useRef<MediaRecorder | null>(null);
	const chunksRef = useRef<Blob[]>([]);
	const startTimeRef = useRef(0);
	const timerRef = useRef<number | null>(null);
	const audioRef = useRef<HTMLAudioElement | null>(null);
	const analyserRef = useRef<AnalyserNode | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const animFrameRef = useRef<number | null>(null);

	const cleanupAnalyser = useCallback(() => {
		if (animFrameRef.current) {
			cancelAnimationFrame(animFrameRef.current);
			animFrameRef.current = null;
		}
		if (streamRef.current) {
			streamRef.current.getTracks().forEach((t) => t.stop());
			streamRef.current = null;
		}
		analyserRef.current = null;
		setInputLevel(0);
	}, []);

	const startRecording = useCallback(async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			streamRef.current = stream;

			const audioCtx = new AudioContext();
			const source = audioCtx.createMediaStreamSource(stream);
			const analyser = audioCtx.createAnalyser();
			analyser.fftSize = 256;
			source.connect(analyser);
			analyserRef.current = analyser;

			const dataArray = new Uint8Array(analyser.frequencyBinCount);
			function updateLevel() {
				if (!analyserRef.current) return;
				analyserRef.current.getByteFrequencyData(dataArray);
				const avg = dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;
				setInputLevel(avg / 255);
				animFrameRef.current = requestAnimationFrame(updateLevel);
			}
			updateLevel();

			const recorder = new MediaRecorder(stream, {
				mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
					? "audio/webm;codecs=opus"
					: "audio/webm",
			});
			chunksRef.current = [];

			recorder.ondataavailable = (e) => {
				if (e.data.size > 0) chunksRef.current.push(e.data);
			};

			recorder.onstop = () => {
				const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
				const url = URL.createObjectURL(blob);
				const durationMs = Date.now() - startTimeRef.current;
				setRecording({ blob, url, durationMs });
				setState("recorded");
				cleanupAnalyser();
			};

			mediaRecorderRef.current = recorder;
			startTimeRef.current = Date.now();
			recorder.start(100);
			setState("recording");

			timerRef.current = window.setInterval(() => {
				setElapsed(Date.now() - startTimeRef.current);
			}, 100);
		} catch {
			setState("idle");
		}
	}, [cleanupAnalyser]);

	const stopRecording = useCallback(() => {
		if (mediaRecorderRef.current?.state === "recording") {
			mediaRecorderRef.current.stop();
		}
		if (timerRef.current) {
			clearInterval(timerRef.current);
			timerRef.current = null;
		}
	}, []);

	const discardRecording = useCallback(() => {
		if (recording?.url) {
			URL.revokeObjectURL(recording.url);
		}
		setRecording(null);
		setElapsed(0);
		setState("idle");
		setIsPlaying(false);
	}, [recording]);

	const playRecording = useCallback(() => {
		if (!recording) return;
		if (!audioRef.current) {
			audioRef.current = new Audio();
			audioRef.current.addEventListener("ended", () => setIsPlaying(false));
		}
		audioRef.current.src = recording.url;
		audioRef.current.play().catch(() => {});
		setIsPlaying(true);
	}, [recording]);

	const pausePlayback = useCallback(() => {
		audioRef.current?.pause();
		setIsPlaying(false);
	}, []);

	const exportRecording = useCallback(async () => {
		if (!recording) return;
		try {
			const arrayBuffer = await recording.blob.arrayBuffer();
			const name = `Voiceover ${new Date().toLocaleString("en-US", {
				month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
			})}`;
			await window.atlas.invoke("save_recording", {
				name,
				data: [...new Uint8Array(arrayBuffer)],
				durationMs: recording.durationMs,
			});
			discardRecording();
		} catch {
			// save failed silently
		}
	}, [recording, discardRecording]);

	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			const tag = (document.activeElement?.tagName ?? "").toLowerCase();
			if (tag === "input" || tag === "textarea") return;

			if (e.key === "r" && state === "idle") {
				e.preventDefault();
				startRecording();
			} else if ((e.key === " " || e.key === "Escape") && state === "recording") {
				e.preventDefault();
				stopRecording();
			}
		}

		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [state, startRecording, stopRecording]);

	useEffect(() => {
		return () => {
			cleanupAnalyser();
			if (timerRef.current) clearInterval(timerRef.current);
			if (recording?.url) URL.revokeObjectURL(recording.url);
		};
	}, []);

	return {
		state, recording, elapsed,
		startRecording, stopRecording, discardRecording,
		playRecording, pausePlayback, isPlaying,
		exportRecording, inputLevel,
	};
}

function formatTime(ms: number): string {
	const totalSec = Math.floor(ms / 1000);
	const min = Math.floor(totalSec / 60);
	const sec = totalSec % 60;
	const tenths = Math.floor((ms % 1000) / 100);
	return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${tenths}`;
}
