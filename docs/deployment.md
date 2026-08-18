# Deployment Guide

How to build, package, and distribute ATLAS Studio.

---

## Prerequisites

- **Node.js** 20 or later
- **npm** (included with Node.js)
- **Git** for source control
- **Windows 11** (primary target platform)
- **Visual Studio Build Tools** (for native module compilation)

---

## Installation

```bash
git clone <repository-url>
cd atlas-studio-v2
npm install
```

After `npm install`, rebuild the native `better-sqlite3` module for Electron:

```bash
npx electron-rebuild -f -w better-sqlite3
```

This step is required every time you run `npm install` or change Electron versions. Without it, the app will crash on startup with a native module error.

---

## Development

Start the development server with hot reload:

```bash
npm run dev
```

This launches `electron-vite dev`, which starts both the Vite dev server (for the React renderer) and the Electron main process. Changes to renderer code hot-reload instantly; changes to main-process code trigger an automatic restart.

---

## Testing

```bash
npm test              # Start vitest in watch mode
npm run test:run      # Run all tests once
npm run test:coverage # Run tests with coverage report
```

The test suite uses **Vitest** with **happy-dom** for component testing and **@testing-library/react** for React component assertions.

---

## Production Build

Build the renderer and main process for production:

```bash
npm run build
```

This runs `electron-vite build`, which compiles TypeScript, bundles the React app, and outputs:

- `dist/` -- Renderer bundle (HTML, CSS, JS)
- `dist-electron/` -- Main process and preload scripts

---

## Packaging

Build and package into a distributable installer:

```bash
npm run dist
```

This runs `electron-vite build` followed by `electron-builder`, producing an installer in the `./release/` directory.

### Build Configuration

The packaging configuration lives in `package.json` under the `"build"` key:

| Setting | Value |
|---------|-------|
| App ID | `com.atlas-studio.app` |
| Product Name | ATLAS Studio |
| Output directory | `./release/` |
| Windows target | NSIS installer |
| Icon | `build/icon.ico` |

### NSIS Installer Options

- **One-click install** is disabled -- users can choose their installation directory.
- The installer is generated as a standard `.exe` setup file.

---

## Project Structure

```
atlas-studio-v2/
  src/                  # React renderer (screens, components, hooks, lib)
  src-electron/         # Electron main process (IPC handlers, database, native)
    main/               # Main process entry
    preload/            # Preload scripts (context bridge)
    credits/            # Credit store (SQLite)
    db/                 # Database initialization
  dist/                 # Built renderer output
  dist-electron/        # Built main process output
  release/              # Packaged installer output
  build/                # Build assets (icons)
  docs/                 # Documentation
  tests/                # Test files
```

---

## Key Technologies

| Technology | Version | Purpose |
|-----------|---------|---------|
| Electron | 41.x | Desktop shell |
| React | 19.x | UI framework |
| TypeScript | 5.8 | Type safety |
| Vite | 6.x | Build tooling |
| electron-vite | 5.x | Electron + Vite integration |
| electron-builder | 26.x | Packaging and distribution |
| Tailwind CSS | 4.x | Styling |
| better-sqlite3 | 12.x | Local database |
| OpenAI SDK | 6.x | AI features (GPT-4.1, DALL-E 3) |
| Vitest | 4.x | Test framework |

---

## Distribution

### Current: Direct Download

The NSIS installer (`release/*.exe`) can be distributed directly. Users download and run the setup wizard.

### Planned: Microsoft Store (v1.1)

For v1.1, ATLAS Studio will target the Microsoft Store using an APPX package:

1. Add an `appx` target to the `build.win.target` array in `package.json`.
2. Configure publisher identity and certificate signing.
3. Submit through the Microsoft Partner Center.

This will also enable in-app purchases for credit packs and subscriptions.

---

## Environment Variables

| Variable | Purpose | Required |
|----------|---------|----------|
| `OPENAI_API_KEY` | OpenAI API key for AI features | Yes, for AI actions |

The API key is configured in the app's Settings screen and stored securely in the local database. It is never transmitted anywhere other than to the OpenAI API.

---

## Troubleshooting

### "Module not found: better-sqlite3"

Run `npx electron-rebuild -f -w better-sqlite3` after every `npm install`.

### White screen on startup

Check the developer console (Ctrl+Shift+I) for errors. Common causes:
- Missing `dist/` or `dist-electron/` -- run `npm run build` first.
- Native module mismatch -- run `electron-rebuild`.

### Build fails with TypeScript errors

Run `npx tsc --noEmit` to see all type errors. Fix them before building.

### Installer not generated

Ensure `electron-builder` is installed (`npm ls electron-builder`). The `npm run dist` command must complete the build step before packaging begins.
