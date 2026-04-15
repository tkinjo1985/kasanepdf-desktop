# Tauri移行計画 — kasanepdf Desktop (Windows)

## 0. 前提

- **このリポジトリ (`kasanepdf-desktop`) が独立したデスクトップ版プロジェクト**。Web 版 (`kasanepdf`) は別リポジトリでそのまま維持され、このリポジトリから Web 版を気にする必要はない。
- 現状の `kasanepdf-desktop` は Web 版のコードをコピーした状態。ここから不要機能を削除し、Tauri を載せる。
- Web 版との互換性・同期・バックポートは不要。自由にファイル削除・API 変更・依存削除・プロダクト名変更してよい。
- 最初のターゲットは **Windows のみ**。macOS / Linux は後日検討。

## 1. ゴールと非ゴール

### ゴール
- **Tauri + Vite + React** ベースの Windows デスクトップアプリとして成立させる
- Web 版と同等の PDF 編集機能（結合・回転・抽出・圧縮・透かし・ページ番号・画像書き出し・暗号化・サニタイズ・JS除去・平坦化）をオフラインで提供
- **全機能を無料 / 無制限で提供**（課金・ライセンス・体験版のロジックは持ち込まない）
- Windows 向けインストーラー (`.msi` / `.exe`) を配布可能にする

### 非ゴール
- macOS / Linux ビルド
- クラウド同期、アカウント、マルチデバイス
- 自動アップデート（Phase 3 以降で検討）
- モバイル対応
- Web 版との相互運用

---

## 2. 現状コードの扱い方針

Web 版コードがそのまま入っているため、以下のカテゴリに分けて対処する。

| カテゴリ | 扱い |
|---|---|
| **残す**: PDF コア処理 (`src/pdf/*`)、UI コンポーネント (`src/ui/*`、課金・認証系を除く)、Zustand ストア (`src/state/*` の一部)、i18n | そのまま流用。パス修正など最小変更 |
| **改修**: ファイル保存、ルーティング、SW 登録、エントリポイント、CSP | Tauri 向けに書き換え |
| **削除**: PWA、Firebase、Stripe、認証、ライセンス、体験版、GA、Web 配信用設定 | ファイルごと削除 |
| **新規**: `src-tauri/*`、Tauri 依存ラッパ | 新しく作る |

### 2.1 プロダクト情報（確定）
- `package.json` の `name` を `kasanepdf-desktop` に変更
- `version` は `0.1.0` から振り直し（デスクトップ版として新規スタート）
- プロダクト表示名は `kasanepdf` のまま維持（ウィンドウタイトル・MSIX DisplayName）
- リポジトリ名は既に `kasanepdf-desktop` なので変更不要

---

## 3. 削除対象（Phase 1 で一括撤去）

### 3.1 PWA / Service Worker
- `public/sw.js`
- `public/manifest.webmanifest`
- `src/sw-register.ts`
- `src/state/swUpdate.ts`
- `src/ui/UpdateToast.tsx`（あれば）
- `index.html` の `<link rel="manifest">` と SW 登録参照
- `main.tsx` の SW 登録呼び出し

### 3.2 課金・認証・ライセンス
- `src/utils/firebase.ts`
- `src/utils/stripe.ts`
- `src/utils/paywall.ts`
- `src/utils/entitlements.ts`
- `src/state/auth.ts`
- `src/state/paywall.ts`
- `src/state/entitlements.ts`
- `src/ui/PaywallOverlay.tsx`
- `src/ui/SettingsOverlay.tsx` 内の customer portal / logout ブロック
- `src/ui/Header.tsx` 内の login/logout/ユーザーメニュー
- `firebase.json` / `firestore.rules` / `firestore.indexes.json` / `extensions/`
- `package.json` から `firebase` 依存を削除

### 3.3 体験版
- `src/state/trial.ts`
- `src/utils/firestoreTrial.ts`
- i18n の `trial.*` キー
- Paywall / Pro セクション内の trial UI・文言

### 3.4 解析・マーケ・Web 配信
- `src/analytics.ts` と `track()` 呼び出し一式
- `main.tsx` の analytics import
- `index.html` CSP から Google Analytics / GTM ドメイン
- `public/ads.txt`、`public/robots.txt`、`public/sitemap.xml`
- `amplify.yml`

### 3.5 Pro ガードの単純化（実装は残す）
- `src/ui/sidebar/ProSection.tsx` ほかで `guard(feature, onOk)` を `onOk()` に置換
- Pro 機能の実装本体 (`src/pdf/pro.ts`, `encrypt.ts`, `watermark.ts`, `pageNumbering.ts`, `imageExport.ts`, `lightweightExporter.ts`) はそのまま残す

### 3.6 法務・マーケ系ページの扱い（要決定）
`TermsPage` / `PrivacyPage` / `TokushohoPage` / `ContactPage` は、**課金なしのローカルアプリでは基本不要**。方針案:

- **A案 (推奨)**: 全削除。関連ルートとフッターリンクも落とす
- **B案**: `About` のみ残し、OSS ライセンス表記としてまとめる
- **C案**: オフライン静的ページとして全て残すが、Stripe / Firebase / 課金への言及を削除

最初は A 案で進め、必要になったら About に情報を集約するのが楽。

---

## 4. Tauri 向けに改修が必要な箇所

### 4.1 ファイル I/O
**現状:** `window.showSaveFilePicker()` + Blob fallback (`src/utils/saveFile.ts`)
**移行:**
```ts
import { save, open } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';

const path = await save({ filters: [{ name: 'PDF', extensions: ['pdf'] }] });
if (path) await writeFile(path, bytes);
```
- `prepareSaveHandle()` / `saveBytes()` / `saveBlob()` を Tauri API に書き換え
- 読み込みは `<input type="file">` とドラッグ&ドロップをそのまま維持可能。必要なら Tauri の file drop event を後で足す

### 4.2 PDF.js worker / CMap
- `src/pdf/pdfLoader.ts` の `workerSrc = '/pdfjs/pdf.worker.min.mjs'` と `cMapUrl = '/pdfjs/cmaps/'` は、Vite の `base = './'` と Tauri asset protocol でそのまま動く見込み
- まずは変更せず検証。動かなければ `new URL('pdfjs/pdf.worker.min.mjs', import.meta.url)` 形式に変更

### 4.3 ルーティング
- `BrowserRouter basename="/{locale}"` → **`MemoryRouter`**
- `src/i18n.ts` の URL 由来 locale 検出を削除。`localStorage.locale` と `navigator.language` のみで決定
- 法務ページを A 案で削除する場合、Route 自体を落とす

### 4.4 i18n
- `i18next` + `react-i18next` はそのまま
- `public/locales/{ja,en}/common.json` 継続
- `LanguageSwitcher` 維持（デスクトップでも切替可能にする方針）

### 4.5 IndexedDB
- サムネキャッシュ (`src/utils/idb.ts`, 最大 400 LRU) は継続。WebView2 でも動作
- Entitlements / Trial 用 IDB アクセスは削除

### 4.6 CSP
- `index.html` の meta CSP を以下まで絞る:
  ```
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:;
  font-src 'self';
  worker-src 'self' blob:;
  ```
- Tauri 側 `tauri.conf.json` の `security.csp` にも同等を設定

### 4.7 フォント（Noto Sans JP）
- `scripts/copy-pdfjs-assets.mjs` の GitHub からの DL はビルド時のみなので OK
- `public/fonts/NotoSansJP-Regular.ttf` がバンドル成果物に含まれることを確認

### 4.8 環境変数
- `VITE_LICENSE_AUD`, `VITE_FIREBASE_*`, `VITE_GA_*`, `VITE_STRIPE_*` 全削除
- `.env.production.example` も削除 or 空にする

### 4.9 エントリポイント・アプリ初期化
- `src/main.tsx` から SW 登録・analytics init・Firebase init を削除
- ルート要素は維持

---

## 5. Tauri プロジェクト構成

### 5.1 追加するディレクトリ
```
kasanepdf-desktop/
  src/            # 既存 React コード（削除・改修後）
  src-tauri/      # 新規
    src/
      main.rs
      lib.rs
    Cargo.toml
    tauri.conf.json
    icons/icon.ico
    build.rs
  public/         # 既存（sw.js, manifest 削除後）
  dist/           # vite build 出力（Tauri の frontendDist ターゲット）
```

### 5.2 `tauri.conf.json`（雛形）
```jsonc
{
  "productName": "kasanepdf",
  "version": "0.1.0",
  "identifier": "com.kasanepdf.desktop",
  "build": {
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build",
    "devUrl": "http://localhost:5173",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [{ "title": "kasanepdf", "width": 1280, "height": 800 }],
    "security": { "csp": "..." }
  },
  "bundle": {
    "active": true,
    "targets": ["msi"],
    "icon": ["icons/icon.ico"]
  }
}
```

### 5.3 npm 依存の増減
**追加:**
- `@tauri-apps/api`
- `@tauri-apps/plugin-dialog`
- `@tauri-apps/plugin-fs`
- `@tauri-apps/plugin-log`（ローカルクラッシュログ用）
- `@tauri-apps/cli`（devDependency）

**削除:**
- `firebase`

### 5.4 scripts 追加
```json
"tauri": "tauri",
"tauri:dev": "tauri dev",
"tauri:build": "tauri build"
```

### 5.5 `vite.config.ts`
- `base: './'` を明示（Tauri は file プロトコル配信のため相対パスが安全）
- `server.strictPort: true`、`server.port: 5173` を固定
- HMR 設定は Tauri の dev 時に合わせる

---

## 6. 段階的ロードマップ

### Phase 1 — 不要機能の撤去（1〜2日）
目的: Web 専用コードを落として、Tauri 載せる前のクリーン状態を作る。

1. PWA / Service Worker 削除（3.1）
2. Firebase / Stripe / 認証 / 課金 削除（3.2）
3. 体験版削除（3.3）
4. GA / Web 配信設定削除（3.4）
5. `guard()` 呼び出しを `onOk()` に置換（3.5）
6. 法務ページを A 案で削除（3.6）
7. `package.json` から `firebase` を除去、`npm install`
8. `npm run dev` で全 PDF 機能が無制限で動くことを手動確認
9. 削除機能に依存する Vitest / Playwright を削除 or 書き換え
10. `npm run build` がエラーなく通ることを確認
11. **コミット: "remove web-only features (PWA/billing/auth/trial/analytics)"**

**完了条件:**
- ブラウザ上で `npm run dev` を起動、ログイン UI / Paywall / トースト類が一切出ない
- PDF の読込・編集・保存が全機能動く
- `npm run build` が成功し、`dist/` がクリーンに生成される

### Phase 2 — Tauri 統合（2〜3日）
1. `src-tauri/` を手動 or `npm create tauri-app` の出力から配置
2. `tauri.conf.json` を Vite dev (`http://localhost:5173`) に接続
3. `plugin-dialog` / `plugin-fs` を有効化（`Cargo.toml` + permissions）
4. `src/utils/saveFile.ts` を Tauri API 版に書き換え
5. `BrowserRouter` → `MemoryRouter` 置換、i18n の URL 依存削除
6. `main.tsx` のエントリ整理（4.9）
7. CSP を Tauri 向けに絞る
8. `npm run tauri:dev` で WebView2 上で起動し、以下を確認:
   - PDF.js worker と CMap がロードできる
   - サムネ生成・Preview 表示
   - 全 Pro 機能（flatten / sanitize / strip_js / watermark / password / pageNumbering / imageExport）
   - ファイル保存ダイアログがネイティブで出る
   - IndexedDB 経由のサムネキャッシュが再起動後も残る
   - コンソールにエラーなし
9. **コミット: "integrate Tauri runtime"**

**完了条件:** `npm run tauri:dev` でデスクトップウィンドウが立ち上がり、主要ユースケースが一通り通る。

### Phase 3 — ビルド・配布準備（Microsoft Store 向け）
1. アプリアイコン (`.ico` + MSIX 用 PNG 各サイズ 16/32/48/256 等) を Gemini で生成し `src-tauri/icons/` に配置
2. `tauri.conf.json` の `bundle.targets` に `msi` を指定してローカル確認用ビルドを生成
3. MSIX パッケージング:
   - Tauri の MSIX 出力 or `MSIX Packaging Tool` で `.msi` → `.msix` 変換
   - `AppxManifest.xml` の `fileAssociations` で `.pdf` 関連付けを宣言
   - Identity / Publisher / DisplayName を Partner Center に合わせて設定
4. Microsoft Partner Center で開発者アカウントを作成（未登録の場合）、アプリ予約
5. `tauri-plugin-log` でローカルクラッシュログを `%LOCALAPPDATA%\kasanepdf\logs\` に出力する構成を入れる
6. WebView2 ランタイム: Microsoft Store 配信時は Windows 11 に標準搭載のため同梱不要。Windows 10 サポート範囲だけ MSIX の依存関係で Evergreen Bootstrapper を指定
7. クリーン Windows 環境に MSIX でサイドロードインストールし、起動 / PDF 編集 / `.pdf` ダブルクリック / アンインストールを確認
8. Partner Center にアップロードして審査提出
9. README / docs 更新、リリース

**完了条件:** Microsoft Store 経由でインストール → 起動 → PDF 編集 → `.pdf` ダブルクリックで起動 → アンインストールが通る。

**備考:** コード署名証明書は Store 配信では不要（Store 側で署名される）。サイドロード配布を後日検討する場合のみ EV 証明書を追加購入。

---

## 7. リスクと対応

| リスク | 対応 |
|---|---|
| WebView2 と Chrome のレンダリング差分 | Phase 2 で全ダイアログ・Preview を目視確認。`@axe-core` は必要なら Tauri 対応版で再走 |
| pdfjs worker が `tauri://` 配下でロード失敗 | `workerSrc = new URL('pdfjs/pdf.worker.min.mjs', import.meta.url)` に切り替え |
| IndexedDB が WebView2 で永続化されない | 再起動でサムネが残ることを確認。駄目なら `@tauri-apps/plugin-store` に移植 |
| 大ファイル保存のメモリピーク | Blob → Uint8Array 変換が一気に出るため、既存のチャンク化があれば維持。必要なら Rust 側でストリーム書き込み |
| 配布バイナリサイズ | WebView2 Evergreen Bootstrapper で本体 10〜30MB 程度に抑制可能 |
| E2E Playwright が Web 前提 | Phase 1 までは `npm run dev` に対して維持。Tauri 版は `tauri-driver` + WebdriverIO に段階移行（Phase 3 以降） |
| 未署名 exe の SmartScreen 警告・AV 誤検知 | コード署名証明書の入手を中長期課題として追う |

---

## 8. 要決定事項（確定済み: 2026-04-16）

- [x] **`package.json` の `name` と `version`**: `"name": "kasanepdf-desktop", "version": "0.1.0"` に振り直す
- [x] **法務系ページ (Terms/Privacy/Tokushoho/Contact)**: **案A** 全削除。ルート・フッターリンクも落とす
- [x] **多言語対応**: 英日両対応を継続（`LanguageSwitcher` と `public/locales/{ja,en}/` 維持）
- [x] **アップデート配信方式**: **Microsoft Store** で配信（MSIX パッケージ、自動更新は Store 任せ）
- [x] **`.pdf` ファイル関連付け**: **Phase 3 で対応**（MSIX マニフェストで宣言）
- [x] **テレメトリ**: **ローカルクラッシュログのみ**（`tauri-plugin-log` でファイル出力、送信なし）
- [x] **プロダクト名・アイコン・署名証明書**:
  - プロダクト名: `kasanepdf` のまま維持
  - アイコン: Gemini で必要に応じて生成
  - 署名証明書: **不要**（Microsoft Store 側で署名されるため）

---

## 9. 影響ファイル一覧（抜粋）

**削除:**
`src/utils/{firebase,stripe,paywall,entitlements,firestoreTrial}.ts`,
`src/state/{auth,paywall,entitlements,trial,swUpdate}.ts`,
`src/ui/PaywallOverlay.tsx`,
`src/analytics.ts`, `src/sw-register.ts`,
`public/{sw.js,manifest.webmanifest,ads.txt,robots.txt,sitemap.xml}`,
`firebase.json`, `firestore.rules`, `firestore.indexes.json`, `extensions/`, `amplify.yml`

**大幅修正:**
`src/utils/saveFile.ts`, `src/main.tsx`, `src/i18n.ts`,
`src/ui/Header.tsx`, `src/ui/SettingsOverlay.tsx`, `src/ui/sidebar/ProSection.tsx`,
`index.html`, `package.json`, `vite.config.ts`

**新規:**
`src-tauri/**`, `src/utils/tauriFs.ts`（薄いラッパ）
