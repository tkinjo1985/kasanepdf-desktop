# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

kasanepdf is a browser-only PDF editor (merge, rotate, extract, compress, sanitize). All processing runs client-side — no server uploads. Built as a PWA with service worker caching.

## Commands

```bash
npm run dev          # Vite dev server (localhost:5173)
npm run build        # Production build → dist/
npm run preview      # Preview production build
npm test             # Unit tests (Vitest)
npm test -- -t <pattern>  # Run single test by name pattern
npx playwright test  # E2E tests (Chromium, requires dev server)
npx playwright test --ui  # E2E with interactive UI
```

`postinstall` copies PDF.js worker and cmaps from `node_modules` into `public/pdfjs/`.

## Architecture

```
src/
  ui/        → React components (PascalCase filenames)
  state/     → Zustand stores (camelCase filenames)
  pdf/       → PDF loading, export, thumbnails, pro features
  utils/     → Helpers (license verification, IndexedDB, file save, etc.)
  i18n.ts    → i18next setup, locale detection from URL prefix (/{ja|en}/)
  main.tsx   → Entry: React root, i18n init, SW registration
```

### Key modules

- **store.ts** — Main Zustand store: pages array, file records, selection, 50-step undo/redo with ~10MB memory cap. History uses intelligent diff vs full snapshots, groups ops within 500ms.
- **exporter.ts** — PDF export: copies pages via pdf-lib respecting rotation, handles metadata/XMP sync, object streams for compression, batch progress + cancel support.
- **pdfLoader.ts** — Loads PDFs via pdfjs-dist. Rejects encrypted files. Worker at `/pdfjs/pdf.worker.min.mjs`, CMap at `/pdfjs/cmaps/`.
- **thumbScheduler.ts** — Priority queue for thumbnail rendering (proximity + selection based), cached in IndexedDB with LRU eviction (400 max).
- **pro.ts** — Pro-only: `sanitizeEmbedsBytes` (strips attachments/annotations), `stripJavaScriptBytes` (removes JS actions, OpenAction, AA trees).
- **entitlements.ts** (state + utils) — EdDSA license verification, stored in localStorage + IndexedDB, cross-tab broadcast.
- **trial.ts** — 1 daily free Pro feature use, localStorage-scoped by date.

### Routing

React Router v7 with locale-prefixed paths (`/{ja|en}/`). Footer links (privacy, terms, tokushoho, contact) have both overlay modals and standalone page versions.

### Paywall flow

`guard()` in `utils/paywall.ts` checks entitlements → trial availability → opens paywall overlay. Pro features: flatten, sanitize_embeds, strip_js.

## Coding Conventions

- TypeScript ES2022, React 18, 2-space indent
- PascalCase for components, camelCase for utils/state files
- TailwindCSS for styling; shared styles in `src/index.css` (glass morphism, gradient buttons)
- Relative imports within `src/`; respect module boundaries (ui/, state/, pdf/, utils/)
- CSP in `index.html` is strict — no external scripts beyond Google Analytics
- Browser-only app — do not introduce server dependencies
- PDF.js assets must stay at `public/pdfjs/`; worker path must not change

## Testing

- **Unit**: Vitest, files in `tests/*.test.ts`. Focus on utils, pdf logic, store selectors.
- **E2E**: Playwright (Chromium only), files in `e2e/*.spec.ts`. Includes @axe-core accessibility tests.

## Deployment

Firebase Hosting (site: `kasanepdf-20260227`). SPA rewrites all paths to `index.html`. Config in `firebase.json`.

## Environment Variables

- `VITE_LICENSE_AUD` — License audience validation (default: `kasanepdf`)
- `VITE_ENABLE_ANALYTICS` / `VITE_GA_ID` / `VITE_GA_DEBUG` — Google Analytics (disabled by default)
