import { useState, useRef, useCallback, useEffect } from "react";
import {
	saveRecording,
	listRecordings,
	deleteRecording,
	getRecordingUrl,
	type RecordingMeta,
} from "../lib/videospot/bridge";

export type CameraStatus = "idle" | "requesting" | "active" | "denied" | "error";
export type RecordingStatus = "idle" | "countdown" | "recording" | "saving";

export interface VideoSpotState {
	cameraStatus: CameraStatus;
	recordingStatus: RecordingStatus;
	countdown: number;
	elapsedMs: number;
	devices: MediaDeviceInfo[];
	activeDeviceId: string | null;
	mirrored: boolean;
	recordings: RecordingMeta[];
	reviewUrl: string | null;
	reviewId: string | null;
	error: string | null;
	teleprompterText: string;
	teleprompterVisible: boolean;
	teleprompterSpeed: number;
}

const COUNTDOWN_SECONDS = 3;

export function useVideoSpot() {
	const videoElRef = useRef<HTMLVideoElement | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const recorderRef = useRef<MediaRecorder | null>(null);
	const chunksRef = useRef<Blob[]>([]);
	const timerRef = useRef<number>(0);
	const startTimeRef = useRef<number>(0);
	const countdownRef = useRef<number>(0);

	const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
	const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>("idle");
	const [countdown, setCountdown] = useState(0);
	const [elapsedMs, setElapsedMs] = useState(0);
	const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
	const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
	const [mirrored, setMirrored] = useState(true);
	const [recordings, setRecordings] = useState<RecordingMeta[]>([]);
	const [reviewUrl, setReviewUrl] = useState<string | null>(null);
	const [reviewId, setReviewId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const [teleprompterText, setTeleprompterText] = useState("");
	const [teleprompterVisible, setTeleprompterVisible] = useState(false);
	const [teleprompterSpeed, setTeleprompterSpeed] = useState(2);

	const videoRef = useCallback((node: HTMLVideoElement | null) => {
		videoElRef.current = node;
		if (node && streamRef.current) {
			node.srcObject = streamRef.current;
		}
	}, []);

	const enumerateDevices = useCallback(async () => {
		try {
			const allDevices = await navigator.mediaDevices.enumerateDevices();
			const videoDevices = allDevices.filter((d) => d.kind === "videoinput");
			setDevices(videoDevices);
			return videoDevices;
		} catch {
			return [];
		}
	}, []);

	const stopStream = useCallback(() => {
		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) {
				track.stop();
			}
			streamRef.current = null;
		}
		if (videoElRef.current) {
			videoElRef.current.srcObject = null;
		}
	}, []);

	const startCamera = useCallback(async (deviceId?: string) => {
		setCameraStatus("requesting");
		setError(null);
		stopStream();

		try {
			const constraints: MediaStreamConstraints = {
				video: deviceId
					? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
					: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } },
				audio: true,
			};

			const stream = await navigator.mediaDevices.getUserMedia(constraints);
			streamRef.current = stream;

			if (videoElRef.current) {
				videoElRef.current.srcObject = stream;
			}

			const videoTrack = stream.getVideoTracks()[0];
			const settings = videoTrack.getSettings();
			setActiveDeviceId(settings.deviceId ?? null);
			setCameraStatus("active");

			await enumerateDevices();
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			if (msg.includes("NotAllowed") || msg.includes("Permission")) {
				setCameraStatus("denied");
				setError("Camera access was denied. Please allow camera access in your system settings.");
			} else {
				setCameraStatus("error");
				setError(`Camera error: ${msg}`);
			}
		}
	}, [stopStream, enumerateDevices]);

	const switchDevice = useCallback(async (deviceId: string) => {
		if (recordingStatus === "recording") return;
		await startCamera(deviceId);
	}, [recordingStatus, startCamera]);

	const toggleMirror = useCallback(() => {
		setMirrored((prev) => !prev);
	}, []);

	const startRecording = useCallback(() => {
		if (!streamRef.current || recordingStatus !== "idle") return;
		setRecordingStatus("countdown");
		setCountdown(COUNTDOWN_SECONDS);

		let count = COUNTDOWN_SECONDS;
		countdownRef.current = window.setInterval(() => {
			count -= 1;
			setCountdown(count);

			if (count <= 0) {
				clearInterval(countdownRef.current);

				chunksRef.current = [];
				const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
					? "video/webm;codecs=vp9,opus"
					: "video/webm";
				const recorder = new MediaRecorder(streamRef.current!, { mimeType });

				recorder.ondataavailable = (e) => {
					if (e.data.size > 0) chunksRef.current.push(e.data);
				};

				recorder.onstop = async () => {
					const blob = new Blob(chunksRef.current, { type: mimeType });
					const durationMs = Date.now() - startTimeRef.current;
					setRecordingStatus("saving");

					try {
						const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
						const meta = await saveRecording(`Recording ${timestamp}`, blob, durationMs);
						setRecordings((prev) => [meta, ...prev]);
						setReviewUrl(URL.createObjectURL(blob));
						setReviewId(meta.id);
					} catch (err) {
						setError(`Failed to save: ${err instanceof Error ? err.message : String(err)}`);
					} finally {
						setRecordingStatus("idle");
					}
				};

				recorderRef.current = recorder;
				recorder.start(1000);
				startTimeRef.current = Date.now();
				setElapsedMs(0);
				setRecordingStatus("recording");

				timerRef.current = window.setInterval(() => {
					setElapsedMs(Date.now() - startTimeRef.current);
				}, 100);
			}
		}, 1000);
	}, [recordingStatus]);

	const stopRecording = useCallback(() => {
		if (countdownRef.current) {
			clearInterval(countdownRef.current);
			countdownRef.current = 0;
		}
		if (timerRef.current) {
			clearInterval(timerRef.current);
			timerRef.current = 0;
		}

		if (recorderRef.current && recorderRef.current.state === "recording") {
			recorderRef.current.stop();
		} else {
			setRecordingStatus("idle");
		}
	}, []);

	const removeRecording = useCallback(async (id: string) => {
		await deleteRecording(id);
		setRecordings((prev) => prev.filter((r) => r.id !== id));
		if (reviewId === id) {
			setReviewUrl(null);
			setReviewId(null);
		}
	}, [reviewId]);

	const reviewRecording = useCallback(async (id: string) => {
		const url = await getRecordingUrl(id);
		setReviewUrl(url);
		setReviewId(id);
	}, []);

	const closeReview = useCallback(() => {
		setReviewUrl(null);
		setReviewId(null);
	}, []);

	useEffect(() => {
		listRecordings().then(setRecordings).catch(() => {});
	}, []);

	useEffect(() => {
		return () => {
			stopStream();
			if (timerRef.current) clearInterval(timerRef.current);
			if (countdownRef.current) clearInterval(countdownRef.current);
		};
	}, [stopStream]);

	return {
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
	};
}
