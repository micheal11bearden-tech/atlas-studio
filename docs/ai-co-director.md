# AI Co-Director

The AI co-director is ATLAS Studio's built-in assistant that helps you create music, video, graphics, and audio using AI-powered actions. It is available in every module through the **prompt bar** at the bottom of the screen.

---

## How It Works

1. **Open the prompt bar** in any module (it appears at the bottom of the workspace).
2. **Type a natural-language prompt** describing what you want the AI to do.
3. **Press Enter** to submit. The AI processes your request and returns a result.
4. **Credits are deducted** from your balance based on the action type. If the action fails, credits are refunded automatically.

The AI uses **GPT-4.1** via the OpenAI API for structured generation tasks, and **DALL-E 3** for image generation.

---

## AI Actions by Module

### Beat Lab

| Action | What It Does | Credit Cost |
|--------|-------------|-------------|
| Generate Pattern | Creates a new drum pattern for the current kit and step count | 2 credits |
| Generate Melody | Writes a melodic sequence for piano roll tracks (8-15) | 1 credit |
| Suggest Chords | Recommends a chord progression matching the current key and tempo | 1 credit |
| Generate Arrangement | Builds a full song structure (intro, verse, chorus, etc.) from existing patterns | 3 credits |
| Remix Section | Reworks a selected section with variation while preserving the feel | 2 credits |

**Example prompts:**
- "Make a trap hi-hat pattern with rolls on beats 3 and 4"
- "Write a minor key melody over 32 steps"
- "Arrange my patterns into a full song with an intro, two verses, and a drop"

### Video Studio

| Action | What It Does | Credit Cost |
|--------|-------------|-------------|
| AI Assembly | Automatically arranges imported clips into a coherent edit based on a style prompt | 5 credits |
| Generate Captions | Transcribes audio and generates subtitle tracks (SRT/VTT/ASS) | Free |
| Suggest Transitions | Recommends transition types and placements between clips | 1 credit |

**Example prompts:**
- "Assemble these clips into a fast-paced travel vlog"
- "Generate captions for the full timeline"
- "Suggest smooth transitions between scenes"

### Image Lab

| Action | What It Does | Credit Cost |
|--------|-------------|-------------|
| Generate Image | Creates an image from a text description using DALL-E 3 | 4 credits |
| Edit Image | Modifies an existing image based on instructions | 3 credits |
| Suggest Text | Generates caption or headline text for the current design | 1 credit |

**Example prompts:**
- "Generate a neon cityscape background for a YouTube thumbnail"
- "Edit this image to have a warmer color palette"
- "Suggest a catchy headline for an announcement post"

### Sound Lab

| Action | What It Does | Credit Cost |
|--------|-------------|-------------|
| Find SFX | Searches and recommends sound effects matching a description | 1 credit |
| Clean Audio | Removes noise, normalizes levels, or enhances clarity of an audio clip | 2 credits |
| AI Suggestions | Provides creative ideas for sound design or next steps | 1 credit |

**Example prompts:**
- "Find a deep sub bass hit"
- "Clean up the background noise in this recording"
- "Suggest layering ideas for this synth pad"

### General

| Action | What It Does | Credit Cost |
|--------|-------------|-------------|
| Project Starter | Generates a starter project with templates and suggested workflows | 2 credits |

---

## Credit Cost Reference

| Action Key | Credits |
|-----------|---------|
| `beat-lab:generate_pattern` | 2 |
| `beat-lab:generate_melody` | 1 |
| `beat-lab:suggest_chords` | 1 |
| `beat-lab:generate_arrangement` | 3 |
| `beat-lab:remix_section` | 2 |
| `video-studio:ai_assembly` | 5 |
| `video-studio:generate_captions` | 0 (free) |
| `video-studio:suggest_transitions` | 1 |
| `image-lab:generate_image` | 4 |
| `image-lab:edit_image` | 3 |
| `image-lab:suggest_text` | 1 |
| `sound-lab:find_sfx` | 1 |
| `sound-lab:clean_audio` | 2 |
| `sound-lab:ai_suggestions` | 1 |
| `general:project_starter` | 2 |

---

## Error Handling

- **Insufficient credits:** The action is blocked before sending. A message appears asking you to purchase more credits or redeem a code.
- **AI failure:** If the API call fails (network error, timeout, or invalid response), your credits are automatically refunded and an error message is displayed.
- **Rate limiting:** If you hit API rate limits, wait a moment and try again. No credits are deducted for failed requests.

---

## Tips

- Caption generation in Video Studio is free -- use it as much as you need.
- Start with cheaper actions (melody, chord suggestions at 1 credit) to experiment before committing to expensive ones (arrangement at 3 credits, AI assembly at 5 credits).
- Check your credit balance in the sidebar badge or the Credits screen before starting a session.
