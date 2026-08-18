import { useState, useCallback } from "react";
import {
	EFFECT_TYPES,
	type EffectType,
	type EffectConfig,
	defaultParams,
	clampParams,
} from "../lib/audio/effects";
import { setTrackEffects, updateTrackEffect } from "../lib/audio/engine";

const TRACK_COUNT = 16;

function emptyChains(): EffectConfig[][] {
	return Array.from({ length: TRACK_COUNT }, () => []);
}

export function useEffectsChain() {
	const [chains, setChains] = useState<EffectConfig[][]>(emptyChains);
	const [selectedTrack, setSelectedTrack] = useState<number | null>(null);

	const addEffect = useCallback((track: number, type: EffectType) => {
		const newConfig: EffectConfig = {
			type,
			enabled: true,
			params: defaultParams(type),
		};
		setChains((prev) => {
			const next = [...prev];
			next[track] = [...next[track], newConfig];
			setTrackEffects(track, next[track]);
			return next;
		});
	}, []);

	const removeEffect = useCallback((track: number, index: number) => {
		setChains((prev) => {
			const next = [...prev];
			const chain = [...next[track]];
			chain.splice(index, 1);
			next[track] = chain;
			setTrackEffects(track, chain);
			return next;
		});
	}, []);

	const toggleEffect = useCallback((track: number, index: number) => {
		setChains((prev) => {
			const next = [...prev];
			const chain = [...next[track]];
			chain[index] = { ...chain[index], enabled: !chain[index].enabled };
			next[track] = chain;
			setTrackEffects(track, chain);
			return next;
		});
	}, []);

	const setParam = useCallback(
		(track: number, index: number, param: string, value: number) => {
			setChains((prev) => {
				const next = [...prev];
				const chain = [...next[track]];
				const config = chain[index];
				if (!config) return prev;
				const updatedParams = clampParams(config.type, {
					...config.params,
					[param]: value,
				});
				chain[index] = { ...config, params: updatedParams };
				next[track] = chain;
				updateTrackEffect(track, index, updatedParams);
				return next;
			});
		},
		[],
	);

	return {
		chains,
		selectedTrack,
		setSelectedTrack,
		addEffect,
		removeEffect,
		toggleEffect,
		setParam,
		effectTypes: EFFECT_TYPES,
	};
}
