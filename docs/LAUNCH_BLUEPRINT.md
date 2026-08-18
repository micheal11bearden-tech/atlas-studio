# ATLAS STUDIO — Launch blueprint (full)

> **Purpose:** A single, **uncut** engineering and product plan for taking **atlas-studio-v2** from “it runs in dev” to a **defensible public launch** (shippable binary, supportable, legally coherent). This is the kind of document a full‑stack or platform lead would write so the team shares one definition of “ready.”
>
> **How to use it:** Check off or date items in your issue tracker. Update `../READINESS.md` when a phase or major subsection actually moves. This file is the **narrative**; the tracker stays **scannable**.

**Document version:** 1.0  
**Last updated:** 2026-04-27

---

## 0. What “launch” means (set this first)

“Launch” is not “the repo builds.” A useful definition for an Electron + React desktop app like this one is:

> **Public launch =** a **named version** of the app, distributed as a **signed** (where applicable) **Windows** installer and/or signed executable, with a **documented** feature set and **known limitations**, **published** support and legal pages, and **at least one** path for users to report issues.

**Why it matters:** Marketing, support, and engineering all anchor on the same “done.” “Full feature parity with CapCut” is a **different** milestone than v0.1. Mixing the two in one launch causes bad reviews, refunds, and burned trust.

**Product truth for *this* codebase (as of this writing):** The export pipeline is **video-first** and outputs **WebM** via the WebCodecs/segment cache path. **Images-only** projects do not currently produce a WebM on the same path as multi‑clip video timelines. If v0.1 does not include image/meme export, that must appear in the **v0.1 scope** and in **in-app and marketing copy** so users are not surprised.

---

## Phase A — Product and scope (before writing more “launch” code)

**Canonical v0.1 scope (implemented in-repo):** [docs/V0_1_SCOPE.md](V0_1_SCOPE.md) — Must / Should / Won’t, non-goals, user stories, minimum system spec, one-sentence positioning.

This phase reduces scope creep and sets acceptance criteria for everything else (QA, support, GTM).

### A1. Write a v0.1 (or 1.0) scope document

- **Contents:** *Must have* (required for the word “launch” to be used), *Should have* (if time), *Won’t have* in this version.
- **Format:** A short page is enough. Store it in-repo (e.g. the same `docs/` folder) or a wiki—link it from `../READINESS.md` under *Links*.

### A2. Explicit non-goals

- List what you are **not** shipping in the first public version (e.g. mobile, cloud sync, template marketplace, certain codecs). Non-goals are as important as goals for review scores and support load.

### A3. User stories for the happy path

- Example structure: *As a user, I can import a supported video, see it on the timeline, wait for encoding to complete, export a WebM to a path I choose, and get clear errors if something fails.*
- **Acceptance tests** in QA (Phase B) should map **one to one** to these stories. If a story is not testable, it is not “must have.”

### A4. Minimum system specification

- **OS:** e.g. Windows 10/11 (Electron bundles Chromium, so no external WebView dependency).
- **RAM:** e.g. minimum 8 GB if you test only on 16 GB, say that honestly or raise the bar.
- **Storage:** e.g. cache under app local data—state approximate disk use for a “typical” project.
- **GPU:** “Integrated GPU sufficient” or “dedicated recommended for 4K” if you have evidence.

This text becomes **store listing**, **landing page “Requirements”**, and **support** triage. Guessing here creates bad reviews.

### A5. One-sentence “why this exists”

- Write one line: why download **this** vs a web editor, vs another desktop tool. Drives home page, README, and press. It does not need to be perfect; it must be **true**.

---

## Phase B — Application quality (what the user actually experiences)

**Operational checklist:** [docs/PHASE_B_QA_CHECKLIST.md](PHASE_B_QA_CHECKLIST.md) — B1–B7 checkboxes, US-01–US-06 traceability, sign-off.

Quality here means **reliability**, **clarity**, and **predictable resource use** on target machines.

### B1. Cold start and first paint

- **Targets:** App window appears within a tolerable time on a *mid* machine (define seconds or “under X seconds” in your v0.1 spec).
- **No permanent white/blank main area** without a loading state; if the WebView fails, show a user-visible error and a “copy log” or “open logs folder” if you add that (see Phase C).
- **Reason:** First impression is the whole funnel for organic installs.

### B2. Import and media matrix

You are not “done” until you have a **test matrix** and have run it on **real** files, not one demo clip.

- **Formats:** e.g. H.264 + AAC in MP4, common phone exports; variable frame rate vs constant frame rate; short clips; long (stress) files; 1080p and 4K if you claim support.
- **Edge and failure cases:** Truncated/corrupt file (must not crash; must show a clear error); permission denied on import path; very long paths on Windows; non-ASCII file names.
- **Reason:** The pipeline touches decode, `convertFileSrc`, `Video` elements, and cache keys—any of these can fail per user.

### B3. Encode and export

- **Progress:** The user can tell work is happening (per-clip or global—whatever you implement), not a silent multi‑minute block.
- **Cancel:** If you have long encodes, **cancel** is a “should have” for v0.1 or v0.1.1; if not, document that export cannot be cancelled.
- **Failure:** All failure modes surface **in the UI** (you have started this with error state + messaging); do not rely on console only for a paying user.
- **Export content:** Reiterate: **WebM** output and **video timeline**—document what happens with **images only** in product copy and help text.

### B4. Disk, cache, and data hygiene

- Segment cache and indices live under app **local** data in this design.
- **Decide and document:** whether users can “Clear cache” from Settings, what is deleted, and whether old projects are orphaned.
- **Reason:** “It ate all my disk” is a one-star review; “here is how to clear 2 GB” is supportable.

### B5. Empty and intermediate states

- **No files imported.**
- **Only images, no video** (if export is video-only, the UI should already steer users—re-read Editor + export copy).
- **Encoding in progress** (partial readiness).
- **Export in progress.**
- Every state should have a **next action** or a **constraint explained in plain language**—not a dead, gray control with no explanation.

### B6. Full navigation smoke test

- Routes in this app include (from `App.tsx`): **Home, Video Studio (`/editor`), Audio, Beat Lab, Splice Lab (`/splice`), Subscriptions, Settings**. Video Spot was merged into Video Studio in Sprint 5.
- **Action:** For launch, every route is clicked through on a **release** build; no unhandled errors in the happy path, no console spam that indicates broken hooks or missing data.
- **Reason:** A polished editor with a broken “Subscriptions” page still erodes trust.

### B7. Memory and long sessions

- **Scenario:** Import several videos, run multiple encodes, export, leave the app open, repeat.
- **Watch for:** **Leaks** in workers, `Video` elements, or retained **blob URLs**; unbounded in-memory growth in the queue or progress maps.
- **Reason:** “Works for five minutes, dies after an hour” is a classic desktop bug.

---

## Phase C — Technical hardening (full-stack plus native)

This phase is about **security**, **reproducible builds**, and **operational honesty** (what the app can and cannot do in production).

### C1. Release build sanity

- **Action:** `npm run dist` (electron-vite build + electron-builder) on a **clean** environment, not only the machine that has been dev’ing for months.
- **Artifacts:** Know where installers land under `release/` and attach them to a release with **version** and **checksums**.

### C2. Content-Security-Policy (CSP)

- **Current state:** CSP is configured in the Electron main process (e.g. via `session.defaultSession.webRequest` or `<meta>` tag). For launch, **tighten** the CSP for production: limit script sources, style sources, and connect targets to what the built app **actually** needs. Test with both **Vite** dev and **bundled** assets; `atlas-asset://` custom protocol needs explicit allowance.
- **Reason:** The shell is a browser; a loose CSP is an unnecessary attack surface for a desktop app that loads local+remote content.

### C3. Electron context isolation and least privilege

- **Action:** Review `src-electron/preload.ts` — every IPC channel exposed via `contextBridge` should map to a **concrete** feature. The renderer must not have access to Node.js APIs directly; all native access goes through the preload allowlist.
- **Reason:** Over-broad preload exposure is a security and compliance talking point; tightening early is easier than after launch.

### C4. Bundle identifier and store naming

- **electron-builder** uses `appId` from `package.json` build config (currently `com.atlas-studio.app`). Even for a **Windows-first** launch, verify the identifier is appropriate so a future macOS build does not require a breaking change.

### C5. Auto-update (optional for first launch)

- **Electron** supports auto-update via `electron-updater` when configured; that adds signing, update servers, and failure modes.
- **v0.1 option:** **Manual** install only (user downloads a new EXE/MSI from your site) and add auto-update in 0.2 once trust and signing are solid.
- **If you do ship updater in v0.1:** it becomes a full **sub-project**: hosting, signature verification, rollback plan.

### C6. Telemetry, crash reporting, and supportability

- **Minimum viable:** In-app or Help menu: **”Copy system info + app version”** and **path to log files** (Electron main process log locations, per your support doc).
- **Stronger option:** **Opt-in** crash reporting (e.g. Sentry) with a **Privacy policy** that states what is sent, when, and how to turn it off.
- **Reason:** You cannot improve what you cannot see; you also cannot break user trust with silent exfiltration.

### C7. Licensing and media stack

- You currently rely on **WebCodecs** / **WebM** / **VP8 or VP9** in the worker path, not a bundled **FFmpeg** binary **as of this writing**—re-verify on each release. If you **add** FFmpeg or other binaries later, the **compliance** section (E5 / legal) expands (LGPL/GPL/patent nuance, attribution).

---

## Phase D — Build, sign, and ship the binary

“Ship” is a **pipeline**, not a single build command on a laptop.

### D1. Versioning contract

- **Single source of truth** for the user-visible version: `package.json` `version` field. electron-builder reads it automatically. Mismatch = wrong About box, wrong bug reports, wrong update matching.

### D2. Continuous integration (CI)

- **Minimum:** On every push to `main` (or on tags): `npm ci`, `npm run build` (electron-vite/TS), `npm run test:run` (Vitest). For distribution builds: `npm run dist` (electron-vite build + electron-builder) on **windows-latest**.
- **Why:** Catches “works on my machine” before users do.

### D3. Windows code signing (Authenticode)

- **Unsigned** binaries trigger **SmartScreen** warnings and are harder for schools and businesses to allow.
- **Action:** Purchase or obtain a **signing certificate**; sign the **main executable and installer** as your tooling supports; document the SHA-256 of released files next to the download.
- **Reason:** This is the difference between “feels like a real product” and “random EXE from the internet.”

### D4. Installer and lifecycle

- **Test:** **Install** on a clean VM; **open** the app; **uninstall**; ensure no services left behind, or document optional cache left on disk and how to remove it.
- **Upgrade:** When v0.1.1 exists, test **install over** v0.1 without user data loss (where data lives must be version-stable by design).

### D5. Release artifacts and release notes

- For each public version: **installer(s)**, **checksums**, **release notes** (user-facing: what changed, what broke, what to do if upgrade fails).
- **Changelog** in-repo (`CHANGELOG.md`) helps power users and links from GitHub Releases.

### D6. Staged rollout (strongly recommended)

- **Order:** Internal dogfood → small trusted beta (10–100 users) → wider public. Collect **crash/feedback** before spending on ads or a big “launch day.”
- **Reason:** One catastrophic bug at scale is worse than a two-week delay.

---

## Phase E — Legal, privacy, and support (required for a serious public offering)

Omit this only for **fully private, non-distributed** builds. The moment you **distribute** or **charge**, this matters.

### E1. Privacy policy

- State what runs **fully locally** (editing, cache paths) and what, if anything, is sent over the network (updates, optional analytics, any AI API in the future). If **nothing** is sent, say that explicitly. Link this from the app **Settings** or **About** and from the website download page.

### E2. Terms of use

- For **as-is** software, limitation of liability, and acceptable use. If there is a **Subscription** (your app has a **Subscription** route), you need terms that cover **payment**, **refunds** (jurisdiction-dependent), and **account** lifecycle unless subscriptions are not yet real—in which case **hide** or **disable** the route until the legal side matches the UI.

### E3. Subscriptions and payments (if real)

- **Integrate** a real **payment provider** (Stripe, Paddle, etc.), proper **receipts**, and **compliance** (tax/VAT, regional rules) as your counsel advises. A “Subscribe” button without backend + legal is worse than no button.

### E4. Third-party and open-source compliance

- Maintain a `LICENSE` for **your** code and a **third-party** notices file or `NOTICE` for **Electron, React, Vite, plugins, icons, fonts**—the usual OSS hygiene. **CI** can run a license check so you do not miss a copyleft edge case when you add a dependency.

### E5. Support channel

- One clear path: **email**, **Discord**, **GitHub Issues**, or in-app “Feedback” that creates a ticket. **Support** must know where to send users for “it crashes on import” and “where is my file.”

---

## Phase F — Distribution and go-to-market (GTM)

Engineering can build the perfect EXE; if nobody finds it or understands it, the launch is still a failure in **business** terms.

### F1. Landing page

- **One primary CTA:** Download for Windows. **System requirements** and **version** and **link to** privacy/terms.
- **Short demo** (30–60s) showing: import video, edit minimally, export WebM. Truthful to v0.1.

### F2. Distribution choice

- **Direct download** (signed EXE/MSI on your site) vs **Microsoft Store**. Store adds packaging rules, store fees, and review time; direct download is faster but you own trust via signing and your domain.

### F3. Public changelog

- **CHANGELOG.md** or GitHub **Releases** with the same user-facing text as your marketing email / tweet.

### F4. In-app onboarding

- First run: 3–5 steps or a single “Start here” screen that matches **A3** and the **v0.1** story—especially: **add a video to export** if that is the supported path.

---

## Phase G — “Next masterpiece” (post v0.1, strategic, not a launch blocker)

These items align with a longer product vision (the gap tables you have seen elsewhere) but are **separate** from a minimal, honest first launch.

- **G1. WebGPU or equivalent GPU preview** — perceived performance and “modern” feel; larger engineering investment.
- **G2. Image/meme or static export path** — if the product vision includes IG/thumbnails, plan a **separate** pipeline or a clear v0.2 milestone.
- **G3. Template ecosystem** — product, design, and likely **backend** and **UGC** moderation—multi-quarter.
- **G4. Mobile** — different delivery, store rules, and often a **separate** UI shell; treat as a different program of work, not a checkbox on the desktop v0.1.

---

## Suggested order of work (sprints, dependency order)

1. **Phase A** — lock scope, non-goals, and user stories. Nothing else is stable without this.
2. **Phase B** — run the import/encode/export matrix; fix the worst user-visible bugs. Parallel: **B6** navigation smoke.
3. **Phase C2–C3** and **C1** — CSP, capabilities, clean release build.
4. **Phase D1–D4** — CI, signing, installer testing on a **VM**.
5. **Phase E** — privacy, terms, support path (and subscriptions only if you truly go live with billing).
6. **Phase F** — landing page, changelog, GTM, staged rollout.
7. **Phase G** — as roadmap items after a stable v0.1 in the field.

This order avoids polishing GTM (F) before the binary (D) is signed and testable, and avoids legal text (E) that does not match the actual app behavior (B + C).

---

## Where *this* repository stands (snapshot for alignement)

- **In place already:** Electron + React + TypeScript, routing, editor pipeline (encode queue, WebCodecs worker, segment cache, WebM export, Electron IPC for dialog/fs/shell, export error UX improvements). Backend in `src-electron/`, preload context bridge, `atlas-asset://` custom protocol. **Since initial writing:** SQLite persistence (6 tables), Beat Lab DAW (synth engine, 12 effects, MIDI export, AI co-director), Video Studio (merged editor + camera recording, AI assembly, beat sync), credit system, project/asset management. 339 tests across 19 files.
- **Typical work before a “public” label:** Tighten **CSP** and preload scope, **sign** Windows artifacts, run **B** in full, align **A** with what is actually implemented, and ship **E** + **F** if the binary is public.

When a major block above is done, update `../READINESS.md` (Snapshot, Shipped, or Session notes) so Cursor sessions and humans share one current picture.

---

## Appendix — quick reference: files that often change at launch time

| Area | Project paths (typical) |
|------|-------------------------|
| Electron main process | `src-electron/main.ts` |
| Electron preload (IPC) | `src-electron/preload.ts` |
| Build + distribution | `package.json` (scripts + electron-builder config), `electron.vite.config.ts` |
| Frontend build | `package.json`, `electron.vite.config.ts` |
| Readiness (short) | `../READINESS.md` |
| This blueprint (long) | `docs/LAUNCH_BLUEPRINT.md` (this file) |

---

*End of full launch blueprint.*
