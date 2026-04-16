# kasanepdf

Windows 向けのオフラインPDF編集デスクトップアプリ。すべての処理がローカルで完結し、ファイルのアップロードは一切行いません。

A Windows desktop PDF editor that runs entirely offline. All processing happens locally — no file uploads.

## Features

### Basic
- Merge multiple PDFs
- Extract / delete / reorder pages
- Rotate pages (90 / 180 / 270)
- Drag & drop page reordering
- Compress (reduce file size)
- Metadata editing
- 50-step undo / redo

### Advanced
- Flatten annotations / forms to raster images
- Sanitize embedded files & attachments
- Strip JavaScript actions
- Add watermarks (Japanese font support)
- Password protection (AES-256)
- Add page numbers
- Export pages as PNG / JPEG (ZIP for multiple)

## Tech Stack

- **Frontend**: React 18 + TypeScript + Tailwind CSS
- **PDF rendering**: [pdfjs-dist](https://mozilla.github.io/pdf.js/) (Apache 2.0)
- **PDF editing**: [pdf-lib](https://pdf-lib.js.org/) (MIT)
- **Desktop runtime**: [Tauri 2](https://v2.tauri.app/) (Rust + WebView2)
- **Build**: Vite 5

## Prerequisites

- [Node.js](https://nodejs.org/) 20+
- [Rust](https://www.rust-lang.org/tools/install) 1.77+
- [Visual Studio 2022 Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (C++ workload)
- WebView2 Runtime (Windows 11 has it pre-installed)

## Getting Started

```bash
# Install dependencies
npm install

# Development (browser only, no Tauri)
npm run dev

# Development (Tauri desktop window)
# Requires MSVC env — use the helper script:
powershell -ExecutionPolicy Bypass -File scripts/tauri-dev.ps1

# Production build
powershell -ExecutionPolicy Bypass -File scripts/tauri-build.ps1

# Unit tests
npm test

# Type check
npx tsc --noEmit
```

## Project Structure

```
src/
  ui/        React components
  state/     Zustand stores
  pdf/       PDF processing (load, export, thumbnails, advanced features)
  utils/     Helpers (file save, IndexedDB, etc.)
  hooks/     React hooks
  i18n.ts    i18next setup (ja / en)
  main.tsx   Entry point

src-tauri/
  src/       Rust backend (file save command)
  tauri.conf.json
  Cargo.toml

public/
  locales/   i18n JSON (ja, en)
  pdfjs/     PDF.js worker & CMap (copied at install time)
```

## Internationalization

Japanese and English are supported. Language can be switched in the app header. The preference is persisted in localStorage.

## License

[MIT](LICENSE)

## Third-Party Licenses

- **PDF.js** (pdfjs-dist): Mozilla Foundation — Apache License 2.0
- **pdf-lib**: MIT License

See the full list of dependencies in `package.json`.
