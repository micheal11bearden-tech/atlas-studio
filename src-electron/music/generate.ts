import { SettingsStore } from "../settings/store";

export interface GenerateRequest {
	prompt: string;
	mood: string;
	durationSeconds: number;
	bpm: number;
}

export async function generateMusic(
	request: GenerateRequest,
	settings: SettingsStore,
): Promise<Buffer> {
	const { elevenlabsApiKey } = settings.getAll();
	if (!elevenlabsApiKey) {
		throw new Error("ElevenLabs API key is not configured. Set it in Settings.");
	}

	const fullPrompt = request.mood
		? `${request.mood} music: ${request.prompt}, ${request.bpm} BPM`
		: `${request.prompt}, ${request.bpm} BPM`;

	const response = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
		method: "POST",
		headers: {
			"xi-api-key": elevenlabsApiKey,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			text: fullPrompt,
			duration_seconds: request.durationSeconds,
		}),
	});

	if (!response.ok) {
		const body = await response.text().catch(() => "");
		throw new Error(`ElevenLabs API error (${response.status}): ${body}`);
	}

	const arrayBuffer = await response.arrayBuffer();
	return Buffer.from(arrayBuffer);
}
