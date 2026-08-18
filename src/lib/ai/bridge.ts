import { isElectron } from "../encoding/rustBridge";
import type { AiRequest, AiResponse } from "./types";

export async function sendAiRequest(request: AiRequest, requestId?: string): Promise<AiResponse> {
	if (!isElectron()) {
		return { success: false, data: null, creditsConsumed: 0, error: "AI requires the desktop app" };
	}
	return window.atlas.invoke("ai_request", { ...request, requestId }) as Promise<AiResponse>;
}

export async function cancelAiRequest(requestId: string): Promise<void> {
	if (!isElectron()) return;
	await window.atlas.invoke("ai_cancel", { requestId });
}

export async function setApiKey(key: string): Promise<void> {
	if (!isElectron()) return;
	await window.atlas.invoke("ai_set_api_key", { key });
}
