import OpenAI from "openai";

let client: OpenAI | null = null;
let userApiKey: string | null = null;

const HELLEBRAND_KEY = process.env["ATLAS_OPENAI_KEY"] ?? "";

function resolveApiKey(): string {
	const key = userApiKey || HELLEBRAND_KEY;
	if (!key) throw new Error("No OpenAI API key configured");
	return key;
}

export function getOpenAiClient(): OpenAI {
	const key = resolveApiKey();
	if (!client || client.apiKey !== key) {
		client = new OpenAI({ apiKey: key });
	}
	return client;
}

export function setUserApiKey(key: string): void {
	userApiKey = key || null;
	client = null;
}

export function hasApiKey(): boolean {
	return !!(userApiKey || HELLEBRAND_KEY);
}
