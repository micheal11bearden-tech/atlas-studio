import { useRef, useEffect, useState, useCallback } from "react";
import type { AudioEngine, MeterLevels } from "../lib/audio/audioEngine";

export interface MeterSnapshot {
	tracks: Map<string, MeterLevels>;
	master: MeterLevels;
}

const EMPTY_SNAPSHOT: MeterSnapshot = {
	tracks: new Map(),
	master: { peak: 0, rms: 0 },
};

export function usePeakMeters(getEngine: () => AudioEngine | null, active: boolean) {
	const [snapshot, setSnapshot] = useState<MeterSnapshot>(EMPTY_SNAPSHOT);
	const rafRef = useRef<number>(0);
	const activeRef = useRef(active);
	activeRef.current = active;

	const poll = useCallback(() => {
		if (!activeRef.current) {
			setSnapshot(EMPTY_SNAPSHOT);
			return;
		}
		const engine = getEngine();
		if (!engine) {
			rafRef.current = requestAnimationFrame(poll);
			return;
		}
		setSnapshot({
			tracks: engine.getAllMeters(),
			master: engine.getMasterMeter(),
		});
		rafRef.current = requestAnimationFrame(poll);
	}, [getEngine]);

	useEffect(() => {
		if (active) {
			rafRef.current = requestAnimationFrame(poll);
		}
		return () => {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
		};
	}, [active, poll]);

	return snapshot;
}
