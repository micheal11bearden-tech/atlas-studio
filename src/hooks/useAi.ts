import { useState, useCallback, useRef } from "react";
import { sendAiRequest, cancelAiRequest } from "../lib/ai/bridge";
import type { AiRequest, AiResponse } from "../lib/ai/types";

export function useAi() {
	const [isLoading, setIsLoading] = useState(false);
	const [lastError, setLastError] = useState<string | null>(null);
	const requestIdRef = useRef<string | null>(null);

	const request = useCallback(async (req: AiRequest): Promise<AiResponse> => {
		const requestId = crypto.randomUUID();
		requestIdRef.current = requestId;
		setIsLoading(true);
		setLastError(null);

		try {
			const response = await sendAiRequest(req, requestId);
			if (!response.success && response.error) {
				setLastError(response.error);
			}
			return response;
		} catch (err) {
			const message = err instanceof Error ? err.message : "AI request failed";
			setLastError(message);
			return { success: false, data: null, creditsConsumed: 0, error: message };
		} finally {
			setIsLoading(false);
			requestIdRef.current = null;
		}
	}, []);

	const cancel = useCallback(() => {
		if (requestIdRef.current) {
			cancelAiRequest(requestIdRef.current);
			requestIdRef.current = null;
			setIsLoading(false);
		}
	}, []);

	const clearError = useCallback(() => {
		setLastError(null);
	}, []);

	return { request, isLoading, cancel, lastError, clearError };
}
