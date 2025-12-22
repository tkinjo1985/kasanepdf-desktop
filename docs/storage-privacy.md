# ストレージ/プライバシー

## 端末内処理
- PDFの読み込み・編集・書き出しはブラウザ内で完結
- サーバーへのアップロードは行わない

## ブラウザストレージ
### localStorage
- `entitlements@v1`: ライセンス/機能解放情報
- `locale`: 言語選択

### IndexedDB
- DB名 `kasanepdf@v1`
- `thumbs` ストア: サムネイルの LRU キャッシュ
- `kv` ストア: 設定値などの汎用保存（entitlements 同期）

### sessionStorage
- `__CACHE_CLEARED_ONCE__`: 初回アクセス時の SW キャッシュクリア制御

## 分析/計測
- `src/analytics.ts` で GA を条件付きロード
- 有効化条件:
  - `VITE_ENABLE_ANALYTICS=true`
  - `VITE_GA_ID` 設定
- CSP 許可が必要（`script-src` と `connect-src`）

## PWA/キャッシュ
- `sw.js` によるキャッシュ運用
- 更新時は `UpdateToast` で適用を促す

## セキュリティ注意
- ライセンス検証は Ed25519 署名の JWS を使用
- 公開鍵は `src/utils/licenseVerify.ts` にハードコード（本番更新時は要差し替え）
