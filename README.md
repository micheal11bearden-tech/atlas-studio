# ATLAS Studio

A cross-platform desktop creative suite that combines a **video editor** and a **beat-production studio (DAW)** in one app, with an AI co-director that helps assemble edits and build beats. Built with Electron, React, and TypeScript.

![ATLAS Studio](docs/screenshots/home.png)

## Highlights

- **Video Studio** — media pool, multi-clip timeline, transitions, and encode-to-WebM export.
- **Beat Lab (DAW)** — a synth engine, sample library, step sequencer, piano roll, a chain of audio effects, and MIDI export.
- **AI co-director** — natural-language assistance that performs real actions in the app (assembling a rough cut, building a beat, adjusting a pattern) rather than just chatting.
- **Local-first** — projects, assets, samples, and credits persist in a local SQLite database (WAL mode); nothing is required in the cloud.

![Beat Lab](docs/screenshots/beatlab.png)

## AI features via API keys

The AI capabilities are powered by external model APIs, and **you supply your own keys** — they're entered in the app's Settings screen and stored locally, never bundled with the app or committed to this repo.

- **OpenAI (GPT-4.1 / 4.1-mini / 4.1-nano)** — drives the AI co-director. The model is selectable in Settings so you can trade quality for cost/speed. Requests use **structured output**, so the model returns typed actions the app executes directly (e.g. "build a trap beat at 140 BPM" → concrete pattern/instrument changes), not freeform text.
- **ElevenLabs (optional)** — voice/audio generation, keyed the same way.
- **No key, no problem** — the editor and DAW are fully usable without any API key; the AI layer simply stays dormant until you add one.

Because keys are user-provided and read at runtime, the app ships with **zero embedded credentials**.

![Piano roll](docs/screenshots/piano-roll.png)

## Tech stack

- **Shell:** Electron + electron-vite (main / preload / renderer split)
- **UI:** React, TypeScript, Vite
- **Audio:** Web Audio synth engine, sample playback, a real-time effects chain, MIDI export
- **Video:** timeline model with WebM encode/export
- **Persistence:** SQLite (better-sqlite3), WAL mode
- **AI:** OpenAI + ElevenLabs via user-supplied API keys, structured/tool-style output
- **Quality:** Vitest test suite and a CI workflow

## Project layout

```
src/            React renderer — screens, components, and the app's feature logic
  lib/ai/          AI bridge (sends structured requests to the model APIs)
  lib/settings/    settings + API-key management (keys stored locally)
  screens/         Video Studio, Beat Lab, Settings, Home
src-electron/   Electron main + preload — windowing, filesystem, SQLite, encode
docs/           design notes and screenshots
tests/          Vitest unit tests
```

## Running it

```bash
npm install
npm run dev        # launches the Electron app via electron-vite
npm run test:run   # run the test suite
```

## Notes

This repository contains the **application source only**. Bundled media — the sample library, soundfonts, and demo/upload videos used during development — are omitted to keep the repo lightweight and to avoid redistributing third-party sample content. Add your own samples and (optionally) your own API keys to run the full experience.

Built as a personal project exploring how a single desktop app can bring video editing, music production, and AI-assisted authoring together.
