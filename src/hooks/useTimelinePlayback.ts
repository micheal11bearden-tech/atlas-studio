import { useRef, useState, useCallback, useEffect } from "react";
import type { RefObject } from "react";
import type { Timeline, ClipTransition } from "../lib/encoding/types";
import { getSpeedFromChain } from "../lib/video/effects/apply";
import type { MediaItem } from "../components/MediaPool";
import type { MediaSourceMap } from "../lib/editor/compositor";
import { resolveFrame } from "../lib/editor/clipResolver";
import { renderFrame } from "../lib/editor/compositor";

export function useTimelinePlayback(
	timeline: Timeline,
	mediaItems: MediaItem[],
	clipTransitions: Record<string, ClipTransition>,
	canvasRef: RefObject<HTMLCanvasElement | null>,
) {
	const [currentTimeMs, setCurrentTimeMs] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);

	const clockSec = useRef(0);
	const rafId = useRef(0);
	const lastRafTs = useRef(0);
	const lastStateTs = useRef(0);
	const playingRef = useRef(false);

	const timelineRef = useRef(timeline);
	const transitionsRef = useRef(clipTransitions);
	timelineRef.current = timeline;
	transitionsRef.current = clipTransitions;

	// --- Hidden media element pool (one per unique mediaItemId) ---

	const elements = useRef<Record<string, HTMLVideoElement | HTMLImageElement>>({});
	const sources = useRef<MediaSourceMap>({});

	useEffect(() => {
		const ids = new Set(mediaItems.map((m) => m.id));

		for (const id of Object.keys(elements.current)) {
			if (!ids.has(id)) {
				const el = elements.current[id];
				if (el instanceof HTMLVideoElement) {
					el.pause();
					el.removeAttribute("src");
					el.load();
				}
				delete elements.current[id];
				delete sources.current[id];
			}
		}

		for (const item of mediaItems) {
			if (elements.current[item.id]) continue;

			if (item.type === "video") {
				const v = document.createElement("video");
				v.preload = "auto";
				v.muted = true;
				v.playsInline = true;
				v.src = item.src;
				const mid = item.id;
				v.addEventListener("loadedmetadata", () => {
					sources.current[mid] = {
						element: v,
						naturalWidth: v.videoWidth,
						naturalHeight: v.videoHeight,
					};
				});
				elements.current[item.id] = v;
			} else if (item.type === "image") {
				const img = new Image();
				img.src = item.src;
				const mid = item.id;
				img.addEventListener("load", () => {
					sources.current[mid] = {
						element: img,
						naturalWidth: img.naturalWidth,
						naturalHeight: img.naturalHeight,
					};
				});
				elements.current[item.id] = img;
			}
		}
	}, [mediaItems]);

	// --- Canvas draw ---

	const draw = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const resolved = resolveFrame(
			timelineRef.current,
			clockSec.current,
			transitionsRef.current,
		);
		renderFrame(ctx, resolved, sources.current);
	}, [canvasRef]);

	// --- Video element lifecycle during playback ---

	const lastPrimaryMid = useRef<string | null>(null);

	const syncVideos = useCallback(() => {
		const resolved = resolveFrame(
			timelineRef.current,
			clockSec.current,
			transitionsRef.current,
		);

		const mid = resolved.primary?.clip.mediaItemId ?? null;

		if (mid !== lastPrimaryMid.current) {
			if (lastPrimaryMid.current) {
				const old = elements.current[lastPrimaryMid.current];
				if (old instanceof HTMLVideoElement && !old.paused) old.pause();
			}
			lastPrimaryMid.current = mid;
		}

		if (resolved.primary) {
			const el = elements.current[resolved.primary.clip.mediaItemId];
			if (el instanceof HTMLVideoElement) {
				el.playbackRate = getSpeedFromChain(resolved.primary.clip.effects);
				if (el.paused && playingRef.current) {
					el.currentTime = resolved.primary.localTimeSec;
					el.play().catch(() => {});
				}
			}
		}

		if (resolved.secondary) {
			const el = elements.current[resolved.secondary.clip.mediaItemId];
			if (el instanceof HTMLVideoElement) {
				el.playbackRate = getSpeedFromChain(resolved.secondary.clip.effects);
				if (el.paused && playingRef.current) {
					el.currentTime = resolved.secondary.localTimeSec;
					el.play().catch(() => {});
				}
			}
		}
	}, []);

	// --- RAF loop ---

	const tick = useCallback((now: DOMHighResTimeStamp) => {
		if (!playingRef.current) return;

		const dt = lastRafTs.current ? (now - lastRafTs.current) / 1000 : 0;
		lastRafTs.current = now;

		const maxT = timelineRef.current.durationSeconds;
		clockSec.current = Math.min(clockSec.current + dt, maxT);

		syncVideos();
		draw();

		if (now - lastStateTs.current > 67) {
			setCurrentTimeMs(clockSec.current * 1000);
			lastStateTs.current = now;
		}

		if (clockSec.current >= maxT) {
			playingRef.current = false;
			setIsPlaying(false);
			setCurrentTimeMs(maxT * 1000);
			for (const el of Object.values(elements.current)) {
				if (el instanceof HTMLVideoElement) el.pause();
			}
		} else {
			rafId.current = requestAnimationFrame(tick);
		}
	}, [draw, syncVideos]);

	// --- Public controls ---

	const play = useCallback(() => {
		if (playingRef.current) return;
		if (clockSec.current >= timelineRef.current.durationSeconds) {
			clockSec.current = 0;
		}
		playingRef.current = true;
		lastRafTs.current = 0;
		lastStateTs.current = 0;
		setIsPlaying(true);
		rafId.current = requestAnimationFrame(tick);
	}, [tick]);

	const pause = useCallback(() => {
		playingRef.current = false;
		cancelAnimationFrame(rafId.current);
		setIsPlaying(false);
		setCurrentTimeMs(clockSec.current * 1000);
		for (const el of Object.values(elements.current)) {
			if (el instanceof HTMLVideoElement) el.pause();
		}
	}, []);

	const togglePlayPause = useCallback(() => {
		if (playingRef.current) pause();
		else play();
	}, [play, pause]);

	const seek = useCallback((timeMs: number) => {
		const wasPlaying = playingRef.current;
		if (wasPlaying) {
			playingRef.current = false;
			cancelAnimationFrame(rafId.current);
		}

		clockSec.current = Math.max(
			0,
			Math.min(timeMs / 1000, timelineRef.current.durationSeconds),
		);

		for (const el of Object.values(elements.current)) {
			if (el instanceof HTMLVideoElement && !el.paused) el.pause();
		}

		const resolved = resolveFrame(
			timelineRef.current,
			clockSec.current,
			transitionsRef.current,
		);

		if (resolved.primary) {
			const el = elements.current[resolved.primary.clip.mediaItemId];
			if (el instanceof HTMLVideoElement) {
				el.currentTime = resolved.primary.localTimeSec;
			}
		}
		if (resolved.secondary) {
			const el = elements.current[resolved.secondary.clip.mediaItemId];
			if (el instanceof HTMLVideoElement) {
				el.currentTime = resolved.secondary.localTimeSec;
			}
		}

		setCurrentTimeMs(clockSec.current * 1000);
		setIsPlaying(false);

		requestAnimationFrame(() => {
			draw();
			if (wasPlaying) {
				playingRef.current = true;
				lastRafTs.current = 0;
				lastStateTs.current = 0;
				setIsPlaying(true);
				rafId.current = requestAnimationFrame(tick);
			}
		});
	}, [draw, tick]);

	const getTimeSec = useCallback(() => clockSec.current, []);

	useEffect(() => {
		return () => {
			cancelAnimationFrame(rafId.current);
			for (const el of Object.values(elements.current)) {
				if (el instanceof HTMLVideoElement) {
					el.pause();
					el.removeAttribute("src");
					el.load();
				}
			}
		};
	}, []);

	useEffect(() => {
		if (!playingRef.current) draw();
	}, [timeline, clipTransitions, draw]);

	return {
		currentTimeMs,
		isPlaying,
		play,
		pause,
		togglePlayPause,
		seek,
		getTimeSec,
	};
}
