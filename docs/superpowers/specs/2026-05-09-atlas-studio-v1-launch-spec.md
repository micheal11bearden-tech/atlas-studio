# Build Prompt: Atlas Studio v1.0

**Owner:** Hellebrand Technologies LLC
**Audience:** AI coding assistants and developers building Atlas Studio
**License model:** Freemium consumer app — free manual tools, credit-based AI features

---

## 1. Product Overview

Atlas Studio is an Electron desktop application for content creation. It is an all-in-one creative platform where users produce music, edit video, create images, and work with audio — all with an AI co-director woven into every tool. The AI is not a separate feature or page; it is integrated into every module so that anything the user can do manually, the AI can also do (or assist with). The user always retains full editorial control over AI output.

**Target audience:** Intermediate creators who have used tools like FL Studio, Premiere, CapCut, or Canva. They know the workflows — Atlas Studio gives them a faster, AI-assisted version in one unified app.

**Monetization:** Freemium with credit-based AI billing. All manual creation tools are free and unlimited. AI co-director features consume credits. Users purchase credits via subscription tiers or one-time credit packs.

**Distribution:** Electron desktop app (Windows first, macOS follow-up). Mobile companion app is out of scope for v1.

**Pages (5 core + 2 account):**

| Page | Purpose | AI Integration |
|---|---|---|
| Home | Dashboard — projects, recent work, content feed, quick actions, sharing | AI suggests templates, generates project starters |
| Beat Lab | Full music production — sequencer, piano roll, synth engine, samples, effects, arrangement | AI generates patterns, chords, melodies, bass lines, arrangements — all editable |
| Video Studio | Video editing — full multi-track timeline, cuts, transitions, overlays, text, beat sync + AI video assembly | AI assembles videos from clips/images/prompts, suggests cuts, generates transitions |
| Image Lab | Still image editing — templates, text overlays, stickers, filters, crop/resize + AI image generation | AI generates/edits images, suggests layouts, adds text, creates memes |
| Sound Lab | Audio toolkit — SFX browser, voiceover recording, clip editing, effects + AI audio generation | AI generates SFX from descriptions, cleans voiceovers, suggests audio |
| Subscriptions | Plans, billing, credit balance, purchase history | — |
| Settings | App preferences, theme, audio devices, AI model config, storage management | — |

**Architecture:**
- **Project-based + asset library.** Projects group related work (a beat + its video + a thumbnail). Assets flow freely between modules regardless of project. Projects are organizational, not walls.
- Every module produces assets (audio files, video files, images). Any module can import assets from any other module or from the shared asset library.

---

## 2. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Runtime | Electron | 41.x |
| Build | electron-vite | 5.x |
| Language | TypeScript | 5.8+ |
| UI Framework | React | 19.x |
| Routing | react-router-dom | 7.x |
| Styling | Tailwind CSS | 4.x |
| State | React hooks + Context (no Redux) | — |
| Audio Engine | Web Audio API (AudioContext, OfflineAudioContext) | — |
| Video Playback | HTML5 `<video>` + `<canvas>` compositing | — |
| Image Processing | HTML5 `<canvas>` + OffscreenCanvas | — |
| Video Encoding | FFmpeg (spawned from Electron main process) | — |
| AI Backend | OpenAI API (gpt-4o / gpt-4.1 for generation, whisper for transcription) | — |
| Testing | Vitest + happy-dom | 4.x |
| Coverage | @vitest/coverage-v8 | — |
| Package Manager | npm | — |
| Bundler | Vite | 6.x |

### Allowed npm packages (current)
```
react, react-dom, react-router-dom, which, nanoid
tailwindcss, @tailwindcss/vite
electron, electron-builder, electron-vite
@vitejs/plugin-react
vitest, @vitest/coverage-v8, happy-dom
typescript
```

### Packages to add for v1
```
openai                       — OpenAI API client for AI co-director
better-sqlite3               — Local database for projects, assets, credits (Electron main process)
uuid                         — Asset and project ID generation
tone                         — Advanced audio synthesis (subtractive synth engine)
```
Do not introduce additional packages without writing a brief justification in the PR description.

### Code conventions
- **Tabs for indentation** in all files, no exceptions
- No comments unless the WHY is non-obvious
- No Redux — state lives in React hooks + Context
- Single-responsibility files — group by feature, name by purpose
- Prefer editing existing files over creating new ones

---

## 3. What Already Exists

The following code is already built on the `feat/beatlab-overhaul` branch. The spec must NOT recreate these — it builds on top of them. Current codebase: ~20,325 lines of TypeScript (renderer) + ~3,046 lines (Electron main process).

### 3.1 App Shell (complete)
| File | Lines | Purpose |
|---|---|---|
| `src/App.tsx` | 34 | Router with Sidebar + page routes |
| `src/components/Sidebar.tsx` | 135 | Collapsible nav sidebar with sections: Workspace, Advanced, Account |
| `src/theme/tokens.ts` | 68 | Dark + light theme color tokens |
| `src/hooks/useTheme.ts` | — | Theme switching hook |
| `src/hooks/useSettings.ts` | — | App settings hook |
| `src/lib/settings/bridge.ts` | — | IPC bridge to Electron settings store |

### 3.2 Beat Lab (partially complete — sequencer + piano roll done, synth engine + AI not started)
**Screens:**
| File | Lines | Purpose |
|---|---|---|
| `src/screens/BeatLabScreen.tsx` | 404 | Main Beat Lab layout — zone-based with ResizableSplit, BottomDock, CenterView |

**Components (17 files):**
| File | Lines | Purpose |
|---|---|---|
| `src/components/beatlab/StepSequencer.tsx` | — | 16-track step grid (16/32/64 steps) |
| `src/components/beatlab/PianoRoll.tsx` | 517 | Full canvas piano roll — draw/select modes, velocity lane, scale tinting, playhead |
| `src/components/beatlab/PadGrid.tsx` | — | 16 trigger pads with keyboard mapping, drag-drop sample loading |
| `src/components/beatlab/TrackStrip.tsx` | — | Per-track mixer: volume, pan, mute, solo |
| `src/components/beatlab/PatternBank.tsx` | — | Pattern add/duplicate/delete/rename/presets |
| `src/components/beatlab/EffectChainPanel.tsx` | — | Modular FX chain: IN → [modules] → OUT with SVG bezier cables |
| `src/components/beatlab/EffectModule.tsx` | — | Individual effect module with per-param knobs |
| `src/components/beatlab/Knob.tsx` | — | SVG rotary knob (270-degree arc, pointer drag, double-click reset) |
| `src/components/beatlab/NoteSelector.tsx` | 142 | Per-step pitch picker (12-column x 5-octave grid) |
| `src/components/beatlab/ArrangementView.tsx` | — | Basic pattern block chaining timeline |
| `src/components/beatlab/ExportDialog.tsx` | — | WAV export with progress bar |
| `src/components/beatlab/ResizableSplit.tsx` | 127 | Custom draggable panel divider |
| `src/components/beatlab/BottomDock.tsx` | — | Tabbed bottom panels (FX, Arrangement) |
| `src/components/beatlab/CenterView.tsx` | — | Step sequencer / piano roll switcher |
| `src/components/beatlab/ScaleSelector.tsx` | 37 | Scale preset dropdown |
| `src/components/beatlab/ChordHelper.tsx` | — | Diatonic chord preview buttons |
| `src/components/beatlab/VelocityLane.tsx` | 79 | Velocity bar editor below piano roll |

**Hooks:**
| File | Purpose |
|---|---|
| `src/hooks/useBeatLab.ts` | Core Beat Lab state — tracks, patterns, BPM, swing, playback, undo/redo |
| `src/hooks/usePianoRoll.ts` | Piano roll state — note CRUD, selection, clipboard, undo/redo |
| `src/hooks/useScale.ts` | Scale state — 15 presets, key, in-key check |
| `src/hooks/useEffectsChain.ts` | Per-track effect chain state |
| `src/hooks/useArrangement.ts` | Pattern arrangement state |

**Audio Engine:**
| File | Lines | Purpose |
|---|---|---|
| `src/lib/audio/engine.ts` | — | Web Audio engine — AudioContext, scheduling, playback control |
| `src/lib/audio/sequencer.ts` | — | Step sequencer scheduler with tick-based melodic playback |
| `src/lib/audio/drumSynth.ts` | — | 5 synth drum kits (808, Trap, Lo-Fi, Acoustic, Electronic) — 16 sounds per kit |
| `src/lib/audio/effects.ts` | — | 5 effect types (filter, delay, reverb, distortion, compressor) with Web Audio nodes |
| `src/lib/audio/notes.ts` | — | MIDI note utilities (noteToFreq, freqToNote, noteName) |
| `src/lib/audio/scales.ts` | — | 15 scale presets, in-key check, diatonic chord generation |
| `src/lib/audio/ticks.ts` | — | PPQ, snap, tick/beat/step conversion |
| `src/lib/audio/sampleBank.ts` | — | Drag-drop sample loading (.wav/.mp3/.ogg/.flac/.m4a) |
| `src/lib/audio/offlineRender.ts` | — | OfflineAudioContext rendering to WAV (16-bit PCM) |

**Beat Lab Lib:**
| File | Purpose |
|---|---|
| `src/lib/beatlab/pianoRollRenderer.ts` | Canvas renderer — grid, notes, scale tint, playhead |
| `src/lib/beatlab/trackColors.ts` | Unified hex track colors for sequencer, pads, mixer |

### 3.3 Video Editor (partially complete — timeline + compositing done, AI assembly not started)
**Screen:**
| File | Lines | Purpose |
|---|---|---|
| `src/screens/EditorScreen.tsx` | 624 | Full editor layout — media pool, timeline, preview, inspector panels |

**Components:**
| File | Purpose |
|---|---|
| `src/components/MediaPool.tsx` | Media import/browse panel |
| `src/components/TimelinePreview.tsx` | Canvas-based video preview |
| `src/components/TransitionPreview.tsx` | Transition effect preview |
| `src/components/ClipProgressBadge.tsx` | Encoding progress indicator |
| `src/components/CaptionOverlay.tsx` | Caption/subtitle overlay renderer |
| `src/components/timeline/TimelinePanel.tsx` | Main timeline container |
| `src/components/timeline/TimelineClipBlock.tsx` | Individual clip on timeline |
| `src/components/timeline/TimelineRuler.tsx` | Time ruler |
| `src/components/timeline/TimelinePlayhead.tsx` | Playhead scrubber |
| `src/components/timeline/TimelineTransitionGap.tsx` | Transition gap between clips |
| `src/components/timeline/timelineLayout.ts` | Timeline layout calculations |
| `src/components/inspector/EffectsPanel.tsx` | Per-clip effects inspector |
| `src/components/inspector/TrimPanel.tsx` | Clip trim controls |
| `src/components/inspector/ImageDurationPanel.tsx` | Still image duration control |
| `src/components/inspector/CaptionStylePanel.tsx` | Caption styling inspector |
| `src/components/inspector/CaptionEntryPanel.tsx` | Caption text entry |
| `src/components/inspector/TransitionPanel.tsx` | Transition type/duration controls |
| `src/components/inspector/LoopPanel.tsx` | Clip loop controls |
| `src/components/inspector/SpeedRampPanel.tsx` | Speed ramp/slow-mo controls |
| `src/components/inspector/ExportSettingsPanel.tsx` | Export format/quality settings |

**Hooks:**
| File | Purpose |
|---|---|
| `src/hooks/useEditorState.ts` | Editor state with undo/redo — clips, transitions, selection |
| `src/hooks/useTimelinePlayback.ts` | Playback engine for timeline preview |
| `src/hooks/useKeyboardShortcuts.ts` | Editor keyboard shortcut bindings |
| `src/hooks/useExport.ts` | Export workflow state |
| `src/hooks/useEncodingPipeline.ts` | Segment-based encoding pipeline |
| `src/hooks/useDebouncedEncode.ts` | Debounced re-encode on edit |
| `src/hooks/useCaptions.ts` | Caption/subtitle state |

**Editor Lib:**
| File | Purpose |
|---|---|
| `src/lib/editor/types.ts` | Timeline, clip, transition types |
| `src/lib/editor/bridge.ts` | IPC bridge for project save/load |
| `src/lib/editor/clipResolver.ts` | Clip-at-time resolution |
| `src/lib/editor/compositor.ts` | Canvas compositing engine |
| `src/lib/editor/audioMixer.ts` | Multi-track audio mixing |
| `src/lib/editor/transitions.ts` | Transition effect definitions |
| `src/lib/editor/transitionExprs.ts` | Expression-based transition system |
| `src/lib/editor/exprCompiler.ts` | Expression compiler for transitions |
| `src/lib/editor/easings.ts` | Easing functions |
| `src/lib/editor/timecode.ts` | Timecode utilities |
| `src/lib/editor/clipOperations.ts` | Clip split, trim, reorder operations |
| `src/lib/editor/buildVideoTimeline.ts` | Build encoding timeline from editor state |

**Encoding (Electron main process):**
| File | Purpose |
|---|---|
| `src-electron/encoding/ffmpeg.ts` | FFmpeg spawn, probe, encode |
| `src-electron/encoding/segment.ts` | Segment identity + cache key |
| `src-electron/encoding/progress.ts` | Encoding progress tracking |
| `src-electron/encoding/hardware.ts` | Hardware encoder detection (NVENC, QSV, AMF) |
| `src-electron/encoding/cache.ts` | Segment cache manager |
| `src-electron/encoding/queue.ts` | Encoding job queue |
| `src-electron/encoding/worker.ts` | Background encoding worker |
| `src-electron/export/muxer.ts` | Final export muxing with transitions |
| `src/lib/encoding/types.ts` | Shared encoding types |
| `src/lib/encoding/rustBridge.ts` | IPC bridge to encoding pipeline |
| `src/lib/encoding/encodeQueue.ts` | Renderer-side queue management |
| `src/lib/encoding/exportMux.ts` | Export mux bridge |
| `src/lib/encoding/segmentKey.ts` | Segment key generation |
| `src/context/EncodingContext.tsx` | React context for encoding state |

### 3.4 Audio Screen / Sonic Lab (basic — AI music generation via ElevenLabs, file import)
| File | Lines | Purpose |
|---|---|---|
| `src/screens/AudioScreen.tsx` | 280 | Mood/prompt-based music generation, file import, library browse |
| `src/hooks/useSonicLab.ts` | — | Music generation + library state |
| `src-electron/music/library.ts` | — | Music library file storage |
| `src-electron/music/generate.ts` | — | ElevenLabs music generation bridge |
| `src/lib/music/bridge.ts` | — | IPC bridge for music operations |

### 3.5 Video Spot (basic — webcam recording with teleprompter)
| File | Lines | Purpose |
|---|---|---|
| `src/screens/VideoSpotScreen.tsx` | 430 | Camera recording with teleprompter overlay |
| `src/hooks/useVideoSpot.ts` | — | Recording state + media devices |
| `src-electron/videospot/recordings.ts` | — | Recordings file storage |
| `src/lib/videospot/bridge.ts` | — | IPC bridge |

### 3.6 Splice Lab (complete — multitrack audio editor)
| File | Lines | Purpose |
|---|---|---|
| `src/screens/SpliceLabScreen.tsx` | 270 | Multitrack audio editor layout |
| `src/hooks/useSpliceLab.ts` | — | Splice Lab state — tracks, clips, effects |
| `src/components/splice/TransportBar.tsx` | — | Play/stop/record transport |
| `src/components/splice/TrackHeader.tsx` | — | Track name, volume, pan, mute, solo |
| `src/components/splice/TrackLane.tsx` | — | Waveform display + clip blocks |
| `src/components/splice/WaveformCanvas.tsx` | — | Canvas waveform renderer |
| `src/components/splice/Timeline.tsx` | — | Time ruler + playhead |
| `src/components/splice/Toolbar.tsx` | — | Tool selector (select, cut, etc.) |
| `src/components/splice/TrackEffectsPanel.tsx` | — | Per-track effects |
| `src/components/splice/ProjectPicker.tsx` | — | Project open/save |
| `src/components/splice/ImportMenu.tsx` | — | Audio file import |
| `src/lib/splice/types.ts` | — | Splice data types |
| `src/lib/splice/bridge.ts` | — | IPC bridge |
| `src/lib/splice/playbackEngine.ts` | — | Web Audio playback engine |
| `src/lib/splice/waveformRenderer.ts` | — | Waveform peak renderer |
| `src/lib/splice/peaksExtractor.ts` | — | Audio peak extraction |
| `src/lib/splice/bufferCache.ts` | — | Audio buffer cache |
| `src/lib/splice/impulseResponses.ts` | — | Reverb impulse responses |
| `src/lib/splice/editOperations.ts` | — | Cut, trim, move, split |
| `src/lib/splice/exportMix.ts` | — | Export mixdown |
| `src/lib/splice/bounceBeatLab.ts` | — | Bounce Beat Lab output to Splice Lab |
| `src-electron/splice/fileIO.ts` | — | Splice project file I/O |

### 3.7 Captions System (complete)
| File | Purpose |
|---|---|
| `src/lib/captions/types.ts` | Caption entry types |
| `src/lib/captions/bridge.ts` | IPC bridge |
| `src-electron/captions/subtitleParser.ts` | SRT/VTT parser |
| `src-electron/captions/assGenerator.ts` | ASS subtitle file generator |
| `src-electron/captions/transcribe.ts` | Whisper transcription |

### 3.8 Electron Main Process
| File | Purpose |
|---|---|
| `src-electron/main.ts` | App entry — window, IPC handlers, protocol, stores |
| `src-electron/preload.ts` | Context bridge (atlas.invoke, atlas.on) |
| `src-electron/error.ts` | Error handling |
| `src-electron/settings/store.ts` | JSON settings persistence |
| `src-electron/editor/projectStore.ts` | Editor project save/load |

### 3.9 Other Existing Screens
| File | Lines | Purpose |
|---|---|---|
| `src/screens/HomeScreen.tsx` | 341 | Home dashboard (being reworked — uncommitted changes) |
| `src/screens/SettingsScreen.tsx` | 165 | App settings |
| `src/screens/SubscriptionScreen.tsx` | 63 | Placeholder subscription page |

---

## 4. Page Mapping: Current → v1 Target

The existing codebase has pages that map to the v1 target with some renaming and consolidation:

| v1 Target Page | Current Route | Current Screen | Action |
|---|---|---|---|
| Home | `/` | `HomeScreen` | Expand — add content feed, sharing, AI quick actions |
| Beat Lab | `/beat-lab` | `BeatLabScreen` | Expand — add synth engine, sample library, more effects, AI co-director |
| Video Studio | `/editor` | `EditorScreen` | Expand — add AI video assembly, beat sync improvements |
| Image Lab | (new) | (none) | **Build from scratch** |
| Sound Lab | `/audio` + `/splice` | `AudioScreen` + `SpliceLabScreen` | **Merge + expand** — combine Sonic Lab and Splice Lab into unified Sound Lab with SFX browser, voiceover, clip editing, AI audio generation |
| Video Spot | `/video-spot` | `VideoSpotScreen` | **Merge into Video Studio** — recording becomes a feature within Video Studio, not a separate page |
| Subscriptions | `/subscriptions` | `SubscriptionScreen` | Expand — full credit system UI |
| Settings | `/settings` | `SettingsScreen` | Expand — add AI config, audio devices, storage management |

### Sidebar Navigation (v1)
```typescript
const NAV_SECTIONS: NavSection[] = [
	{
		title: "Create",
		items: [
			{ icon: "home", label: "Home", description: "Dashboard", path: "/" },
			{ icon: "music", label: "Beat Lab", description: "Music production", path: "/beat-lab" },
			{ icon: "video", label: "Video Studio", description: "Video editing", path: "/video-studio" },
			{ icon: "image", label: "Image Lab", description: "Graphics & memes", path: "/image-lab" },
			{ icon: "audio", label: "Sound Lab", description: "Audio & SFX", path: "/sound-lab" },
		],
	},
	{
		title: "Account",
		items: [
			{ icon: "credits", label: "Credits", description: "Balance & plans", path: "/credits" },
			{ icon: "settings", label: "Settings", description: "Preferences", path: "/settings" },
		],
	},
];
```

Note: Replace emoji icons with proper SVG icons for v1. Use a consistent icon set (Lucide or Heroicons).

---

## 5. Cross-Module Architecture

### 5.1 Project & Asset System

**Projects** are containers that group related work. **Assets** are individual files (audio, video, image) that live in a shared library.

#### Project Data Model
```typescript
interface Project {
	id: string;                    // UUID
	name: string;
	description: string;
	createdAt: string;             // ISO 8601 UTC
	updatedAt: string;             // ISO 8601 UTC
	thumbnail: string | null;      // Path to auto-generated thumbnail
	tags: string[];
	assets: ProjectAssetRef[];     // References to assets used in this project
	beatLabState: string | null;   // Path to Beat Lab project JSON
	videoState: string | null;     // Path to Video Studio project JSON
	imageLabState: string | null;  // Path to Image Lab project JSON
	soundLabState: string | null;  // Path to Sound Lab project JSON
}

interface ProjectAssetRef {
	assetId: string;
	role: "source" | "export" | "intermediate";
	addedAt: string;
}
```

#### Asset Data Model
```typescript
interface Asset {
	id: string;                    // UUID
	type: "audio" | "video" | "image";
	subtype: string;               // "beat", "sfx", "voiceover", "music", "clip", "photo", "graphic", "meme", "export"
	name: string;
	filePath: string;              // Absolute path to file on disk
	fileSize: number;              // Bytes
	duration: number | null;       // Seconds (null for images)
	width: number | null;          // Pixels (null for audio)
	height: number | null;
	mimeType: string;
	metadata: AssetMetadata;
	createdAt: string;
	updatedAt: string;
	projectId: string | null;      // Null = unattached asset in library
	tags: string[];
	isFavorite: boolean;
}

interface AssetMetadata {
	bpm: number | null;
	key: string | null;
	scale: string | null;
	mood: string | null;
	sourceModule: "beat-lab" | "video-studio" | "image-lab" | "sound-lab" | "import";
	aiGenerated: boolean;
	creditsCost: number;           // Credits consumed to generate (0 for manual/imported)
}
```

#### Storage Layout (Electron main process)
```
{userData}/
  atlas-studio.db              <-- SQLite database (projects, assets, credits, settings)
  assets/
    audio/                     <-- All audio assets (beats, SFX, voiceovers, music)
    video/                     <-- All video assets (clips, exports)
    images/                    <-- All image assets (graphics, memes, thumbnails)
  projects/
    {project-id}/
      beatlab.json             <-- Beat Lab project state
      video.json               <-- Video Studio project state
      imagelab.json            <-- Image Lab project state
      soundlab.json            <-- Sound Lab project state
  temp/                        <-- Working files, cleared on app restart
  segment-cache/               <-- Video encoding cache (existing)
  logs/
```

### 5.2 Database Schema (SQLite via better-sqlite3)

All data persistence moves to SQLite. The existing JSON-file stores (SettingsStore, MusicLibrary, EditorProjectStore, SpliceProjectStore, RecordingsStore) are migrated to SQLite tables.

**Tables:**

#### projects
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | UUID |
| name | TEXT NOT NULL | |
| description | TEXT DEFAULT '' | |
| thumbnail_path | TEXT NULL | |
| tags | TEXT DEFAULT '[]' | JSON array |
| beatlab_state_path | TEXT NULL | |
| video_state_path | TEXT NULL | |
| imagelab_state_path | TEXT NULL | |
| soundlab_state_path | TEXT NULL | |
| created_at | TEXT NOT NULL | ISO 8601 UTC |
| updated_at | TEXT NOT NULL | ISO 8601 UTC |

#### assets
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | UUID |
| type | TEXT NOT NULL | 'audio', 'video', 'image' |
| subtype | TEXT NOT NULL | 'beat', 'sfx', 'voiceover', etc. |
| name | TEXT NOT NULL | |
| file_path | TEXT NOT NULL | Absolute path |
| file_size | INTEGER NOT NULL | Bytes |
| duration_ms | INTEGER NULL | Milliseconds (null for images) |
| width | INTEGER NULL | Pixels |
| height | INTEGER NULL | Pixels |
| mime_type | TEXT NOT NULL | |
| metadata_json | TEXT DEFAULT '{}' | JSON blob for AssetMetadata |
| project_id | TEXT NULL FK | |
| tags | TEXT DEFAULT '[]' | JSON array |
| is_favorite | INTEGER DEFAULT 0 | Boolean |
| created_at | TEXT NOT NULL | |
| updated_at | TEXT NOT NULL | |

#### credits
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK AUTOINCREMENT | |
| action | TEXT NOT NULL | 'purchase', 'subscription_grant', 'ai_consume', 'refund' |
| amount | REAL NOT NULL | Positive = add, negative = consume |
| balance_after | REAL NOT NULL | Running balance |
| description | TEXT NOT NULL | Human-readable description |
| module | TEXT NULL | 'beat-lab', 'video-studio', 'image-lab', 'sound-lab' |
| ai_action | TEXT NULL | Specific AI action that consumed credits |
| created_at | TEXT NOT NULL | |

#### credit_balance
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | Always row 1 |
| balance | REAL NOT NULL DEFAULT 0 | Current credit balance |
| tier | TEXT DEFAULT 'free' | 'free', 'starter', 'creator', 'studio' |
| tier_started_at | TEXT NULL | |
| updated_at | TEXT NOT NULL | |

#### settings
| Column | Type | Notes |
|---|---|---|
| key | TEXT PK | |
| value | TEXT NOT NULL | |
| updated_at | TEXT NOT NULL | |

#### sample_library
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | UUID |
| name | TEXT NOT NULL | |
| file_path | TEXT NOT NULL | |
| category | TEXT NOT NULL | 'kick', 'snare', 'hihat', 'clap', 'perc', 'bass', 'synth', 'pad', 'fx', 'vocal', 'loop', 'one-shot' |
| tags | TEXT DEFAULT '[]' | JSON array |
| bpm | REAL NULL | Detected or labeled BPM |
| key | TEXT NULL | Detected or labeled key |
| duration_ms | INTEGER NOT NULL | |
| file_size | INTEGER NOT NULL | |
| is_builtin | INTEGER DEFAULT 0 | Part of shipped library |
| is_user | INTEGER DEFAULT 0 | User imported |
| pack_name | TEXT NULL | Source pack name |
| created_at | TEXT NOT NULL | |

### 5.3 IPC Type Safety

The current IPC bridge uses `invoke(channel: string, ...args: unknown[]): Promise<unknown>` — completely untyped. Every bridge file casts responses with `as Promise<T>`. For v1, introduce a typed IPC contract that catches channel name typos and argument mismatches at compile time.

**Update `src/electron.d.ts`:**

```typescript
interface AtlasIpcMap {
	// ── Projects ──
	projects_list: { args: [filter?: { search?: string; limit?: number }]; return: Project[] };
	projects_create: { args: [data: { name: string; description?: string }]; return: Project };
	projects_update: { args: [id: string, changes: Partial<Project>]; return: Project };
	projects_delete: { args: [id: string]; return: void };
	projects_get: { args: [id: string]; return: Project | null };

	// ── Assets ──
	assets_list: { args: [filter?: { type?: string; projectId?: string }]; return: Asset[] };
	assets_import: { args: [filePath: string, metadata: Partial<AssetMetadata>]; return: Asset };
	assets_delete: { args: [id: string]; return: void };
	assets_update: { args: [id: string, changes: Partial<Asset>]; return: Asset };
	assets_get: { args: [id: string]; return: Asset | null };

	// ── Sample Library ──
	samples_list: { args: [filter?: { category?: string }]; return: Sample[] };
	samples_import: { args: [filePath: string]; return: Sample };
	samples_search: { args: [query: string]; return: Sample[] };
	samples_analyze: { args: [filePath: string]; return: SampleAnalysis };

	// ── Credits ──
	credits_balance: { args: []; return: CreditBalance };
	credits_history: { args: [limit?: number]; return: CreditTransaction[] };
	credits_redeem: { args: [code: string]; return: RedeemResult };

	// ── AI ──
	ai_request: { args: [req: AiRequest]; return: AiResponse };
	ai_cancel: { args: [requestId: string]; return: void };
	ai_set_api_key: { args: [key: string]; return: void };

	// ── Image Lab ──
	imagelab_save: { args: [id: string, data: string]; return: void };
	imagelab_load: { args: [id: string]; return: string | null };
	imagelab_export: { args: [id: string, format: string, quality: number]; return: string };

	// ── Sound Lab ──
	soundlab_record_start: { args: []; return: void };
	soundlab_record_stop: { args: []; return: string };

	// All existing channels remain with their current signatures
	// (encoding, settings, music, splice, editor, videospot, captions, system, dialogs)
}

interface AtlasBridge {
	invoke<K extends keyof AtlasIpcMap>(
		channel: K,
		...args: AtlasIpcMap[K]["args"]
	): Promise<AtlasIpcMap[K]["return"]>;
	on(channel: string, callback: (...args: unknown[]) => void): void;
	removeListener(channel: string, callback: (...args: unknown[]) => void): void;
}

declare global {
	interface Window {
		atlas: AtlasBridge;
	}
}
```

The preload whitelist (`ALLOWED_CHANNELS` in `src-electron/preload.ts`) should be auto-derived from `keyof AtlasIpcMap` to prevent drift between type definitions and runtime validation.

### 5.4 Context Provider Strategy

Not every new hook needs a React Context. Contexts are for state that is consumed by multiple disconnected components across the tree. Hooks that are scoped to a single screen stay local.

| Hook | Context? | Reason |
|---|---|---|
| `useCredits` | **Yes** — `CreditsProvider` | Credit balance displayed in sidebar, every AI prompt bar, and credits page simultaneously |
| `useProjects` | **Yes** — `ProjectProvider` | Current project referenced by sidebar, home screen, and all module screens |
| `useAi` | No | Called per-component when AI action is triggered; loading state is local |
| `useAssetLibrary` | No | Only used where asset browsing UI appears (home, module-specific import) |
| `useImageLab` | No | Scoped to Image Lab screen |
| `useSoundLab` | No | Scoped to Sound Lab screen |
| `useSampleLibrary` | No | Scoped to Beat Lab |

**Provider nesting order** (in `src/main.tsx`):
```tsx
<CreditsProvider>
	<ProjectProvider>
		<EncodingProvider>
			<App />
		</EncodingProvider>
	</ProjectProvider>
</CreditsProvider>
```

**Files to create:**
| File | Purpose |
|---|---|
| `src/context/CreditsContext.tsx` | Credit balance + deduction + history provider |
| `src/context/ProjectContext.tsx` | Current project + recent projects provider |

### 5.5 JSON → SQLite Migration Strategy

Existing users on the `feat/beatlab-overhaul` branch may have data in JSON file stores. The SQLite setup must migrate this data on first launch.

**Migration flow (runs once, on first app launch with SQLite):**

1. Check if `atlas-studio.db` exists in `{userData}/`
2. If no database exists → create it with schema, then:
   a. Scan `{userData}/editor-projects/*.json` → import each as a row in `projects` table (type: video)
   b. Scan `{userData}/splice-projects/*.json` → import each as a row in `projects` table (type: audio)
   c. Scan `{userData}/recordings/*.webm` + `recordings.json` index → import as `assets` rows (type: video, subtype: recording)
   d. Read `{userData}/settings/app-settings.json` → import as `settings` rows
   e. Scan `{userData}/music-library/` → import as `assets` rows (type: audio, subtype: music)
3. After successful migration, rename source directories with `.migrated` suffix (e.g., `editor-projects/` → `editor-projects.migrated/`)
4. Write a `migration-v1.json` marker file to prevent re-migration

**Files to create:**
| File | Purpose |
|---|---|
| `src-electron/db/migrations.ts` | Schema migration runner + JSON store migration logic |

This migration logic is part of Sprint 1.

---

## 6. AI Co-Director Architecture

### 6.1 Design Principles

1. **Every tool has AI.** There is no "AI page." Each module exposes AI actions inline — buttons, context menus, command palette.
2. **AI output is always editable.** AI generates a pattern? It lands in the piano roll like any other notes. AI assembles a video? It appears on the timeline for manual editing.
3. **AI actions cost credits.** The UI shows the credit cost before the user confirms. Manual equivalents are always free.
4. **AI is contextual.** The AI co-director knows what module the user is in, what they're working on, and what assets are available. It doesn't ask unnecessary questions.

### 6.2 OpenAI Integration Layer

All AI calls go through a single abstraction in the Electron main process.

**API key resolution (per Decision 22.1):**
The OpenAI client uses a dual-key strategy:
1. **Hellebrand key** — baked into the build (environment variable at build time) or fetched from a config endpoint on app launch. This is the default key used for all AI requests.
2. **User override key** — if the user has purchased a Pro License and entered their own OpenAI key in Settings, it takes precedence over the Hellebrand key.

Key resolution: `userKey || hellebrandKey`. Credit costs still apply regardless of which key is used — credits track feature usage, not API billing.

```
src-electron/ai/
  openaiClient.ts              <-- OpenAI client singleton, dual-key resolution
  aiRouter.ts                  <-- Routes AI requests to appropriate handler
  creditGate.ts                <-- Checks balance before AI call, deducts credits after
  /handlers
    beatLabHandler.ts          <-- Beat Lab AI: pattern gen, chord suggest, melody, arrangement
    videoHandler.ts            <-- Video Studio AI: video assembly, transition suggest, caption gen
    imageHandler.ts            <-- Image Lab AI: image gen, text suggest, layout suggest
    soundHandler.ts            <-- Sound Lab AI: SFX gen, audio cleanup, voiceover enhance
    generalHandler.ts          <-- Cross-module: project starter, content ideas
```

```typescript
// AI request/response contract (renderer ↔ main process via IPC)
interface AiRequest {
	module: "beat-lab" | "video-studio" | "image-lab" | "sound-lab" | "general";
	action: string;            // Module-specific action name
	context: Record<string, unknown>;  // Current state relevant to the request
	prompt: string;            // User's text prompt (if applicable)
	estimatedCredits: number;  // Pre-calculated cost shown to user
}

interface AiResponse {
	success: boolean;
	data: unknown;             // Module-specific response data
	creditsConsumed: number;
	error: string | null;
}
```

### 6.3 Credit Costs per AI Action

| Module | Action | Credits |
|---|---|---|
| Beat Lab | Generate pattern (8-16 bars) | 2 |
| Beat Lab | Generate melody/bass line | 1 |
| Beat Lab | Suggest chord progression | 1 |
| Beat Lab | Generate full arrangement | 3 |
| Beat Lab | Remix/recompose section | 2 |
| Video Studio | AI video assembly (from clips) | 5 |
| Video Studio | Generate captions (Whisper transcription) | 0 (free) |
| Video Studio | Suggest transitions/cuts | 1 |
| Image Lab | Generate image from prompt | 4 |
| Image Lab | Edit/modify existing image | 3 |
| Image Lab | Suggest text/layout | 1 |
| Sound Lab | Find SFX (AI library search) | 1 |
| Sound Lab | Clean/enhance voiceover | 2 |
| Sound Lab | AI audio suggestions | 1 |
| General | Generate project starter | 2 |

### 6.4 Credit Tiers & Pricing

| Tier | Monthly Credits | Price |
|---|---|---|
| Free | 10 | $0 |
| Starter | 100 | $6.99/mo |
| Creator | 300 | $14.99/mo |
| Studio | 750 | $34.99/mo |

**Credit Packs (one-time purchase):**
| Pack | Credits | Price |
|---|---|---|
| Small | 50 | $4.99 |
| Medium | 200 | $14.99 |
| Large | 500 | $29.99 |

Free tier users get 10 credits/month to try AI features. Credits do not roll over between months for subscription tiers. Credit pack credits never expire.

### 6.5 AI UX Pattern

Every AI-capable tool follows this UX pattern:

1. **AI button/action** is visible alongside manual tools (not hidden in a menu)
2. User clicks AI action → **prompt input** appears (if needed) with context pre-filled
3. **Credit cost badge** shows estimated cost (e.g. "2 credits")
4. User confirms → **loading state** with cancel option
5. AI result appears **inline in the tool** (notes in piano roll, clips on timeline, image on canvas)
6. User can **undo** the AI action like any manual edit
7. Credit balance updates in the sidebar or status bar

### 6.6 `useAi` Hook (Renderer-Side)

All modules use a shared `useAi` hook to make AI requests. This hook wraps the `ai_request` IPC channel, manages loading/cancellation state, and integrates with the credit gate.

```typescript
// src/hooks/useAi.ts
function useAi() {
	return {
		request: (req: AiRequest) => Promise<AiResponse>;
		isLoading: boolean;
		cancel: () => void;
		lastError: string | null;
		clearError: () => void;
	};
}
```

**Behavior:**
- `request()` checks credit balance via `CreditsContext` before sending IPC call. If insufficient credits, it opens the credits modal and rejects without calling the API.
- `isLoading` is true from request start until response or cancellation.
- `cancel()` sends `ai_cancel` IPC to abort the in-flight OpenAI request.
- `lastError` captures error messages from the AI router (rate limit, auth failure, parse error). Cleared on next successful request or via `clearError()`.
- The hook does NOT deduct credits — the credit gate in the main process handles deduction after successful AI completion.

### 6.7 AI Model Routing

Different AI actions route to different OpenAI models based on their requirements:

| Requirement | Model | Rationale |
|---|---|---|
| Structured output (patterns, arrangements, timelines) | GPT-4.1 | Better at reliable JSON schema adherence |
| Text generation (suggestions, captions, descriptions) | GPT-4o | Faster, cheaper, sufficient quality |
| Image generation | DALL-E 3 | Only option via OpenAI API |
| Audio transcription | Whisper | Already integrated for captions |

The model selection is handled by the AI router in the main process — the renderer always sends the same `AiRequest` shape.

---

## 7. Module: Home Screen

### 7.1 Layout

```
┌─────────────────────────────────────────────────────────┐
│  Welcome back, {name}              [+ New Project]  [AI] │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─ Quick Actions ─────────────────────────────────┐    │
│  │ [New Beat] [New Video] [New Image] [New Audio]  │    │
│  │ [AI: "What do you want to create?"]             │    │
│  └─────────────────────────────────────────────────┘    │
│                                                         │
│  ┌─ Recent Projects ───────────────────────────────┐    │
│  │ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐            │    │
│  │ │thumb │ │thumb │ │thumb │ │thumb │  ...        │    │
│  │ │name  │ │name  │ │name  │ │name  │             │    │
│  │ │date  │ │date  │ │date  │ │date  │             │    │
│  │ └──────┘ └──────┘ └──────┘ └──────┘            │    │
│  └─────────────────────────────────────────────────┘    │
│                                                         │
│  ┌─ Content Feed ──────────────────────────────────┐    │
│  │ [Your Exports]  [All Assets]  [Favorites]       │    │
│  │                                                  │    │
│  │  beat-export.wav    │ video-export.mp4           │    │
│  │  May 8, 2026        │ May 7, 2026               │    │
│  │  [Share] [Open]     │ [Share] [Open]             │    │
│  └─────────────────────────────────────────────────┘    │
│                                                         │
│  ┌─ Stats ─────────────────────────────────────────┐    │
│  │ Credits: 47/100  │ Projects: 12  │ Exports: 34  │    │
│  └─────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

### 7.2 Features
- **Quick actions:** One-click buttons to start a new project in any module
- **AI launchpad:** Text input — "What do you want to create?" — AI routes to the right module with a starter
- **Recent projects:** Card grid sorted by last modified, thumbnail preview, click to open
- **Content feed:** Tabbed list of exported content, all assets, and favorites. Each entry shows name, date, type badge, preview thumbnail, share button, open-in-module button
- **Stats bar:** Credit balance, project count, export count
- **Share:** Export content to local file, copy to clipboard, or generate a shareable link (v1: local file export only; link sharing is v1.1)

### 7.3 Files to Create/Modify
- Modify: `src/screens/HomeScreen.tsx` (expand from current 341 lines)
- Create: `src/hooks/useProjects.ts` — project CRUD, recent projects, search
- Create: `src/hooks/useAssetLibrary.ts` — asset browsing, filtering, favorites
- Create: `src/components/home/ProjectCard.tsx`
- Create: `src/components/home/ContentFeed.tsx`
- Create: `src/components/home/QuickActions.tsx`
- Create: `src/components/home/StatsBar.tsx`
- Create: `src-electron/projects/projectStore.ts` — SQLite project persistence
- Create: `src-electron/assets/assetStore.ts` — SQLite asset persistence
- Create: `src/lib/projects/bridge.ts` — IPC bridge
- Create: `src/lib/assets/bridge.ts` — IPC bridge

---

## 8. Module: Beat Lab

### 8.1 What Exists (keep as-is)
See Section 3.2 for the complete list. The existing step sequencer, piano roll, effects chain, scale system, arrangement view, and audio engine are retained.

### 8.2 What Needs to Be Built

#### 8.2.1 Subtractive Synth Engine

A real synthesizer with oscillators, filter, ADSR envelope, and LFO. Replaces the simple oscillator-based drum kits for melodic tracks. Drum kits remain for percussion.

```typescript
interface SynthPatch {
	name: string;
	oscillators: OscillatorConfig[];     // 1-3 oscillators
	filter: FilterConfig;
	ampEnvelope: AdsrEnvelope;
	filterEnvelope: AdsrEnvelope;
	lfo: LfoConfig;
}

interface OscillatorConfig {
	type: "sine" | "square" | "sawtooth" | "triangle";
	detune: number;          // Cents (-100 to 100)
	gain: number;            // 0 to 1
	octaveOffset: number;    // -2 to +2
}

interface FilterConfig {
	type: "lowpass" | "highpass" | "bandpass" | "notch";
	frequency: number;       // Hz (20 to 20000)
	resonance: number;       // Q (0.1 to 30)
}

interface AdsrEnvelope {
	attack: number;          // Seconds (0.001 to 5)
	decay: number;           // Seconds (0.001 to 5)
	sustain: number;         // Level (0 to 1)
	release: number;         // Seconds (0.001 to 10)
}

interface LfoConfig {
	type: "sine" | "square" | "sawtooth" | "triangle";
	rate: number;            // Hz (0.01 to 50)
	depth: number;           // 0 to 1
	target: "pitch" | "filter" | "amplitude";
}
```

**Files to create:**
| File | Purpose |
|---|---|
| `src/lib/audio/synth.ts` | Subtractive synth engine — oscillators, filter, ADSR, LFO using Web Audio nodes |
| `src/lib/audio/synthPresets.ts` | 20+ factory presets (bass, lead, pad, pluck, organ, strings, etc.) |
| `src/components/beatlab/SynthEditor.tsx` | Synth patch editor panel — oscillator selectors, filter knobs, ADSR visualizer, LFO controls |

**Preset categories (minimum 20 presets):**
- Bass (4): Sub Bass, Acid Bass, Reese Bass, Pluck Bass
- Lead (4): Saw Lead, Square Lead, Detuned Lead, Sync Lead
- Pad (4): Warm Pad, String Pad, Ambient Pad, Choir Pad
- Pluck (3): Short Pluck, Bell Pluck, Guitar Pluck
- Keys (3): Electric Piano, Organ, Clav
- FX (2): Riser, Sweep

**Synth ↔ Audio Engine Integration:**

The synth engine integrates with the existing 16-track architecture. There are no additional channels — synth tracks reuse the existing track slots.

- **Track type:** Each of the 16 tracks has a `type` field: `"drum"` | `"melodic"` | `"sample"`. The type determines which sound source is used during playback.
  - `"drum"` → `drumSynth.ts` (existing, unchanged)
  - `"melodic"` → `synth.ts` (new subtractive synth, patch selectable per track)
  - `"sample"` → `sampleBank.ts` (existing, for loaded audio files)
- **Signal routing:** Synth output routes through the same per-track GainNode → StereoPannerNode → EffectInstance[] chain that drum tracks use. No new audio graph topology needed.
- **Polyphony:** The synth engine manages polyphonic voices internally. Maximum 8 simultaneous voices per track with oldest-note-first voice stealing. This is handled inside `synth.ts`, transparent to the sequencer.
- **Sequencer integration:** The sequencer's `tick()` already calls `triggerSoundWithDuration()` for melodic tracks via piano roll notes. The synth engine replaces the pitched oscillator factory functions (`pitchedOsc`, `pitchedFiltered`, `pitchedPad`) with real synth patches. The sequencer does not need structural changes — only the sound source swap.
- **Latency:** Synth note scheduling uses the same 25ms lookahead / 0.1s schedule-ahead window as drum triggers. ADSR attack times below 5ms may produce clicks — enforce minimum attack of 0.005s in the UI.

#### 8.2.2 Curated Sample Library

Ship with a built-in sample library organized by category. Users can also import their own samples.

**Built-in library structure:**
```
assets/samples/
  kicks/        (15-20 samples)
  snares/       (15-20 samples)
  hihats/       (15-20 samples)
  claps/        (10-15 samples)
  percussion/   (10-15 samples)
  bass/         (10 one-shots)
  synth/        (10 one-shots)
  fx/           (10 one-shots)
  loops/        (10-15 drum loops)
```

Total: ~120-150 royalty-free samples shipped with the app.

**Files to create:**
| File | Purpose |
|---|---|
| `src/components/beatlab/SampleBrowser.tsx` | Browsable sample panel — category tabs, search, preview, assign-to-pad |
| `src/hooks/useSampleLibrary.ts` | Sample library state — browse, search, filter, preview |
| `src-electron/samples/sampleStore.ts` | SQLite sample index + file management |
| `src-electron/samples/sampleAnalyzer.ts` | Auto-detect BPM, key, duration on import |
| `src/lib/samples/bridge.ts` | IPC bridge for sample operations |

#### 8.2.3 Expanded Effects (10-12 total)

Add 5-7 new effects to the existing 5:

| Effect | Web Audio Implementation | Parameters |
|---|---|---|
| ~~Filter~~ (exists) | BiquadFilterNode | type, frequency, Q |
| ~~Delay~~ (exists) | DelayNode + feedback loop | time, feedback, mix |
| ~~Reverb~~ (exists) | ConvolverNode | decay, mix |
| ~~Distortion~~ (exists) | WaveShaperNode | amount, tone |
| ~~Compressor~~ (exists) | DynamicsCompressorNode | threshold, ratio, attack, release |
| **EQ (3-band)** | 3x BiquadFilterNode (lowshelf, peaking, highshelf) | low, mid, high gain |
| **Chorus** | DelayNode + LFO modulation | rate, depth, mix |
| **Phaser** | AllpassFilterNode chain + LFO | rate, depth, stages, mix |
| **Gate** | GainNode + envelope follower | threshold, attack, release |
| **Limiter** | DynamicsCompressorNode (extreme ratio) | threshold, release |
| **Sidechain** | GainNode duck triggered by kick pattern | amount, attack, release |
| **Bitcrusher** | AudioWorklet (sample rate + bit depth reduction) | bits, rate |

**Files to create:**
| File | Purpose |
|---|---|
| `src/lib/audio/effects/eq.ts` | 3-band parametric EQ |
| `src/lib/audio/effects/chorus.ts` | Chorus effect |
| `src/lib/audio/effects/phaser.ts` | Phaser effect |
| `src/lib/audio/effects/gate.ts` | Noise gate |
| `src/lib/audio/effects/limiter.ts` | Brick-wall limiter |
| `src/lib/audio/effects/sidechain.ts` | Sidechain compressor |
| `src/lib/audio/effects/bitcrusher.ts` | Bitcrusher (AudioWorklet) |
| `src/lib/audio/effects/bitcrusher-processor.ts` | Worklet processor for bitcrusher |

Refactor existing `src/lib/audio/effects.ts` to import from the effects/ directory. Each effect is its own file.

#### 8.2.4 Song Arrangement (expand existing)

Upgrade the basic pattern block chaining to a full section-based arrangement:

```typescript
interface Section {
	id: string;
	name: string;            // "Intro", "Verse 1", "Chorus", "Bridge", "Outro", or custom
	patternId: string;       // Which pattern to play
	bars: number;            // Length in bars
	color: string;           // Track color for timeline
}

interface Arrangement {
	sections: Section[];
	bpm: number;
	timeSignature: [number, number]; // e.g. [4, 4]
}
```

**Files to modify:**
| File | Change |
|---|---|
| `src/components/beatlab/ArrangementView.tsx` | Expand to section-based arrangement with named sections, drag-to-reorder, color-coded blocks |
| `src/hooks/useArrangement.ts` | Add section CRUD, generate matching section (AI), arrangement playback |

#### 8.2.5 MIDI Export

**Files to create:**
| File | Purpose |
|---|---|
| `src/lib/audio/midiExport.ts` | Export patterns/arrangement to standard MIDI file (.mid) |

#### 8.2.6 Beat Lab AI Co-Director

AI actions available in Beat Lab:

| Action | Trigger | What AI Does |
|---|---|---|
| Generate Pattern | Button in toolbar or text prompt | Creates a new drum/melodic pattern from a text description |
| Generate Melody | Context menu on melodic track | Generates a melody line that fits the current chord progression |
| Generate Bass Line | Context menu on bass track | Generates a bass line from the current harmony |
| Suggest Chords | Button in chord helper | Suggests a chord progression based on genre/mood |
| Fill Track | Right-click empty track | Fills an empty track with appropriate content (drums, melody, etc.) |
| Extend Arrangement | Button in arrangement view | Generates new sections that match existing ones |
| Remix Section | Right-click section in arrangement | Creates a variation of an existing section |
| Generate Full Beat | AI prompt in toolbar | Creates a complete multi-track beat from a text prompt |

**AI prompt format for Beat Lab:**
The AI receives the current Beat Lab state as context (BPM, key, scale, existing tracks, pattern data) and the user's text prompt. It returns structured data (note arrays, pattern grids, chord symbols) that the Beat Lab engine can directly consume.

**Files to create:**
| File | Purpose |
|---|---|
| `src/lib/beatlab/aiActions.ts` | AI action definitions, prompt builders, response parsers |
| `src/components/beatlab/AiPromptBar.tsx` | Inline AI prompt input with action dropdown and credit badge |
| `src-electron/ai/handlers/beatLabHandler.ts` | OpenAI call handler for Beat Lab actions |

---

## 9. Module: Video Studio

### 9.1 What Exists (keep as-is)
See Section 3.3. The existing timeline editor, compositing engine, encoding pipeline, caption system, and inspector panels are retained. The Video Spot recording screen (Section 3.5) is merged into Video Studio as a "Record" tab.

### 9.2 What Needs to Be Built

#### 9.2.1 AI Video Assembly

User provides clips, images, and/or a text prompt. AI assembles a video — picks the best clips, orders them, sets durations, adds transitions, syncs to music if provided.

```typescript
interface AiVideoAssemblyRequest {
	clips: string[];              // Asset IDs of available clips/images
	musicTrack: string | null;    // Asset ID of music (from Beat Lab or import)
	prompt: string;               // User's text description
	targetDuration: number | null; // Desired output length in seconds
	style: string | null;         // "fast-cuts", "cinematic", "social-media", "slideshow"
}

interface AiVideoAssemblyResponse {
	timeline: TimelineClip[];     // Ordered clips with in/out points
	transitions: ClipTransition[];
	captions: CaptionEntry[] | null;
}
```

**Files to create:**
| File | Purpose |
|---|---|
| `src/components/video/AiAssemblyPanel.tsx` | AI video assembly UI — drop zone for clips, prompt input, style selector |
| `src/lib/video/aiActions.ts` | AI action definitions for Video Studio |
| `src-electron/ai/handlers/videoHandler.ts` | OpenAI call handler for video assembly |

#### 9.2.2 Recording Integration

Merge VideoSpotScreen into Video Studio as a "Record" tab:

**Files to modify:**
| File | Change |
|---|---|
| `src/screens/EditorScreen.tsx` | Rename to `VideoStudioScreen.tsx`, add Record tab, add AI assembly tab |

**Files to delete (merge into Video Studio):**
| File | Reason |
|---|---|
| `src/screens/VideoSpotScreen.tsx` | Merged into Video Studio |

#### 9.2.3 Beat Sync

Sync video cuts to the beat of a music track. Analyze the music for beats/bars and snap transitions to beat boundaries.

**Files to create:**
| File | Purpose |
|---|---|
| `src/lib/video/beatSync.ts` | Analyze audio for beat positions, snap cuts to beats |

#### 9.2.4 Video Studio AI Actions

| Action | Trigger | What AI Does |
|---|---|---|
| Assemble Video | AI Assembly tab | Builds a video from provided clips + prompt |
| Suggest Transitions | Context menu on transition gap | Suggests transition type based on clip content |
| Generate Captions | Button in caption panel | Transcribes audio and generates styled captions |
| Auto-Cut to Beat | Button in toolbar | Cuts/reorders clips to match music beats |
| Generate Text Overlay | Context menu | Suggests text overlays based on video content |

---

## 10. Module: Image Lab

### 10.1 Overview

Image Lab is a template-based graphic maker with AI generation. Not a pixel-level image editor — think Canva, not Photoshop. Users create memes, social media graphics, thumbnails, and promotional images.

### 10.2 Layout

```
┌──────────────────────────────────────────────────────────┐
│  [Templates] [My Designs] [AI Generate]    [Export] [AI] │
├──────────────┬───────────────────────┬───────────────────┤
│              │                       │                   │
│  Layer Panel │                       │  Inspector        │
│              │                       │                   │
│  [Text 1]   │      Canvas           │  Position/Size    │
│  [Image]    │      (drag/drop       │  Text Props       │
│  [Shape]    │       elements)       │  Filter Props     │
│  [Sticker]  │                       │  Color/Opacity    │
│              │                       │                   │
│  [+ Add]    │                       │                   │
│              │                       │                   │
├──────────────┴───────────────────────┴───────────────────┤
│  [Template Gallery / AI Prompt]                          │
└──────────────────────────────────────────────────────────┘
```

### 10.3 Features

**Canvas System:**
- Fixed canvas sizes: 1080x1080 (Instagram), 1920x1080 (YouTube), 1080x1920 (Story/Reel), 1200x630 (OG), custom
- Drag, resize, rotate elements on canvas
- Snap-to-grid and snap-to-element alignment guides
- Zoom and pan

**Element Types:**
- **Text:** Font family, size, color, weight, alignment, stroke, shadow, letter spacing, line height
- **Images:** Import from asset library, crop, filters (brightness, contrast, saturation, blur, grayscale, sepia)
- **Shapes:** Rectangle, circle, line, arrow, star — fill color, stroke, opacity
- **Stickers/Overlays:** Emoji, icons, decorative elements

**Templates:**
- 20+ starter templates: meme (top/bottom text), Instagram post, YouTube thumbnail, Twitter/X post, quote card, announcement, story
- Templates define element positions, fonts, and colors — user swaps content

**Export:**
- PNG, JPEG, WebP
- Quality slider
- Auto-save to asset library

### 10.4 Image Lab AI Actions

| Action | Trigger | What AI Does |
|---|---|---|
| Generate Image | AI Generate tab | Creates an image from a text prompt (via OpenAI DALL-E) |
| Edit Image | Select image + AI button | Modifies selected image based on text instruction |
| Suggest Layout | AI button | Suggests element arrangement for the canvas |
| Generate Text | Text element + AI button | Suggests text content (captions, meme text, headlines) |
| Auto-Style | AI button | Applies cohesive color scheme and typography to all elements |
| Remove Background | Right-click image | Removes background from selected image |

### 10.5 Files to Create

| File | Purpose |
|---|---|
| `src/screens/ImageLabScreen.tsx` | Main Image Lab layout |
| `src/hooks/useImageLab.ts` | Canvas state — elements, selection, history (undo/redo) |
| `src/components/imagelab/Canvas.tsx` | Main canvas with drag/resize/rotate |
| `src/components/imagelab/LayerPanel.tsx` | Element layer list with reorder |
| `src/components/imagelab/Inspector.tsx` | Per-element property editor |
| `src/components/imagelab/TextInspector.tsx` | Text element properties |
| `src/components/imagelab/ImageInspector.tsx` | Image element properties + filters |
| `src/components/imagelab/ShapeInspector.tsx` | Shape properties |
| `src/components/imagelab/TemplateGallery.tsx` | Template browser |
| `src/components/imagelab/ToolBar.tsx` | Add element tools, AI actions |
| `src/components/imagelab/ExportPanel.tsx` | Export format, quality, filename |
| `src/lib/imagelab/types.ts` | Canvas, element, template types |
| `src/lib/imagelab/renderer.ts` | Canvas-to-image renderer (export) |
| `src/lib/imagelab/templates.ts` | Built-in template definitions |
| `src/lib/imagelab/aiActions.ts` | AI action definitions |
| `src/lib/imagelab/bridge.ts` | IPC bridge for image operations |
| `src-electron/imagelab/imageStore.ts` | Image Lab project persistence |
| `src-electron/ai/handlers/imageHandler.ts` | OpenAI DALL-E integration |

### 10.6 Data Model

```typescript
interface ImageLabProject {
	id: string;
	name: string;
	canvas: CanvasConfig;
	elements: CanvasElement[];
	selectedElementId: string | null;
}

interface CanvasConfig {
	width: number;
	height: number;
	backgroundColor: string;
	backgroundImage: string | null;
}

type CanvasElement = TextElement | ImageElement | ShapeElement | StickerElement;

interface BaseElement {
	id: string;
	type: string;
	x: number;
	y: number;
	width: number;
	height: number;
	rotation: number;      // Degrees
	opacity: number;       // 0-1
	locked: boolean;
	zIndex: number;
}

interface TextElement extends BaseElement {
	type: "text";
	text: string;
	fontFamily: string;
	fontSize: number;
	fontWeight: number;
	color: string;
	textAlign: "left" | "center" | "right";
	strokeColor: string | null;
	strokeWidth: number;
	shadowColor: string | null;
	shadowBlur: number;
	letterSpacing: number;
	lineHeight: number;
}

interface ImageElement extends BaseElement {
	type: "image";
	src: string;           // Asset path or data URL
	assetId: string | null;
	cropX: number;
	cropY: number;
	cropWidth: number;
	cropHeight: number;
	filters: ImageFilters;
}

interface ImageFilters {
	brightness: number;    // 0-200 (100 = normal)
	contrast: number;
	saturation: number;
	blur: number;          // Pixels
	grayscale: number;     // 0-100
	sepia: number;         // 0-100
}

interface ShapeElement extends BaseElement {
	type: "shape";
	shape: "rectangle" | "circle" | "line" | "arrow" | "star";
	fillColor: string;
	strokeColor: string;
	strokeWidth: number;
	cornerRadius: number;
}

interface StickerElement extends BaseElement {
	type: "sticker";
	src: string;
}
```

---

## 11. Module: Sound Lab

### 11.1 Overview

Sound Lab merges the existing Audio Screen (Sonic Lab) and Splice Lab into a unified audio toolkit. It handles everything audio that isn't full music production (that's Beat Lab): SFX browsing, voiceover recording, audio clip editing, effects processing, and AI audio generation.

### 11.2 What Exists (merge and keep)

Merge these existing screens:
- `src/screens/AudioScreen.tsx` (Sonic Lab — AI music gen, library)
- `src/screens/SpliceLabScreen.tsx` (Splice Lab — multitrack audio editor)

All existing Splice Lab components and hooks are retained and moved under the Sound Lab umbrella.

### 11.3 Layout

```
┌──────────────────────────────────────────────────────────┐
│  [Mixer] [SFX Browser] [Voiceover] [AI Generate]  [AI]  │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  ┌─ Track Lanes (from Splice Lab) ──────────────────┐   │
│  │ Track 1: [header] |████▓▓▓████████▓▓▓███|       │   │
│  │ Track 2: [header] |▓▓▓████▓▓▓▓▓▓▓████▓▓▓|       │   │
│  │ Track 3: [header] |████████▓▓▓▓▓▓▓▓▓████|       │   │
│  │ [+ Add Track]                                     │   │
│  └──────────────────────────────────────────────────┘   │
│                                                          │
│  ┌─ Bottom Panel ───────────────────────────────────┐   │
│  │ [Effects] [SFX Results] [Recording Controls]      │   │
│  └──────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
```

### 11.4 New Features to Build

#### SFX Browser
- Category-based browsing: ambient, impact, transition, UI, nature, foley, musical, vocal
- Text search across sample names and tags
- Preview on click
- Drag to track lane to place
- Ships with 50-80 built-in SFX samples

#### Voiceover Recording
- Record from system microphone (getUserMedia)
- Waveform display during recording
- Basic editing: trim start/end, split, delete selection
- Effects: noise reduction, EQ, compression, normalize

#### AI Audio Actions

| Action | Trigger | What AI Does |
|---|---|---|
| Find SFX | AI Generate tab + text prompt | Searches built-in library for matching sound effects based on text description (v1); real generation via ElevenLabs is v1.1 |
| Clean Voiceover | Button on voiceover track | Removes noise, normalizes levels, enhances clarity |
| Suggest SFX | AI button | Suggests sound effects based on video/project context |
| Generate Music | AI Generate tab + prompt | Generates background music (via ElevenLabs, carried from existing AudioScreen) |
| Auto-Mix | AI button | Balances levels across all tracks |

### 11.5 Files to Create/Modify

| File | Action | Purpose |
|---|---|---|
| `src/screens/SoundLabScreen.tsx` | Create | New unified Sound Lab screen |
| `src/hooks/useSoundLab.ts` | Create | Unified state combining Splice Lab + SFX + Voiceover |
| `src/components/soundlab/SfxBrowser.tsx` | Create | SFX category browser with search and preview |
| `src/components/soundlab/VoiceoverPanel.tsx` | Create | Mic recording controls, waveform, trim |
| `src/components/soundlab/AiAudioPanel.tsx` | Create | AI SFX/music generation UI |
| `src-electron/ai/handlers/soundHandler.ts` | Create | AI audio generation handler |
| `src/lib/soundlab/aiActions.ts` | Create | AI action definitions for Sound Lab |

Existing Splice Lab components (`src/components/splice/*`) are reused as-is inside Sound Lab.

**Files to delete (replaced by Sound Lab):**
| File | Reason |
|---|---|
| `src/screens/AudioScreen.tsx` | Merged into Sound Lab |
| `src/screens/SpliceLabScreen.tsx` | Merged into Sound Lab |

---

## 12. Module: Credits & Subscription

### 12.1 Credits Screen Layout

```
┌──────────────────────────────────────────────────────────┐
│  Credits & Plans                                         │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  ┌─ Current Balance ───────────────────────────────┐    │
│  │  47 credits remaining                            │    │
│  │  Starter Plan — renews June 1, 2026              │    │
│  │  [Upgrade Plan]  [Buy Credits]                   │    │
│  └──────────────────────────────────────────────────┘   │
│                                                          │
│  ┌─ Plans ─────────────────────────────────────────┐    │
│  │ [Free]  [Starter]  [Creator]  [Studio]          │    │
│  │  10/mo    100/mo     300/mo     750/mo          │    │
│  │  $0       $6.99      $14.99     $34.99          │    │
│  └──────────────────────────────────────────────────┘   │
│                                                          │
│  ┌─ Credit Packs ──────────────────────────────────┐    │
│  │ [50 — $4.99]  [200 — $14.99]  [500 — $29.99]   │    │
│  └──────────────────────────────────────────────────┘   │
│                                                          │
│  ┌─ Usage History ─────────────────────────────────┐    │
│  │ Date        Action              Credits  Module  │    │
│  │ May 9       Generate Pattern    -2       Beat Lab│    │
│  │ May 9       AI Video Assembly   -5       Video   │    │
│  │ May 8       Generate Image      -4       Image   │    │
│  └──────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
```

### 12.2 Files to Create/Modify

| File | Action | Purpose |
|---|---|---|
| `src/screens/SubscriptionScreen.tsx` | Rewrite (currently 63 line placeholder) | Full credits UI |
| `src/hooks/useCredits.ts` | Create | Credit balance, history, purchase actions |
| `src/components/credits/PlanCard.tsx` | Create | Subscription tier card |
| `src/components/credits/CreditPackCard.tsx` | Create | One-time credit pack card |
| `src/components/credits/UsageHistory.tsx` | Create | Credit transaction log |
| `src/components/credits/CreditBadge.tsx` | Create | Inline credit balance badge (used in sidebar + AI prompts) |
| `src-electron/credits/creditStore.ts` | Create | SQLite credit persistence |
| `src-electron/credits/creditGate.ts` | Create | Check balance, deduct credits, refund on failure |
| `src/lib/credits/bridge.ts` | Create | IPC bridge |

### 12.3 Payment Integration (v1)

For v1, payment processing is **manual/stub**. The app tracks credit balance locally. Microsoft Store IAP integration is v1.1 (per Decision 22.5). For now:
- Free tier: 10 credits granted on first launch
- Subscription/pack purchases: Simulated via a "Redeem Code" input on the credits page
- This allows the credit system to be fully functional for testing and early access without requiring payment infrastructure
- The credit data model (ledger, balance, tiers) is designed to slot in Microsoft Store IAP callbacks when ready

---

## 13. Electron Main Process Changes

### 13.1 New IPC Handlers to Register

```typescript
// In src-electron/main.ts registerIpcHandlers():

// ── Projects ──
ipcMain.handle("projects_list", ...)
ipcMain.handle("projects_create", ...)
ipcMain.handle("projects_update", ...)
ipcMain.handle("projects_delete", ...)
ipcMain.handle("projects_get", ...)

// ── Assets ──
ipcMain.handle("assets_list", ...)
ipcMain.handle("assets_import", ...)
ipcMain.handle("assets_delete", ...)
ipcMain.handle("assets_update", ...)
ipcMain.handle("assets_get", ...)

// ── Sample Library ──
ipcMain.handle("samples_list", ...)
ipcMain.handle("samples_import", ...)
ipcMain.handle("samples_search", ...)
ipcMain.handle("samples_analyze", ...)

// ── Credits ──
ipcMain.handle("credits_balance", ...)
ipcMain.handle("credits_history", ...)
ipcMain.handle("credits_redeem", ...)

// ── AI ──
ipcMain.handle("ai_request", ...)       // Unified AI endpoint (routes internally)
ipcMain.handle("ai_cancel", ...)
ipcMain.handle("ai_set_api_key", ...)

// ── Image Lab ──
ipcMain.handle("imagelab_save", ...)
ipcMain.handle("imagelab_load", ...)
ipcMain.handle("imagelab_export", ...)

// ── Sound Lab ──
ipcMain.handle("soundlab_record_start", ...)
ipcMain.handle("soundlab_record_stop", ...)
```

### 13.2 New Electron Main Process Files

```
src-electron/
  main.ts                          (modify — slim down to register calls + SQLite init)
  preload.ts                       (modify — auto-derive ALLOWED_CHANNELS from AtlasIpcMap)
  error.ts                         (keep)
  /handlers                        <-- Sprint 0: extracted from main.ts
    encoding.ts                    <-- Existing encoding handlers (moved)
    settings.ts                    <-- Existing settings handlers (moved)
    music.ts                       <-- Existing music handlers (moved)
    splice.ts                      <-- Existing splice handlers (moved)
    editor.ts                      <-- Existing editor handlers (moved)
    videospot.ts                   <-- Existing videospot handlers (moved)
    captions.ts                    <-- Existing caption handlers (moved)
    system.ts                      <-- Existing system/dialog handlers (moved)
    projects.ts                    <-- NEW: project CRUD handlers
    assets.ts                      <-- NEW: asset CRUD handlers
    samples.ts                     <-- NEW: sample library handlers
    credits.ts                     <-- NEW: credit balance/history handlers
    ai.ts                          <-- NEW: AI request routing handlers
    imagelab.ts                    <-- NEW: Image Lab handlers
    soundlab.ts                    <-- NEW: Sound Lab handlers
  /db
    database.ts                    <-- SQLite connection + schema init
    migrations.ts                  <-- Schema migration runner + JSON store migration
  /ai
    openaiClient.ts                <-- OpenAI client singleton
    aiRouter.ts                    <-- Route AiRequest to handler
    creditGate.ts                  <-- Balance check + deduction
    /handlers
      beatLabHandler.ts
      videoHandler.ts
      imageHandler.ts
      soundHandler.ts
      generalHandler.ts
  /projects
    projectStore.ts                <-- Project CRUD
  /assets
    assetStore.ts                  <-- Asset CRUD + file management
  /credits
    creditStore.ts                 <-- Credit balance + ledger
  /samples
    sampleStore.ts                 <-- Sample library index
    sampleAnalyzer.ts              <-- Audio analysis (BPM, key detection)
  /imagelab
    imageStore.ts                  <-- Image Lab project persistence
  /encoding/                       (keep existing)
  /music/                          (keep existing)
  /splice/                         (keep existing)
  /videospot/                      (keep — merge into video studio)
  /captions/                       (keep existing)
  /editor/                         (keep existing)
  /settings/                       (keep existing)
```

---

## 14. File Structure Summary (Complete v1)

```
src/
  App.tsx                           (modify — update routes)
  main.tsx                          (keep)
  vite-env.d.ts                     (keep)
  electron.d.ts                     (modify — typed AtlasIpcMap contract, Section 5.3)

  /theme
    tokens.ts                       (keep)

  /context
    EncodingContext.tsx              (keep)
    CreditsContext.tsx               (NEW — credit balance + deduction provider)
    ProjectContext.tsx               (NEW — current project + recent projects provider)

  /screens
    HomeScreen.tsx                   (modify — expand to dashboard)
    BeatLabScreen.tsx                (modify — add synth editor, sample browser, AI bar)
    VideoStudioScreen.tsx            (rename from EditorScreen.tsx, add recording + AI assembly)
    ImageLabScreen.tsx               (NEW)
    SoundLabScreen.tsx               (NEW — replaces AudioScreen + SpliceLabScreen)
    CreditsScreen.tsx                (rewrite from SubscriptionScreen.tsx)
    SettingsScreen.tsx               (modify — add AI config, audio devices)

  /hooks
    useBeatLab.ts                    (keep)
    usePianoRoll.ts                  (keep)
    useScale.ts                      (keep)
    useEffectsChain.ts               (keep)
    useArrangement.ts                (modify — section-based arrangement)
    useEditorState.ts                (keep)
    useTimelinePlayback.ts           (keep)
    useKeyboardShortcuts.ts          (keep)
    useExport.ts                     (keep)
    useEncodingPipeline.ts           (keep)
    useDebouncedEncode.ts            (keep)
    useCaptions.ts                   (keep)
    useSpliceLab.ts                  (keep — reused inside Sound Lab)
    useVideoSpot.ts                  (keep — reused inside Video Studio)
    useSonicLab.ts                   (keep — reused inside Sound Lab)
    useHistory.ts                    (keep)
    useTheme.ts                      (keep)
    useSettings.ts                   (keep)
    useProjects.ts                   (NEW)
    useAssetLibrary.ts               (NEW)
    useSampleLibrary.ts              (NEW)
    useCredits.ts                    (NEW)
    useImageLab.ts                   (NEW)
    useSoundLab.ts                   (NEW)
    useAi.ts                         (NEW — shared AI request/response hook)

  /components
    Sidebar.tsx                      (modify — update nav items, add credit badge)
    MediaPool.tsx                    (keep)
    TimelinePreview.tsx              (keep)
    TransitionPreview.tsx            (keep)
    ClipProgressBadge.tsx            (keep)
    CaptionOverlay.tsx               (keep)
    InspectorSlider.tsx              (keep)

    /home
      ProjectCard.tsx                (NEW)
      ContentFeed.tsx                (NEW)
      QuickActions.tsx               (NEW)
      StatsBar.tsx                   (NEW)

    /beatlab                         (all existing files kept)
      StepSequencer.tsx
      PianoRoll.tsx
      PadGrid.tsx
      TrackStrip.tsx
      PatternBank.tsx
      EffectChainPanel.tsx
      EffectModule.tsx
      Knob.tsx
      NoteSelector.tsx
      ArrangementView.tsx            (modify)
      ExportDialog.tsx               (modify — add MIDI export)
      ResizableSplit.tsx
      BottomDock.tsx                  (modify — add Synth Editor tab)
      CenterView.tsx
      ScaleSelector.tsx
      ChordHelper.tsx
      VelocityLane.tsx
      SynthEditor.tsx                (NEW)
      SampleBrowser.tsx              (NEW)
      AiPromptBar.tsx                (NEW)

    /timeline                        (all existing files kept)
      TimelinePanel.tsx
      TimelineClipBlock.tsx
      TimelineRuler.tsx
      TimelinePlayhead.tsx
      TimelineTransitionGap.tsx
      timelineLayout.ts

    /inspector                       (all existing files kept)
      EffectsPanel.tsx
      TrimPanel.tsx
      ImageDurationPanel.tsx
      CaptionStylePanel.tsx
      CaptionEntryPanel.tsx
      TransitionPanel.tsx
      LoopPanel.tsx
      SpeedRampPanel.tsx
      ExportSettingsPanel.tsx

    /splice                          (all existing files kept — reused in Sound Lab)
      TransportBar.tsx
      TrackHeader.tsx
      TrackLane.tsx
      WaveformCanvas.tsx
      Timeline.tsx
      Toolbar.tsx
      TrackEffectsPanel.tsx
      ProjectPicker.tsx
      ImportMenu.tsx

    /video
      AiAssemblyPanel.tsx            (NEW)
      RecordingPanel.tsx             (NEW — extracted from VideoSpotScreen)

    /imagelab
      Canvas.tsx                     (NEW)
      LayerPanel.tsx                 (NEW)
      Inspector.tsx                  (NEW)
      TextInspector.tsx              (NEW)
      ImageInspector.tsx             (NEW)
      ShapeInspector.tsx             (NEW)
      TemplateGallery.tsx            (NEW)
      ToolBar.tsx                    (NEW)
      ExportPanel.tsx                (NEW)

    /soundlab
      SfxBrowser.tsx                 (NEW)
      VoiceoverPanel.tsx             (NEW)
      AiAudioPanel.tsx               (NEW)

    /credits
      PlanCard.tsx                   (NEW)
      CreditPackCard.tsx             (NEW)
      UsageHistory.tsx               (NEW)
      CreditBadge.tsx                (NEW)

    /shared
      AiCreditCost.tsx               (NEW — reusable "costs X credits" badge)
      ModuleErrorBoundary.tsx         (NEW — per-module error boundary, Sprint 0)

  /lib
    /audio
      engine.ts                      (keep)
      sequencer.ts                   (keep)
      drumSynth.ts                   (keep)
      effects.ts                     (refactor — move effect implementations to /effects/)
      notes.ts                       (keep)
      scales.ts                      (keep)
      ticks.ts                       (keep)
      sampleBank.ts                  (keep)
      offlineRender.ts               (modify — support MIDI export trigger)
      synth.ts                       (NEW — subtractive synth engine)
      synthPresets.ts                (NEW — 20+ factory presets)
      midiExport.ts                  (NEW)
      /effects
        eq.ts                        (NEW)
        chorus.ts                    (NEW)
        phaser.ts                    (NEW)
        gate.ts                      (NEW)
        limiter.ts                   (NEW)
        sidechain.ts                 (NEW)
        bitcrusher.ts                (NEW)
        bitcrusher-processor.ts      (NEW — AudioWorklet)

    /beatlab
      pianoRollRenderer.ts           (keep)
      trackColors.ts                 (keep)
      aiActions.ts                   (NEW)

    /editor                          (all existing files kept)
      types.ts
      bridge.ts
      clipResolver.ts
      compositor.ts
      audioMixer.ts
      transitions.ts
      transitionExprs.ts
      exprCompiler.ts
      easings.ts
      timecode.ts
      clipOperations.ts
      buildVideoTimeline.ts

    /encoding                        (all existing files kept)
      types.ts
      rustBridge.ts
      encodeQueue.ts
      exportMux.ts
      segmentKey.ts

    /splice                          (all existing files kept)
      types.ts
      bridge.ts
      playbackEngine.ts
      waveformRenderer.ts
      peaksExtractor.ts
      bufferCache.ts
      impulseResponses.ts
      editOperations.ts
      exportMix.ts
      bounceBeatLab.ts

    /captions                        (all existing files kept)
      types.ts
      bridge.ts

    /music                           (keep)
      bridge.ts

    /videospot                       (keep)
      bridge.ts

    /video
      beatSync.ts                    (NEW)
      aiActions.ts                   (NEW)

    /imagelab
      types.ts                       (NEW)
      renderer.ts                    (NEW)
      templates.ts                   (NEW)
      aiActions.ts                   (NEW)
      bridge.ts                      (NEW)

    /soundlab
      aiActions.ts                   (NEW)

    /projects
      bridge.ts                      (NEW)

    /assets
      bridge.ts                      (NEW)

    /credits
      bridge.ts                      (NEW)

    /ai
      bridge.ts                      (NEW — renderer-side AI IPC bridge)
      types.ts                       (NEW — AiRequest, AiResponse)

    /settings
      bridge.ts                      (keep)

tests/
  /helpers
    mockBridge.ts                    (NEW — mock window.atlas.invoke for renderer tests)
    mockIpc.ts                       (NEW — mock ipcMain.handle for main-process tests)
    testDb.ts                        (NEW — in-memory SQLite helper for store tests)
  /fixtures
    /audio
      kick.wav                       <-- 44.1kHz 16-bit mono test samples
      snare.wav
      hihat.wav
      melody-loop.wav
    /video
      clip-short.mp4
    /images
      test-photo.jpg
    /beatlab
      test-pattern.json
    /ai
      mock-pattern-response.json
      mock-assembly-response.json
```

---

## 15. Testing Requirements

### 15.1 Unit Tests

| Area | What to Test |
|---|---|
| Synth engine | Oscillator creation, ADSR envelope curve, filter frequency response, LFO modulation |
| Effects (new) | Each new effect: EQ band curves, chorus modulation, phaser sweep, gate threshold, limiter ceiling |
| MIDI export | Note-on/note-off events, correct timing, multi-track export |
| AI prompt builders | Context serialization for each module, prompt formatting |
| Credit gate | Balance check, deduction, refund on failure, insufficient balance rejection |
| Image Lab renderer | Canvas element positioning, text rendering, filter application |
| Image Lab templates | Template instantiation, element creation from template |
| Project store | CRUD operations, asset references |
| Asset store | Import, metadata extraction, search/filter |
| Sample library | Category filtering, search, BPM/key analysis |
| Beat sync | Beat detection, snap-to-beat calculation |

### 15.2 Integration Tests

| Test | What It Covers |
|---|---|
| Beat Lab → Sound Lab | Bounce Beat Lab output to Sound Lab track |
| Beat Lab → Video Studio | Use Beat Lab export as video soundtrack |
| Image Lab → Video Studio | Use exported image as video element |
| AI → Credit deduction | Full AI request flow: check balance → call OpenAI → deduct credits |
| Project lifecycle | Create project → add assets → save → reload → verify state |
| Sample import | Import audio file → auto-analyze → add to library → search → find |

### 15.3 Fixture Data

Create `/tests/fixtures/`:
```
/tests/fixtures/
  /audio
    kick.wav                   <-- 44.1kHz 16-bit mono, 0.2s
    snare.wav
    hihat.wav
    melody-loop.wav            <-- 4 bars at 120 BPM
  /video
    clip-short.mp4             <-- 3 second test clip
  /images
    test-photo.jpg             <-- 1920x1080 test image
  /beatlab
    test-pattern.json          <-- Saved Beat Lab state
  /ai
    mock-pattern-response.json <-- Canned AI response for pattern generation
    mock-assembly-response.json
```

### 15.4 Coverage Target

80% line coverage on `/src/lib/` and `/src-electron/` (business logic). Screen and component files are exempt from coverage targets but should have smoke tests for critical flows.

---

## 16. Error Handling

| Failure Mode | Response |
|---|---|
| OpenAI API error (rate limit) | Retry once after 5s. If still failing, show error toast with "Try again in a moment." Do not deduct credits. |
| OpenAI API error (auth) | Show error toast: "AI features unavailable — check your API key in Settings." |
| OpenAI API error (timeout) | Show error toast with retry button. Do not deduct credits. |
| AI response parse error | Log full response. Show error toast: "AI returned an unexpected response." Refund credits if already deducted. |
| Insufficient credits | Show modal with credit balance, cost, and "Buy Credits" button. Block the action. |
| FFmpeg not found | Show error toast with link to install instructions. Disable video export. |
| Audio device error | Show error toast: "Could not access audio device." Fall back to default device. |
| File import error (corrupt) | Show error toast: "Could not read file." Skip the file, continue with others. |
| SQLite write error | Log error. Show error toast: "Could not save — check disk space." Retry once. |
| Sample library scan error | Log warning. Skip unreadable files, continue scanning. |

---

## 17. Design System & Visual Identity

All new modules MUST match the established visual language. The app has a distinct look — dark, hardware-inspired, with gold and blue accents. Do not introduce new colors, fonts, or component patterns without referencing this section.

### 17.1 Color Palette (from `src/theme/tokens.ts`)

| Token | Dark Value | Usage |
|---|---|---|
| `panel` | `#1e1e1e` | Primary background |
| `panelElevated` | `#252526` | Raised surfaces (cards, modals, inspectors) |
| `border` | `#3e3e3e` | Default borders |
| `borderStrong` | `#52525b` | Emphasized borders (active panels, focus) |
| `accent` | `#0078d4` | Primary interactive color — buttons, sliders, active states, selection |
| `accentSoft` | `#5aa7ff` | Secondary accent — hover states, links |
| `eyebrowBrand` | `#f4d08a` | Gold brand accent — section headers, FX chain cables, premium badges |
| `textPrimary` | `#ffffff` | Headings, labels |
| `textSecondary` | `#dddddd` | Body text |
| `textMuted` | `#888888` | Placeholder text, disabled states |
| `textTertiary` | `#94a3b8` | Subtle labels, hints |
| `success` | `#4ade80` | Success indicators |
| `warning` | `#f59e0b` | Warning indicators |
| `error` | `#ef4444` | Error indicators, delete actions |
| `cardBg` | `#2a2a2a` | Card backgrounds (home screen project cards) |
| `menuBg` | `#2d2d2d` | Dropdown/context menu backgrounds |

**Sidebar** uses a separate gradient palette:
| Token | Value | Usage |
|---|---|---|
| `sidebar.bgStart` | `#1b1c22` | Sidebar gradient top |
| `sidebar.bgEnd` | `#17181d` | Sidebar gradient bottom |
| `sidebar.text` | `#9aa3b2` | Inactive nav item text |
| `sidebar.checkedStart` | `#1d2a3a` | Active nav item gradient start |
| `sidebar.checkedEnd` | `#222733` | Active nav item gradient end |

### 17.2 Visual Identity Rules

1. **Dark-first.** The app is designed dark. Light theme exists but is secondary. All new UI should be designed and tested dark-first.

2. **Gold = brand / premium / signal flow.** Use `eyebrowBrand` (#f4d08a) for:
   - Section/module header text (e.g. "BEAT LAB", "FX CHAIN")
   - FX chain cables and signal flow lines
   - AI co-director indicators (sparkle icon, "AI" badges)
   - Credit-related accents
   - Do NOT use gold for generic buttons or interactive elements

3. **Blue = interactive.** Use `accent` (#0078d4) for:
   - Buttons, toggles, sliders, active tabs
   - Selected/focused states
   - Playhead, selection rectangles
   - Progress bars

4. **Per-track colors.** Beat Lab uses unique hex colors per track (defined in `src/lib/beatlab/trackColors.ts`). These appear on mixer dots, step sequencer row labels, pad borders, and piano roll notes. Other modules that have track/layer concepts should follow the same pattern.

5. **Modular hardware aesthetic.** The FX chain established a visual language:
   - Rounded-corner module panels with header bars
   - Rotary knobs (SVG, 270° arc) for parameter controls
   - IN/OUT port circles with bezier cable connections
   - Enable/disable toggles on modules
   - This aesthetic should extend to the Synth Editor, Sound Lab effects, and any new "rack" style panels

6. **Home screen style.** The home screen uses:
   - Large centered "ATLAS STUDIO" branding with subtle animated wave lines behind it
   - Pill-shaped module quick-links in a horizontal row
   - Project preset cards with icon + title + subtitle, subtle gradient borders
   - "Recent Projects" as a horizontal scrollable card row with gradient thumbnail backgrounds
   - This sets the tone: polished, calm, professional — not flashy or toy-like

7. **Typography.**
   - System font stack (no custom fonts loaded)
   - Module titles: uppercase, letter-spaced, gold (`eyebrowBrand`)
   - Section headers: semibold, white
   - Body text: regular, `textSecondary`
   - Labels/hints: small, `textMuted` or `textTertiary`

8. **Component patterns already established:**
   - `ResizableSplit` — draggable panel dividers (use in all multi-panel layouts)
   - `BottomDock` — tabbed bottom panels (use for secondary tools in each module)
   - `Knob` — SVG rotary control (use for all continuous parameters)
   - `CenterView` — tab switcher for main content area (use for view mode switching)
   - Slider bars with blue (#0078d4) fill and circular thumb
   - Pill-shaped tab selectors (e.g. "Steps" / "Piano Roll", "808" / "Trap" / "Lo-Fi")

9. **No emoji in production UI.** The current sidebar uses emoji as placeholder icons. For v1, replace with SVG icons from a consistent icon set (Lucide recommended — lightweight, MIT licensed, good coverage). Emojis are acceptable only during development as placeholders.

10. **Spacing and density.** The UI is information-dense like a DAW, not spacious like a marketing page. Panels are compact. Controls are close together. This is intentional — intermediate creators expect tool density.

### 17.3 Applying to New Modules

**Image Lab** must use:
- Dark canvas background (`panel`)
- Element inspector in `panelElevated` with `border` dividers
- Layer panel matches mixer strip styling (compact rows, small controls)
- Template gallery uses card grid matching home screen project card style
- AI actions get gold sparkle badge + credit cost in `eyebrowBrand`

**Sound Lab** must use:
- Track lanes match Splice Lab's existing waveform display style
- SFX browser uses same card/list hybrid as current Audio Screen
- Voiceover recording controls reuse transport bar pattern from Splice Lab
- Effects panels reuse the modular FX chain aesthetic from Beat Lab

**Video Studio** additions must use:
- AI assembly panel matches inspector panel styling
- Recording tab reuses existing Video Spot layout, just embedded as a tab
- Beat sync controls reuse transport bar + slider patterns

**Credits screen** must use:
- Plan cards match home screen project card style (gradient borders, cardBg background)
- Usage history table: compact rows, `textSecondary` for data, `textMuted` for labels
- Credit balance uses large gold (`eyebrowBrand`) number

---

## 18. Deployment & Distribution

### 18.1 Build

```bash
npm run dist         # electron-vite build + electron-builder (NSIS installer)
npm run dist:appx    # electron-vite build + electron-builder (MSIX for Microsoft Store)
```

Outputs:
- `release/Atlas Studio Setup.exe` — NSIS installer for direct download
- `release/AtlasStudio.appx` — MSIX package for Microsoft Store submission
- Future: `.dmg` for macOS (v1.1, per Decision 22.6)

### 18.2 Auto-Update

Microsoft Store handles updates automatically for Store-distributed builds. For direct-download installs, auto-update is **not included** in v1. Manual download for new versions. Auto-update via electron-updater is v1.1 for direct-download users.

### 18.3 First-Run Experience

1. App launches → Home screen with empty state
2. Welcome modal: "Welcome to Atlas Studio!" — no API key setup needed (Hellebrand key is built in, per Decision 22.1)
3. Grant 10 free credits automatically
4. Show quick-start cards: "Make a Beat", "Edit a Video", "Create a Graphic", "Work with Audio"
5. Each card opens the respective module with a guided empty state
6. AI features work immediately — user can spend their 10 free credits without any configuration

---

## 19. Documentation to Produce

In `/docs/`:

| Document | Purpose |
|---|---|
| `user-guide.md` | End-user guide: each module's features, workflows, keyboard shortcuts |
| `ai-co-director.md` | How the AI co-director works, what each AI action does, credit costs |
| `credits-and-billing.md` | Credit tiers, pricing, how to purchase, usage tracking |
| `keyboard-shortcuts.md` | All keyboard shortcuts by module |
| `sample-library.md` | Built-in sample list, how to import custom samples, supported formats |
| `synth-presets.md` | Factory synth presets with descriptions and parameter values |
| `deployment.md` | How to build, package, and distribute |

---

## 20. Definition of Done

A feature/PR is done when:
- [ ] All new code has unit tests (written alongside the feature, not deferred)
- [ ] Existing tests still pass (`npm run test:run`)
- [ ] No new TypeScript compiler errors
- [ ] No new console warnings/errors in the running app
- [ ] AI actions show credit cost before execution
- [ ] AI actions handle errors gracefully (no unhandled rejections, no silent failures)
- [ ] New assets are registered in the asset library
- [ ] State is persisted to SQLite (survives app restart)
- [ ] Undo/redo works for all user actions in the module
- [ ] The feature is manually tested in the running Electron app
- [ ] PR description explains what changed and why
- [ ] React error boundary wraps the module screen (see Section 20.1)

### 20.1 Error Boundary Strategy

Each module screen is wrapped in a React error boundary so that a crash in one module does not take down the entire app.

```typescript
// src/components/shared/ModuleErrorBoundary.tsx
// Catches render errors, shows "Something went wrong in [module]. [Reload Module]" with option to navigate home.
// Logs error to console and (future) telemetry.
```

**Boundary placement:**
| Screen | Boundary |
|---|---|
| `BeatLabScreen` | Wraps entire Beat Lab |
| `VideoStudioScreen` | Wraps entire Video Studio |
| `ImageLabScreen` | Wraps entire Image Lab |
| `SoundLabScreen` | Wraps entire Sound Lab |
| `HomeScreen` | Wraps content feed + project cards (not the quick actions) |

### 20.2 Project Auto-Save

All module screens auto-save project state to SQLite on a 30-second debounced interval and on `beforeunload`. Dirty state is tracked per-module via a `isDirty` flag that flips on any user edit and resets on save.

### 20.3 Keyboard Shortcuts

Each module defines shortcuts in a `shortcuts` map passed to the existing `useKeyboardShortcuts` hook. New modules must document their shortcuts in `docs/keyboard-shortcuts.md`.

**Required shortcuts for new modules:**
| Module | Shortcut | Action |
|---|---|---|
| Image Lab | `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo |
| Image Lab | `Delete` / `Backspace` | Delete selected element |
| Image Lab | `Ctrl+D` | Duplicate selected element |
| Image Lab | `Ctrl+A` | Select all elements |
| Image Lab | `Ctrl+E` | Export |
| Image Lab | `T` | Add text element |
| Image Lab | `R` | Add rectangle |
| Sound Lab | `Space` | Play / Stop |
| Sound Lab | `R` | Start / Stop recording |
| Sound Lab | `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo |
| Sound Lab | `Ctrl+E` | Export mixdown |
| Video Studio | `Ctrl+Shift+R` | Toggle recording panel |

### 20.4 Asset Drag-and-Drop Between Modules

Assets flow between modules via an internal drag-and-drop mechanism using HTML5 Drag API with a custom MIME type:

```typescript
// Drag source (e.g., asset library, content feed, export button):
event.dataTransfer.setData("application/x-atlas-asset", JSON.stringify({
	assetId: string,
	type: "audio" | "video" | "image",
	filePath: string,
}));

// Drop target (e.g., Beat Lab sample pad, Video Studio timeline, Image Lab canvas):
// Check for "application/x-atlas-asset" in dragOver, parse in drop handler.
```

This enables:
- Drag a beat export from Home → Video Studio timeline (as soundtrack)
- Drag an image from Image Lab exports → Video Studio timeline (as still)
- Drag a WAV from Sound Lab → Beat Lab sample pad
- Drag any asset from Content Feed → any module

---

## 21. Build Order (Sprint Plan)

**Testing philosophy:** Tests are written alongside features in every sprint, not deferred. Each sprint's deliverables include unit tests for all new `lib/` and `src-electron/` code. Sprint 9 covers only integration tests, manual QA, and documentation.

### Sprint 0 — Pre-Expansion Refactoring (Prerequisite)

Harden the existing architecture before adding ~70 new files. This sprint produces no new features — it prepares the codebase for scale.

- **Modularize IPC handlers:** Extract `registerIpcHandlers()` in `src-electron/main.ts` (556 lines, 49 handlers) into domain-specific handler modules:
  ```
  src-electron/handlers/
    encoding.ts          ← move existing encoding handlers
    settings.ts          ← move existing settings handlers
    music.ts             ← move existing music handlers
    splice.ts            ← move existing splice handlers
    editor.ts            ← move existing editor project handlers
    videospot.ts         ← move existing recording handlers
    captions.ts          ← move existing caption handlers
    system.ts            ← move existing system/dialog handlers
  ```
  Each module exports a `register(ipcMain: Electron.IpcMain, ...deps) => void` function. `main.ts` calls each register function — no handler logic remains in main.
- **Update `electron.d.ts`:** Replace untyped `AtlasBridge` with the typed `AtlasIpcMap` contract (Section 5.3). Add existing channels to the map with their current argument/return types.
- **Update `preload.ts`:** Auto-derive `ALLOWED_CHANNELS` from the IPC map instead of a manual list.
- **Create test infrastructure:**
  - `tests/helpers/mockBridge.ts` — mock `window.atlas.invoke` for renderer-side unit tests
  - `tests/helpers/mockIpc.ts` — mock `ipcMain.handle` for main-process tests
  - `tests/helpers/testDb.ts` — in-memory SQLite helper for store tests
- **Create `ModuleErrorBoundary` component** (Section 20.1)
- **All existing tests must still pass**

**Files to create:**
| File | Purpose |
|---|---|
| `src-electron/handlers/encoding.ts` | Encoding IPC handlers (moved from main.ts) |
| `src-electron/handlers/settings.ts` | Settings IPC handlers |
| `src-electron/handlers/music.ts` | Music IPC handlers |
| `src-electron/handlers/splice.ts` | Splice IPC handlers |
| `src-electron/handlers/editor.ts` | Editor project IPC handlers |
| `src-electron/handlers/videospot.ts` | Video Spot IPC handlers |
| `src-electron/handlers/captions.ts` | Caption IPC handlers |
| `src-electron/handlers/system.ts` | System + dialog IPC handlers |
| `tests/helpers/mockBridge.ts` | Renderer-side IPC mock |
| `tests/helpers/mockIpc.ts` | Main-process IPC mock |
| `tests/helpers/testDb.ts` | In-memory SQLite test helper |
| `src/components/shared/ModuleErrorBoundary.tsx` | Per-module error boundary |

### Sprint 1 — Foundation (Database + Projects + Assets + AI Skeleton)
- SQLite database setup with better-sqlite3
- Schema creation (projects, assets, credits, settings, sample_library)
- JSON → SQLite migration logic (Section 5.5)
- Project store + asset store (Electron main)
- IPC handler modules for projects + assets (in `src-electron/handlers/`)
- IPC bridges for projects + assets (renderer side)
- useProjects hook + ProjectProvider context
- useAssetLibrary hook
- OpenAI client singleton + AI router skeleton
- Credit store + credit gate
- useCredits hook + CreditsProvider context + CreditBadge component
- useAi hook (Section 6.6)
- Unit tests for all stores, credit gate, and migration logic

### Sprint 2 — Beat Lab: Synth Engine + Sample Library
- Subtractive synth engine (oscillators + filter + ADSR + LFO)
- 20+ factory synth presets
- SynthEditor component
- Wire synth into existing 16-track architecture (Section 8.2.1 integration spec)
- Sample library store + analyzer
- SampleBrowser component
- useSampleLibrary hook
- Unit tests for synth engine, presets, sample analyzer

### Sprint 3 — Beat Lab: Expanded Effects + MIDI Export
- Refactor effects.ts into /effects/ directory
- Build 7 new effects (EQ, chorus, phaser, gate, limiter, sidechain, bitcrusher)
- Update EffectChainPanel with new effect options
- MIDI export
- Update ExportDialog with MIDI option
- Unit tests for each new effect and MIDI export

### Sprint 4 — Beat Lab: AI Co-Director
- Beat Lab AI handler (OpenAI, using GPT-4.1 for structured output)
- AI prompt builders for pattern gen, melody, bass, chords, arrangement
- AiPromptBar component with credit cost badge
- AI response parsers → Beat Lab data structures
- Credit deduction integration via useAi hook
- Section-based arrangement upgrade
- Unit tests for prompt builders and response parsers

### Sprint 5 — Video Studio: Consolidation + AI Assembly
- Rename EditorScreen → VideoStudioScreen
- Merge VideoSpot recording into Video Studio as tab
- AI video assembly handler + panel
- Beat sync module
- Update sidebar navigation
- Unit tests for beat sync and AI prompt/response handling

### Sprint 6 — Image Lab
- ImageLabScreen + useImageLab hook
- Canvas component with drag/resize/rotate
- Element types: text, image, shape, sticker
- Layer panel, inspector panels
- Template gallery with 20+ starter templates
- Export to PNG/JPEG/WebP
- AI image handler (DALL-E 3 integration, per Decision 22.2)
- Keyboard shortcuts (Section 20.3)
- Unit tests for canvas renderer, templates, and export

### Sprint 7 — Sound Lab
- SoundLabScreen (merge AudioScreen + SpliceLabScreen)
- SFX browser with built-in samples
- Voiceover recording panel
- AI audio handler (suggest-from-library mode, per Decision 22.3)
- useSoundLab hook
- Ship built-in SFX library
- Keyboard shortcuts (Section 20.3)
- Unit tests for SFX search and voiceover pipeline

### Sprint 8 — Home Screen + Credits + Polish
- Expand HomeScreen to full dashboard
- Content feed with export history
- Quick actions + AI launchpad
- Asset drag-and-drop between modules (Section 20.4)
- Credits screen with tier display, pack purchase, usage history
- Redeem code flow (stub payment, Stripe-shaped interfaces per Decision 22.5)
- Settings expansion (AI config, audio devices)
- Update sidebar with final nav structure + credit badge
- Project auto-save (Section 20.2)

### Sprint 9 — Integration Tests, QA, Documentation
- Integration tests for cross-module flows (Beat Lab → Sound Lab, Image Lab → Video Studio, AI → credits)
- Manual QA of each module in the running Electron app
- Write documentation (user guide, AI guide, deployment, keyboard shortcuts)
- First-run experience (welcome flow, API key setup, 10 free credits)
- Final polish, bug fixes
- Verify 80% coverage target on `lib/` and `src-electron/`

### Sprint 10 — Built-in Asset Libraries
- Synthesize ~120 drum samples from drumSynth.ts via OfflineAudioContext (per Decision 22.4)
- Synthesize ~30 melodic one-shots from synth engine presets
- Generate ~20 drum loops from sequencer patterns
- Source/create ~60 SFX samples for Sound Lab
- Create 20+ Image Lab templates
- Package samples with the Electron build
- Seed sample_library table on first run

---

## 22. Architectural Decisions (Resolved)

These questions were evaluated before implementation began. Decisions are final for v1.

### 22.1 OpenAI API Key Management
**Decision:** Ship with Hellebrand's API key. Users who purchase a license can optionally use their own key.

**Rationale:** The app must work out-of-the-box with zero setup — especially for free-tier users with 10 credits. A Hellebrand-managed API key is embedded in the app (or fetched from a config endpoint on launch). All AI requests route through the Hellebrand key by default. Users who purchase a "Pro License" can enter their own OpenAI key in Settings to bypass Hellebrand's API and use their own quota. This means:
- The existing `openaiApiKey` field in `SettingsStore` becomes the **user override** key (empty by default)
- A new `hellebrandApiKey` is baked into the build or fetched at startup
- The AI router checks: if user key is set → use it; otherwise → use Hellebrand key
- Credit costs still apply regardless of which key is used (credits track usage, not billing)

### 22.2 Image Generation Model
**Decision:** DALL-E 3 via OpenAI API.

**Rationale:** Single API client (OpenAI) for all AI features simplifies architecture. Local Stable Diffusion requires GPU detection, model downloads (2-7 GB), VRAM management, and Python/ONNX runtime packaging in Electron — massive scope increase for v1. DALL-E 3 quality is sufficient for thumbnails, social graphics, and meme generation.

### 22.3 SFX Generation Approach
**Decision:** AI suggests from built-in library (option c) for v1. Real generation is v1.1.

**Rationale:** No reliable text-to-SFX API exists via OpenAI. ElevenLabs sound effects API is an option but adds a second API dependency and key. For v1, the AI co-director uses GPT to *search and suggest* from the built-in SFX library based on the user's text description. This gives a useful AI experience without generation infrastructure. Update Sound Lab AI actions accordingly:
- "Generate SFX" → renamed to "Find SFX" (searches library, costs 1 credit instead of 3)
- Real AI SFX generation via ElevenLabs or AudioCraft is deferred to v1.1

### 22.4 Sample Licensing
**Decision:** Hybrid — synthesize from drumSynth.ts + bundle existing free samples.

**Rationale:** Two sources combined:
1. **Synthesized samples:** `drumSynth.ts` already produces 80 drum sounds across 5 kits. Render these to WAV via `OfflineAudioContext` — zero legal risk, consistent quality. The new synth engine (Sprint 2) can also render melodic one-shots.
2. **Free sample collection:** The owner has an existing collection of free/royalty-free samples that can be bundled. Additional free samples can be sourced as needed to fill gaps in categories (percussion, FX, loops).

Sprint 10 combines both sources, organizes by category, and packages them with the Electron build.

### 22.5 Payment & Distribution
**Decision:** Microsoft Store distribution with Store IAP for credit purchases.

**Rationale:** Distributing through the Microsoft Store gives Atlas Studio wider discovery, automatic updates, and native Windows Store in-app purchase (IAP) for credits. The 15% revenue share is offset by discoverability and trust. For v1, the credit purchase flow is stubbed with a "Redeem Code" input — but the data model (credit ledger, balance tracking, tier management) should be architected to slot in Store IAP when ready. The packaging step uses `electron-builder`'s `appx` target to produce an MSIX package for Store submission.

**Future:** A mobile companion app (v2+) will handle iOS/Android stores separately. macOS distribution is v1.1 (see 22.6).

### 22.6 macOS Support
**Decision:** Explicitly v1.1. Windows-only for v1, distributed via Microsoft Store.

**Rationale:** Focus all QA and testing effort on Windows + Microsoft Store submission. electron-builder already supports macOS via `--mac` flag — the code change is minimal, but testing, code signing (Apple Developer account), notarization, and DMG packaging are non-trivial. Ship Windows v1 via Microsoft Store, validate, then add macOS + Mac App Store.

### 22.9 Mobile Strategy
**Decision:** Companion app in v2+. No mobile for v1.

**Rationale:** A full mobile DAW is unrealistic (Web Audio API limitations, screen real estate, touch input for piano roll/timeline). A lightweight companion app for v2+ would cover: browse projects, preview exports, manage credits/subscription, and push assets to the desktop app. The v1 API (projects, assets, credits) should be designed so a mobile client can consume it later — this means clean IPC contracts that could be fronted by a REST API in v2.

### 22.7 Video Format Support
**Decision:** MP4 (H.264), MOV, WebM, and AVI on day one.

**Rationale:** Maximum compatibility from launch. FFmpeg handles all four formats with no extra configuration. FFprobe media probing (already implemented) auto-detects format and codec. AVI is legacy but still common enough in user collections to warrant support — it costs nothing extra to include.

### 22.8 AI Model Routing
**Decision:** Route by task type — GPT-4.1 for structured output, GPT-4o for text.

**Rationale:** Pattern generation, arrangement creation, and video assembly require reliable JSON schema adherence — GPT-4.1 excels here. Text suggestions, chord names, captions, and descriptions are cheaper and faster with GPT-4o. Model selection is handled by the AI router in the main process (see Section 6.7). The renderer always sends the same `AiRequest` shape — it never specifies a model.
