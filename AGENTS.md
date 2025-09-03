# Repository Guidelines

This guide summarizes how to work in this repository effectively and consistently.

## Project Structure & Module Organization
- App code lives in `src/` (TypeScript, React 18, JSX `react-jsx`).
- UI components: `src/ui/` (e.g., `src/ui/App.tsx`, `src/ui/Header.tsx`).
- State (Zustand): `src/state/`.
- PDF helpers: `src/pdf/` (e.g., `src/pdf/exporter.ts`).
- Utilities: `src/utils/` (e.g., `src/utils/saveFile.ts`).
- i18n: `src/i18n.ts`.
- Static assets & PWA: `public/` (includes `public/pdfjs/*`).
- Tests: `tests/` with `*.test.ts`.
- Build output: `dist/`. Docs & specs: `docs/`.

## Build, Test, and Development Commands
- `npm run dev`: Start Vite dev server with HMR.
- `npm run build`: Production build to `dist/`.
- `npm run preview`: Serve the production build locally.
- `npm test`: Run unit tests with Vitest.
- Note: `postinstall` copies PDF.js worker/cmaps to `public/pdfjs/`.

## Coding Style & Naming Conventions
- Language: TypeScript (ES2022), React 18. Indentation: 2 spaces.
- Keep components small; prefer composition and clear props.
- Filenames: PascalCase for components (e.g., `Modal.tsx`); camelCase for utils/state (e.g., `rangeParser.ts`, `store.ts`).
- CSS: TailwindCSS; add classes in JSX. Shared styles in `src/index.css`.
- Imports: use relative paths within `src/`; keep module boundaries (`ui/`, `state/`, `pdf/`, `utils/`).

## Testing Guidelines
- Framework: Vitest. Place tests in `tests/` named `*.test.ts`.
- Focus on small, deterministic unit tests for `utils/`, `pdf/`, and store selectors.
- Examples: `npm test -- -t sliderToJpegQ` runs a single test pattern.

## Commit & Pull Request Guidelines
- Commits: one logical change; imperative subject (e.g., "Add range parser validation").
- PRs: keep scope narrow; include description, rationale, and testing steps.
- UI changes: attach before/after screenshots or short GIFs.
- Reference issues using `Closes #123` when applicable.

## Security & Configuration Tips
- CSP in `index.html` is strict; avoid external scripts/styles.
- Browser-only app; do not introduce server dependencies.
- Keep PDF.js assets under `public/pdfjs/`; worker path must remain unchanged.

