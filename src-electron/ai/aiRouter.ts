import type { AiRequest } from "../../src/lib/ai/types";
import { getOpenAiClient, hasApiKey } from "./openaiClient";

type AiHandler = (request: AiRequest) => Promise<unknown>;

const handlers = new Map<string, AiHandler>();

export function registerAiHandler(moduleAction: string, handler: AiHandler): void {
	handlers.set(moduleAction, handler);
}

export async function routeAiRequest(request: AiRequest): Promise<unknown> {
	if (!hasApiKey()) {
		throw new Error("No API key configured. Add one in Settings or contact support.");
	}

	const key = `${request.module}:${request.action}`;
	const handler = handlers.get(key);

	if (handler) {
		return handler(request);
	}

	throw new Error(`No AI handler registered for ${key}`);
}

export function getRegisteredActions(): string[] {
	return [...handlers.keys()];
}
