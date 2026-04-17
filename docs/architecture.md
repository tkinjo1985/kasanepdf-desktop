# アーキテクチャ概要

## 技術スタック
- Tauri 2 (Windowsデスクトップ, WebView2)
- Vite + React 18 (TypeScript)
- Zustand (状態管理)
- PDF.js (描画/解析)
- pdf-lib (編集/書き出し)
- TailwindCSS (UI)
- i18next (多言語化)

## 画面/ルーティング
- `MemoryRouter` を利用（URLベースルーティングなし）
- 言語は `localStorage` + `navigator.language` から決定し、`src/i18n.ts` が `i18n.changeLanguage()` で切り替え
- メイン画面は単一画面。ヘルプ/About等はオーバーレイ (`useUiLayout.overlay`) で切り替える

## モジュール構成
- `src/ui/`: 画面・ダイアログ・オーバーレイ
- `src/state/`: Zustand ストア群
- `src/pdf/`: PDF処理（読み込み/書き出し/サムネ/Pro相当機能）
- `src/utils/`: ストレージ/ファイル保存/補助処理
- `src/hooks/`: Reactフック（`useFileLoader`）
- `public/`: 静的資産、PDF.js worker/cmaps、ロケール
- `src-tauri/`: Rust側エントリポイント、Tauri設定、カスタムコマンド (`save_bytes_to_path`)

## データフロー（概略）
1. `Preview` / `useFileLoader` でPDFを読み込み、`FileRecord` と `PageItem` を `store` に登録
2. `SidebarLeft` がサムネ生成キュー (`thumbScheduler`) を動かし、IndexedDBキャッシュを参照
3. `Preview` が選択ページを PDF.js で描画
4. サイドバー操作により `store` が更新（並び替え/回転/削除/履歴）
5. `exporter.ts` / `lightweightExporter.ts` が pdf-lib で新規PDFを生成し `saveFile.ts` 経由で保存

## ファイル保存
- Tauri環境: `@tauri-apps/plugin-dialog` でネイティブダイアログを表示し、Rustカスタムコマンド `save_bytes_to_path` で書き込み
- ブラウザ環境（開発/テスト）: `showSaveFilePicker` またはアンカータグ経由のダウンロードにフォールバック
- 判定は `utils/tauriFs.ts#isTauri()` で一元化

## 変更時の影響範囲
- ページ構造/並び替え: `state/store.ts` と `ui/SidebarLeft.tsx`
- エクスポート結果: `pdf/exporter.ts` と `ui/ExportResultDialog.tsx`
- 画質/軽量化: `pdf/lightweightExporter.ts` と `ui/sidebar`
- 拡張機能（フラット化/埋め込み・JS除去）: `pdf/pro.ts`
- ネイティブ機能（ダイアログ/ファイル書き込み）: `src-tauri/src/lib.rs` と `utils/tauriFs.ts`
