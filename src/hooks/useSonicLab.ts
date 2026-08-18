import { useState, useEffect, useCallback, useRef } from "react";
import {
	type Track,
	generateMusic,
	getMusicLibrary,
	deleteTrack,
	trackAssetUrl,
	importMusicFiles,
	importMusicFolder,
} from "../lib/music/bridge";

export type GenerateStatus = "idle" | "generating" | "error";

export function useSonicLab() {
	const [tracks, setTracks] = useState<Track[]>([]);
	const [status, setStatus] = useState<GenerateStatus>("idle");
	const [error, setError] = useState<string | null>(null);
	const [playingId, setPlayingId] = useState<string | null>(null);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	useEffect(() => {
		getMusicLibrary().then(setTracks).catch(() => {});
	}, []);

	const generate = useCallback(async (
		prompt: string,
		mood: string,
		durationSeconds: number,
		bpm: number,
	) => {
		setStatus("generating");
		setError(null);
		try {
			const name = prompt.length > 40 ? prompt.slice(0, 40) + "..." : prompt;
			const track = await generateMusic({ name, prompt, mood, durationSeconds, bpm });
			setTracks((prev) => [track, ...prev]);
			setStatus("idle");
			return track;
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Generation failed";
			setError(msg);
			setStatus("error");
			return null;
		}
	}, []);

	const remove = useCallback(async (id: string) => {
		if (playingId === id) stopPlayback();
		await deleteTrack(id);
		setTracks((prev) => prev.filter((t) => t.id !== id));
	}, [playingId]);

	const play = useCallback((track: Track) => {
		if (!audioRef.current) {
			audioRef.current = new Audio();
			audioRef.current.addEventListener("ended", () => setPlayingId(null));
		}
		const audio = audioRef.current;

		if (playingId === track.id) {
			audio.pause();
			setPlayingId(null);
			return;
		}

		audio.src = trackAssetUrl(track.filePath);
		audio.play().catch(() => {});
		setPlayingId(track.id);
	}, [playingId]);

	const stopPlayback = useCallback(() => {
		if (audioRef.current) {
			audioRef.current.pause();
			audioRef.current.currentTime = 0;
		}
		setPlayingId(null);
	}, []);

	const importFiles = useCallback(async (filePaths: string[]) => {
		setStatus("generating");
		setError(null);
		try {
			const result = await importMusicFiles(filePaths);
			const library = await getMusicLibrary();
			setTracks(library);
			setStatus("idle");
			return result.count;
		} catch (err) {
			setError(err instanceof Error ? err.message : "Import failed");
			setStatus("error");
			return 0;
		}
	}, []);

	const importFolder = useCallback(async (folderPath: string) => {
		setStatus("generating");
		setError(null);
		try {
			const result = await importMusicFolder(folderPath);
			const library = await getMusicLibrary();
			setTracks(library);
			setStatus("idle");
			return result.count;
		} catch (err) {
			setError(err instanceof Error ? err.message : "Import failed");
			setStatus("error");
			return 0;
		}
	}, []);

	return {
		tracks,
		status,
		error,
		playingId,
		generate,
		remove,
		play,
		stopPlayback,
		importFiles,
		importFolder,
	};
}
