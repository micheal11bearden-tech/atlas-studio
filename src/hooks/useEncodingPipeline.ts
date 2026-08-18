import { useCallback, useSyncExternalStore } from "react";
import { useEncodingQueue } from "../context/EncodingContext";
import type { EncodeParams, EncodeProgress, MediaItemId } from "../lib/encoding/types";

interface UseEncodingPipelineResult {
	scheduleEncode: (params: EncodeParams) => Promise<void>;
	getProgress: (mediaItemId: MediaItemId) => EncodeProgress | undefined;
	subscribe: (callback: (progress: EncodeProgress) => void) => () => void;
}

export function useEncodingPipeline(): UseEncodingPipelineResult {
	const queue = useEncodingQueue();

	const scheduleEncode = useCallback(
		async (params: EncodeParams) => {
			await queue.enqueue(params);
		},
		[queue],
	);

	const getProgress = useCallback(
		(mediaItemId: MediaItemId) => queue.getProgress(mediaItemId),
		[queue],
	);

	const subscribe = useCallback(
		(callback: (progress: EncodeProgress) => void) => queue.addListener(callback),
		[queue],
	);

	return { scheduleEncode, getProgress, subscribe };
}

export function useEncodingProgress(mediaItemId: MediaItemId): EncodeProgress | undefined {
	const queue = useEncodingQueue();

	const subscribe = useCallback(
		(onStoreChange: () => void) => {
			return queue.addListener((progress) => {
				if (progress.mediaItemId === mediaItemId) {
					onStoreChange();
				}
			});
		},
		[queue, mediaItemId],
	);

	const getSnapshot = useCallback(
		() => queue.getProgress(mediaItemId),
		[queue, mediaItemId],
	);

	return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
