# 開発・運用ガイド

## コマンド
- `npm run dev`: 開発サーバー
- `npm run build`: 本番ビルド
- `npm run preview`: ビルド確認
- `npm test`: Vitest
- `npm run e2e`: Playwright

## 主要な環境変数
- `VITE_ENABLE_ANALYTICS`: GA 有効化フラグ
- `VITE_GA_ID`: GA Measurement ID
- `VITE_GA_DEBUG`: GA debug モード
- `VITE_CONTACT_EMAIL`: お問い合わせメール
- `VITE_LICENSE_AUD`: ライセンス Audience

## デプロイ/静的配信の注意
- `postinstall` で PDF.js worker/cmaps を `public/pdfjs/` にコピー
- `public/manifest.webmanifest` と `public/sw.js` を配信対象に含める
- CSP が厳格なため、外部スクリプト追加時は `index.html` を更新

## 変更時のチェックポイント
- PDF出力処理は `pdf-lib` の API 変更に影響されやすい
- PDF.js の worker/cmaps のパス変更は禁止
- i18n の追加は `public/locales/*/common.json` と UI テキストの同期が必要
- SW 更新導線は `useSwUpdate` と `UpdateToast` を確認
