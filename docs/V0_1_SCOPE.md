# Atlas Studio — v0.1 product scope

**Document version:** 1.0  
**Last updated:** 2026-04-27

This page is the **canonical v0.1 scope** for Atlas Studio (atlas-studio-v2). It implements [LAUNCH_BLUEPRINT.md](LAUNCH_BLUEPRINT.md) **Phase A** (A1–A5). Section 0 of that blueprint defines what “public launch” means for this product; Phase B onward turns the items below into QA, hardening, and distribution work.

---

## Definition of launch (v0.1)

Paraphrased from [LAUNCH_BLUEPRINT.md](LAUNCH_BLUEPRINT.md) §0: a **named v0.1** of the app, distributed as a **signed** Windows installer or executable where applicable, with a **documented** feature set and **known limitations**, **published** support and legal touchpoints, and **at least one** clear path for users to report issues.

v0.1 is **not** “feature parity with major web or mobile editors”; mixing that bar with “launch” burns trust.

---

## A1 — Must have (required to call this a v0.1 launch)

| ID | Capability |
|----|----------------|
| M1 | **Desktop shell:** Electron + Vite + React; app window, navigation, and settings accessible without crashes on the happy path. |
| M2 | **Core navigation:** Routes reachable as implemented: Home (`/`), Video Studio (`/editor`), Audio, Beat Lab, Splice Lab (`/splice`), Subscriptions, Settings. Video Spot merged into Video Studio as of Sprint 5. |
| M3 | **Video editor (core):** Media pool and timeline oriented around **video** clips; user can build a timeline suitable for export. |
| M4 | **Encode pipeline:** WebCodecs-based worker path with queue/segment cache behavior sufficient to produce segments for export. |
| M5 | **Export:** User can export timeline output as **WebM** via the supported pipeline, choose a save location (Electron dialog via IPC), and receive clear **in-UI** success or error feedback—not console-only errors. |
| M6 | **Post-export UX:** After a successful export, user can **reveal the file in Explorer** where that command is implemented. |
| M7 | **Export precondition (explicit):** WebM export on the current pipeline requires **at least one video clip** on the timeline. **Image-only timelines do not produce a WebM on this path in v0.1.** Product copy, empty states, and help text must reflect this so users are not surprised (aligns with [READINESS.md](../READINESS.md) and blueprint §0 product truth). |

---

## A1 — Should have (if time before launch; not launch blockers)

| ID | Capability |
|----|----------------|
| S1 | **Export cancel:** User can cancel a long-running export without restarting the app (if not shipped, document “no cancel” for v0.1). |
| S2 | **Image / meme → WebM:** Treat as **stretch** for v0.1; if not shipped, remains documented under Must have M7 and Phase B empty states. |
| S3 | **Cache hygiene:** User-facing “clear cache” or documented manual cache cleanup (blueprint B4)—reduces support risk. |
| S4 | **Deeper format matrix:** Broader QA on import formats beyond the Phase B minimum (see blueprint B2). |

---

## A1 — Won’t have (this version)

| ID | Item |
|----|------|
| W1 | **Mobile** clients |
| W2 | **Cloud sync** or multi-device project sync |
| W3 | **WebGPU / GPU compositor preview** as a shipped, marketed feature |
| W4 | **WebM export from image-only timelines** (covered by M7; may move to Should/Must in a later version) |
| W5 | **Template marketplace**, third-party plugin store, or social publishing integrations |

---

## A2 — Non-goals (why we’re not shipping these in v0.1)

- **Mobile / cloud (W1–W2):** Each implies security, sync semantics, accounts, and support load unrelated to proving the desktop video pipeline and export story.
- **WebGPU preview (W3):** Valuable for “modern feel” but a large engineering and QA surface; shipping half-baked GPU paths increases crash and driver-variance risk before the core export story is boringly reliable.
- **Image-only WebM (W4):** Current architecture is **video-first**; shipping silent failure or misleading export for stills-only projects would hurt reviews. v0.1 either documents the constraint clearly (required) or defers image export to a later milestone (see S2).
- **Marketplace / plugins (W5):** Distribution, moderation, and compatibility promises are out of scope for a first public binary.

**Alignment with [READINESS.md](../READINESS.md) open questions:** “Power-user desktop vs mobile-first” remains a **strategic** product direction question; **v0.1 is explicitly desktop-first** (non-goals W1–W2). A future mobile-first pivot would be a **new** scope document and major version planning, not a silent extension of v0.1.

---

## A3 — User stories (happy path + critical constraints)

Each story includes **Acceptance** bullets intended to map **one-to-one** to Phase B manual QA (see [LAUNCH_BLUEPRINT.md](LAUNCH_BLUEPRINT.md) Phase B).

### US-01 — First run / home

- **As a** new user, **I want** to open the app and land on a clear primary surface **so that** I know where to start.
- **Acceptance:**
  - App window appears; default route is usable without an unhandled error on first paint.
  - No indefinite blank main content without loading or copy (Phase B1).

### US-02 — Import video

- **As a** user, **I want** to import supported video file(s) **so that** they appear in the media pool / editor workflow.
- **Acceptance:**
  - Supported file(s) appear in the pool or timeline path the product uses for video.
  - Unsupported or broken files fail with a **visible** error, not a silent no-op (Phase B2).

### US-03 — Encode / readiness visible

- **As a** user, **I want** to see that encoding work is happening **so that** I don’t think the app is frozen.
- **Acceptance:**
  - During encode, UI reflects progress or intermediate state consistent with the implementation (per-clip or global).
  - No silent multi-minute block without feedback (Phase B3).

### US-04 — Export WebM to disk

- **As a** user with **at least one video clip** on the timeline, **I want** to export WebM to a path I choose **so that** I can use the file outside the app.
- **Acceptance:**
  - Save dialog completes; file is written; user sees success feedback.
  - Where implemented, user can open Explorer at the export location (Phase B3, READINESS shipped behavior).

### US-05 — Export / encode failures

- **As a** user, **when** export or encode fails, **I want** a clear message **so that** I can retry or fix inputs.
- **Acceptance:**
  - Errors appear in the UI; user is not expected to open devtools for the primary message (Phase B3).

### US-06 — Images-only timeline (constraint)

- **As a** user who only added images (no video), **I want** the product to **explain** why WebM export isn’t available (or to export if we later promote S2 to Must) **so that** I’m not misled.
- **Acceptance (v0.1):** Constraint is stated in-app (buttons disabled with reason, banner, or equivalent) per Phase B5; marketing and store copy align with M7.

---

## Traceability — stories to Phase B

| Story ID | Primary Phase B anchors |
|----------|-------------------------|
| US-01 | B1 Cold start, B6 Navigation smoke |
| US-02 | B2 Import and media matrix |
| US-03 | B3 Encode and export (progress) |
| US-04 | B3 Encode and export (success path), B7 Long sessions (spot-check) |
| US-05 | B3 Failure surfacing |
| US-06 | B5 Empty and intermediate states |

Detailed test steps live in Phase B of [LAUNCH_BLUEPRINT.md](LAUNCH_BLUEPRINT.md) (to be broken into a checklist doc if the team prefers).

---

## A4 — Minimum system specification (v0.1)

| Dimension | Requirement / guidance |
|-----------|-------------------------|
| **OS** | **Windows 10 (64-bit) or Windows 11.** Electron bundles Chromium, so no external WebView2 dependency is required. |
| **RAM** | **Minimum 8 GB** system RAM for stated support; **16 GB recommended** for comfortable 1080p editing and headroom for browser-like memory behavior in long sessions. (Honest bar: team primarily develops on 16 GB+.) |
| **CPU** | 64-bit x64 processor; no exotic ISA requirement for v0.1. |
| **GPU** | **Integrated GPU is sufficient** for typical 1080p workflows supported in v0.1. **4K or heavy multitasking:** discrete GPU recommended; do not claim frictionless 4K on all integrated GPUs without Phase B evidence. |
| **Disk** | Enough free space for install plus **working cache** under app local data (segment cache / indices). Footprint **depends on project length, resolution, and number of clips**—give a qualitative line on the landing page (“several GB possible for long projects”) rather than a false single number. |

This block is the source for **store listing**, **landing “Requirements”**, and **support** triage.

---

## A5 — Why this exists (one sentence)

**Atlas Studio is a Windows desktop app for cutting and exporting short video timelines locally—with WebM export and clear errors—so you can work on files on disk without handing your raw cuts to a browser-only editor.**

---

## Document control

| Change | Date |
|--------|------|
| Initial Phase A scope (A1–A5) | 2026-04-27 |
| Update M2 nav: Video Spot merged into Video Studio (Sprint 5) | 2026-05-10 |
