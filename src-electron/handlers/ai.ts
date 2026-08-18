import type { IpcMain } from "electron";
import type { CreditGate } from "../ai/creditGate";
import type { AiRequest } from "../../src/lib/ai/types";
import { routeAiRequest } from "../ai/aiRouter";
import { setUserApiKey } from "../ai/openaiClient";

const activeRequests = new Map<string, AbortController>();

export function register(ipcMain: IpcMain, creditGate: CreditGate): void {
	ipcMain.handle("ai_request", async (
		_event,
		args: AiRequest & { requestId?: string },
	) => {
		const requestId = args.requestId ?? crypto.randomUUID();
		const abort = new AbortController();
		activeRequests.set(requestId, abort);

		try {
			const response = await creditGate.execute(args, routeAiRequest);
			return response;
		} finally {
			activeRequests.delete(requestId);
		}
	});

	ipcMain.handle("ai_cancel", (
		_event,
		args: { requestId: string },
	) => {
		const controller = activeRequests.get(args.requestId);
		if (controller) {
			controller.abort();
			activeRequests.delete(args.requestId);
		}
	});

	ipcMain.handle("ai_set_api_key", (
		_event,
		args: { key: string },
	) => {
		setUserApiKey(args.key);
	});
}
