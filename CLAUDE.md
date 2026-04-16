# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Project Overview

kasanepdf-desktop is a Windows desktop PDF editor built with Tauri 2 + Vite + React. All PDF processing runs client-side in WebView2 — no server uploads. All features are free and unlimited.

## Commands

```bash
npm run dev                # Vite dev server (localhost:5173)
npm run build              # Production build → dist/
npm test                   # Unit tests (Vitest)
npm test -- -t <pattern>   # Run single test by name pattern
npx tsc --noEmit           # Type check

# Tauri (requires MSVC vcvars64 env)
powershell -ExecutionPolicy Bypass -File scripts/tauri-dev.ps1    # Dev with desktop window
powershell -ExecutionPolicy Bypass -File scripts/tauri-build.ps1  # Release build (.msi)
```

`postinstall` copies PDF.js worker and cmaps from `node_modules` into `public/pdfjs/`.

## Architecture

```
src/
  ui/        → React components (PascalCase filenames)
  state/     → Zustand stores (camelCase filenames)
  pdf/       → PDF loading, export, thumbnails, advanced features
  utils/     → Helpers (file save, IndexedDB, Tauri FS wrapper, etc.)
  hooks/     → React hooks (useFileLoader)
  i18n.ts    → i18next setup, locale from localStorage + navigator.language
  main.tsx   → Entry: React root, i18n init, MemoryRouter

src-tauri/
  src/main.rs  → Windows entry point
  src/lib.rs   → Tauri builder, plugins (dialog, log), custom command (save_bytes_to_path)
  tauri.conf.json → App config, CSP, window settings
  capabilities/  → Tauri permissions
```

### Key modules

- **store.ts** — Main Zustand store: pages array, file records, selection, 50-step undo/redo.
- **exporter.ts** — PDF export: copies pages via pdf-lib, metadata/XMP sync, batch progress + cancel.
- **lightweightExporter.ts** — Hybrid vector/raster export for compression. Uses OffscreenCanvas (browser) or DOM canvas (Tauri).
- **pdfLoader.ts** — Loads PDFs via pdfjs-dist. Rejects encrypted files needing passwords.
- **thumbScheduler.ts** — Priority queue for thumbnail rendering, cached in IndexedDB (LRU 400).
- **pro.ts** — sanitizeEmbedsBytes, stripJavaScriptBytes, flattenPagesRaster, buildMergedBytesBasic.
- **saveFile.ts** — Dual-mode: Tauri (native dialog + Rust write) or browser (showSaveFilePicker / anchor download).
- **tauriFs.ts** — Thin wrapper: isTauri() detection, saveViaTauri() via invoke('save_bytes_to_path').

### Routing

MemoryRouter (no URL-based routing). Language switcher uses localStorage + i18n.changeLanguage().

### File saving in Tauri

File writes use a custom Rust command (`save_bytes_to_path`) instead of `@tauri-apps/plugin-fs` to avoid scope restrictions. The dialog plugin handles native save/open dialogs.

## Coding Conventions

- TypeScript ES2022, React 18, 2-space indent
- PascalCase for components, camelCase for utils/state files
- TailwindCSS for styling; shared styles in `src/index.css`
- Relative imports within `src/`; respect module boundaries (ui/, state/, pdf/, utils/)
- PDF.js assets must stay at `public/pdfjs/`; worker path must not change
- Desktop-only app — no server dependencies
- All features are free — no paywall, auth, or trial logic

## Testing

- **Unit**: Vitest, files in `tests/*.test.ts`.
- **E2E**: Playwright (Chromium only), files in `e2e/*.spec.ts`. Tauri E2E planned for later phase.

## Environment Variables

- `VITE_CONTACT_EMAIL` — Contact email shown in Help/About (default: placeholder)
