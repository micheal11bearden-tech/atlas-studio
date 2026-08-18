# Phase B — QA checklist (application quality)

**Purpose:** Operationalize [LAUNCH_BLUEPRINT.md](LAUNCH_BLUEPRINT.md) Phase **B1–B7** with checkboxes, owners, and dates. Traceability to [V0_1_SCOPE.md](V0_1_SCOPE.md) user stories **US-01–US-06**.

**How to use:** Run on a **release** build (`npm run dist`) when exercising B3/B5/B6/B7 unless noted otherwise. Record **Pass / Fail / Blocked** and short notes.

| Field | Value |
|--------|--------|
| **Owner** | Micheal Bearden |
| **Date run** | 2026-04-28 |
| **Build type** | dev |
| **Git commit** | 20a355d |

---

## Traceability — user stories

| Story | Summary | Primary Phase B sections |
|-------|---------|---------------------------|
| US-01 | First run / home | B1, B6 |
| US-02 | Import video | B2 |
| US-03 | Encode visible | B3 |
| US-04 | Export WebM | B3, B7 |
| US-05 | Failure messaging | B3 |
| US-06 | Images-only / no video constraint | B5, B3 |

---

## B1 — Cold start and first paint

**Target (v0.1):** Main window visible and interactive within a tolerable window on a mid-tier PC (define seconds here after first measurement: `____` s).

| # | Check | Pass | Notes |
|---|--------|------|-------|
| B1.1 | Cold launch: no permanent white/blank main area without loading or copy | [x] | Home screen renders immediately with heading + 6 presets + recent projects |
| B1.2 | Electron fails to launch: user-visible failure path (not silent hang) | N/A | Electron bundles Chromium; no external runtime dependency |
| B1.3 | First route paints without unhandled error in console (release build) | [x] | 0 errors across all routes (dev build; retest on release) |

---

## B2 — Import and media matrix

Use **real** files (not a single demo clip). Large fixtures: keep paths local or use team storage — do not commit huge binaries without LFS agreement.

| # | Scenario | Pass | Notes |
|---|----------|------|-------|
| B2.1 | H.264 + AAC in MP4 (common) | [ ] | |
| B2.2 | Phone export (e.g. variable frame rate if identifiable) | [ ] | |
| B2.3 | Short clip + long / stress clip | [ ] | |
| B2.4 | 1080p (claimed in min spec) | [ ] | |
| B2.5 | 4K only if you claim it in [V0_1_SCOPE.md](V0_1_SCOPE.md) A4 | [ ] | |
| B2.6 | Truncated/corrupt file → clear error, no crash | [ ] | |
| B2.7 | Permission denied on import | [ ] | |
| B2.8 | Very long Windows path | [ ] | |
| B2.9 | Non-ASCII file name | [ ] | |

---

## B3 — Encode and export

| # | Check | Pass | Notes |
|---|--------|------|-------|
| B3.1 | User can tell encoding is progressing (per-clip or global) | [ ] | |
| B3.2 | **Export cancel:** supported, or documented as not supported for v0.1 | [ ] | |
| B3.3 | Export failures surface **in UI** (not console-only) | [ ] | |
| B3.4 | Successful WebM opens in external player (e.g. VLC) | [ ] | |
| B3.5 | Output is WebM per scope; path chosen via save dialog | [ ] | |

**Copy alignment (US-05 / US-06):** Error when no video on timeline should match product intent:

- Hook message in code: `useExport.ts` — *"No video on the timeline. Add at least one video file… (Photos and audio are not exported to WebM yet.)"*
- Export button `title` when not ready (no encoding backlog): *"Add a video file (not only photos), then wait for encoding"*

| # | Copy / UX check | Pass | Notes |
|---|-----------------|------|-------|
| B3.6 | Click **Export** with **no video** on timeline → red error bar with message above | [ ] | |
| B3.7 | **Images only** in pool → timeline has no video clips; export remains blocked / explains constraint | [ ] | |

---

## B4 — Disk, cache, and data hygiene

**Implementation reference:** Segment cache uses Electron's `app.getPath('userData')` with subdirectory `segment-cache` (see `src-electron/encoding/cache.ts`).

| # | Check | Pass | Notes |
|---|--------|------|-------|
| B4.1 | Documented where cache lives (support / FAQ / Settings) | [ ] | Not yet documented; cache in `app.getPath('userData')/segment-cache` |
| B4.2 | Settings exposes **Clear cache**, OR support doc explains manual delete of `atlas-studio/segment-cache` under app local data | [ ] | IPC endpoints `clear_cache`/`get_cache_stats` exist in main.ts but no UI control in Settings yet |
| B4.3 | Approximate disk impact explained for “typical” vs long projects | [ ] | |

---

## B5 — Empty and intermediate states

| # | State | Pass | Notes |
|---|--------|------|-------|
| B5.1 | **No files imported** — user sees next action (e.g. import) | [x] | Preview: "Import media to get started"; Pool: "Drop media here"; Timeline: "Add clips to start editing"; Status: "No project loaded" |
| B5.2 | **Only images / no video** — constraint visible (toolbar copy + export affordance) | [x] | Export button title="Add a video clip, then wait for encoding" when no video on timeline |
| B5.3 | **Encoding in progress** — progress visible on clips / export label | [ ] | |
| B5.4 | **Export preparing/muxing/writing** — progress or disabled state clear | [ ] | |
| B5.5 | **Export error** — message strip visible (`exportState.status === "error"`) | [ ] | |
| B5.6 | **Export success** — user can locate file (including reveal-in-explorer where implemented) | [ ] | |

### Static verification (repo, no release binary required)

Recorded for automation / review **2026-04-27**:

- [x] **B5.2 / US-06:** Video Studio export button uses `title` *"Add a video file (not only photos), then wait for encoding"* when `!canExport && missingSegments.length === 0` (`VideoStudioScreen.tsx`, renamed from `EditorScreen.tsx` in Sprint 5).
- [x] **B5.5 / US-05:** Error banner renders when `exportState?.status === "error"` and `errorMessage` is set (`VideoStudioScreen.tsx`).
- [x] **Timeline:** Only `type === "video"` items produce `timeline.clips` (`buildVideoTimeline.ts`); images/audio yield **zero** clips — covered by **Vitest** `buildVideoTimeline.test.ts`.

**Manual follow-up on release build:** complete checkboxes B5.1–B5.6 above on an installed artifact.

---

## B6 — Full navigation smoke

Run every route on **release** build; no unhandled errors on happy path; no console spam indicating broken hooks.

| # | Route | Screen | Pass | Notes |
|---|-------|--------|------|-------|
| B6.1 | `/` | Home | [x] | 6 presets, recent projects placeholder, 0 console errors |
| B6.2 | `/editor` | Video Studio | [ ] | Renamed from Editor in Sprint 5; merged recording panel; retest needed |
| B6.3 | `/splice` | Splice Lab | [x] | DAW interface loads with empty state "Import audio files to begin editing"; 0 errors |
| B6.4 | `/audio` | Audio | [x] | Sonic Lab loads with Generate + Library panels; 0 errors |
| B6.5 | `/beat-lab` | Beat Lab | [x] | Drum pads + step sequencer render; 0 errors |
| B6.6 | `/video-spot` | Video Spot (legacy) | [ ] | Route still exists but removed from sidebar nav; renders via RecordingPanel wrapper |
| B6.7 | `/subscriptions` | Subscriptions | [x] | 3 tier cards (Free/Pro/Studio) render; 0 errors |
| B6.8 | `/settings` | Settings | [x] | Theme, API keys, resolution, GPU accel, Reset — all controls present; 0 errors |

### Static verification (routes registered)

Recorded **2026-04-27** from `src/App.tsx`:

- [x] All paths in the table above are declared on `<Route>` elements matching the plan.

**Manual follow-up:** click-through on **release** artifact and tick B6.1–B6.8.

---

## B7 — Memory and long sessions

| # | Check | Pass | Notes |
|---|--------|------|-------|
| B7.1 | Scenario: import several videos → encode → export → repeat **N** cycles | [ ] | |
| B7.2 | No obvious unbounded growth (Task Manager / Performance); note tool used | [ ] | |
| B7.3 | Leave app idle after heavy session — still responsive | [ ] | |

---

## Scheduled runs (B1–B4, B7, full B6)

| Section | Scheduled date | Owner |
|---------|----------------|-------|
| B1 | | |
| B2 full matrix | | |
| B3 edge cases | | |
| B4 support blurb | | |
| B6 full manual smoke | | |
| B7 long session | | |

---

## Automated tests (CI / local)

| Command | Purpose |
|---------|---------|
| `npm run test:run` | Vitest: 339 tests across 19 files (segment key, timeline, synth, presets, effects, MIDI, AI actions, beat sync) |
| `npm run build` | Typecheck + production bundle (electron-vite) |
| `npm run dist` | Full distribution build (electron-vite + electron-builder) |

---

## Sign-off

| Role | Name | Date | Approved |
|------|------|------|------------|
| QA / Engineer | | | [ ] |

When Phase B is complete enough to advance launch readiness, update [READINESS.md](../READINESS.md) Snapshot and Session notes.
