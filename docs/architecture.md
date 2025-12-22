# アーキテクチャ概要

## 技術スタック
- Vite + React 18 (TypeScript)
- Zustand (状態管理)
- PDF.js (描画/解析)
- pdf-lib (編集・書き出し)
- TailwindCSS (UI)

## 画面/ルーティング
- `BrowserRouter` を利用
- `src/i18n.ts` が `/ja/` または `/en/` のプレフィックスを付与し `basename` として設定
- ルート `/` にメインUI、静的ページ: `/terms`, `/privacy`, `/tokushoho`, `/contact`, `/about`

## モジュール構成
- `src/ui/`: 画面・ダイアログ・オーバーレイ
- `src/state/`: Zustand ストア群
- `src/pdf/`: PDF処理（読み込み/書き出し/サムネ）
- `src/utils/`: ストレージ/ライセンス/補助処理
- `public/`: 静的資産、PDF.js worker/cmaps、PWA資産

## データフロー（概略）
1. `Preview` でPDF読み込み → `FileRecord` と `PageItem` を `store` に登録
2. `SidebarLeft` がサムネ生成キューを動かし、IDBキャッシュを参照
3. `Preview` が選択ページを PDF.js で描画
4. `SidebarRight` の操作により `store` が更新（並び替え/回転/削除/履歴）
5. `exporter.ts` が pdf-lib で新規PDFを生成し保存

## PWA/更新
- `src/sw-register.ts` が prod で SW 登録
- 更新検知時は `useSwUpdate` で再読込ダイアログを表示
- 初回ルートアクセスでは `cacheBuster` がキャッシュをクリアして再読込

## 変更時の影響範囲
- ページ構造/並び替え: `store` と `SidebarLeft`
- エクスポート結果: `exporter.ts` と `ExportResultDialog`
- 画質/軽量化: `exporter.ts` と `SidebarRight`
- Pro機能: `paywall` と `entitlements` と `pdf/pro.ts`
