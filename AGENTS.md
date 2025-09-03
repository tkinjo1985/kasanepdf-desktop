# Repository Guidelines

## User Communication
- Communication with users is conducted in Japanese.

## Project Structure & Module Organization
- App code lives in `src/` (TypeScript + React).
  - UI components: `src/ui/` (e.g., `src/ui/Header.tsx`, `src/ui/App.tsx`).
  - State (Zustand): `src/state/`.
  - PDF helpers: `src/pdf/` (e.g., `src/pdf/exporter.ts`).
  - Utilities: `src/utils/` (e.g., `src/utils/saveFile.ts`).
  - i18n: `src/i18n.ts`.
- Static assets and PWA files: `public/` (incl. `public/pdfjs/*`).
- Tests: `tests/` with `*.test.ts`.
- Build output: `dist/`. Docs and specs: `docs/`.

## Build, Test, and Development Commands
- `npm run dev`: Start Vite dev server.
- `npm run build`: Production build to `dist/`.
- `npm run preview`: Serve the production build locally.
- `npm test`: Run unit tests with Vitest.
- Note: `postinstall` copies PDF.js worker/cmaps into `public/pdfjs/`.

## Coding Style & Naming Conventions
- Language: TypeScript (ES2022), React 18, JSX `react-jsx`.
- Indentation: 2 spaces; keep lines focused and small components.
- Filenames: PascalCase for components (`Modal.tsx`), camelCase for utils/state (`rangeParser.ts`, `store.ts`).
- CSS: TailwindCSS; add classes in JSX and keep shared styles in `src/index.css`.
- Imports: use relative paths within `src/`; keep module boundaries (`ui/`, `state/`, `pdf/`, `utils/`).

## Testing Guidelines
- Framework: Vitest. Place tests in `tests/` as `name.test.ts`.
- Cover core logic in `utils/`, `pdf/`, and store selectors.
- Example: `npm test -- -t sliderToJpegQ` runs a single test.
- Prefer small, deterministic unit tests over integration for UI.

## Commit & Pull Request Guidelines
- Commits: one logical change per commit with a concise imperative subject (e.g., "Add range parser validation").
- PRs: keep scope narrow; include description, rationale, and testing steps.
- UI changes: attach before/after screenshots or short GIFs.
- Reference issues with `Closes #123` when applicable.

## Security & Configuration Tips
- CSP is strict (see `index.html`); avoid adding external scripts/styles.
- The app is browser-only; do not introduce server dependencies.
- Ensure PDF.js assets remain under `public/pdfjs/`; worker path must stay same.
