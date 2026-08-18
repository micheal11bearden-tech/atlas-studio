import { useCallback, useEffect, useRef } from "react";
import type { EncodeParams } from "../lib/encoding/types";
import type { EncodeQueue } from "../lib/encoding/encodeQueue";

export function useDebouncedEncode(
	scheduleEncode: (params: EncodeParams) => Promise<void>,
	queue: EncodeQueue,
	delayMs = 500,
): (params: EncodeParams) => void {
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (timerRef.current) clearTimeout(timerRef.current);
		};
	}, []);

	return useCallback(
		(params: EncodeParams) => {
			if (timerRef.current) clearTimeout(timerRef.current);

			const existing = queue.getProgress(params.mediaItemId);
			if (existing && existing.status === "encoding") {
				void queue.cancel(existing.jobId);
			}

			timerRef.current = setTimeout(() => {
				void scheduleEncode(params);
			}, delayMs);
		},
		[scheduleEncode, queue, delayMs],
	);
}
