export type AiModule = "beat-lab" | "video-studio" | "image-lab" | "sound-lab" | "general";

export interface AiRequest {
	module: AiModule;
	action: string;
	context: Record<string, unknown>;
	prompt: string;
	estimatedCredits: number;
}

export interface AiResponse {
	success: boolean;
	data: unknown;
	creditsConsumed: number;
	error: string | null;
}

export const AI_CREDIT_COSTS: Record<string, number> = {
	"beat-lab:generate_pattern": 2,
	"beat-lab:generate_melody": 1,
	"beat-lab:suggest_chords": 1,
	"beat-lab:generate_arrangement": 3,
	"beat-lab:remix_section": 2,
	"video-studio:ai_assembly": 5,
	"video-studio:generate_captions": 0,
	"video-studio:suggest_transitions": 1,
	"image-lab:generate_image": 4,
	"image-lab:edit_image": 3,
	"image-lab:suggest_text": 1,
	"sound-lab:find_sfx": 1,
	"sound-lab:clean_audio": 2,
	"sound-lab:ai_suggestions": 1,
	"general:project_starter": 2,
};
