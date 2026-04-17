# ストレージ/プライバシー

## 端末内処理
- PDFの読み込み・編集・書き出しはすべて端末内（WebView2）で完結
- サーバーへのアップロード・外部送信は一切行わない
- ネットワーク通信は発生しない（アップデータ等を実装する場合は明示的に追加）

## ストレージ
### localStorage
- `locale`: 言語選択（`ja` / `en`）

### IndexedDB (`kasanepdf@v1`)
- `thumbs` ストア: サムネイルの LRU キャッシュ（最大400件、`ts` インデックスで古いものから削除）
- `kv` ストア: 設定値などの汎用保存

### ファイルシステム
- 書き出し先ユーザー指定のパスのみ。ユーザーが選んだファイルに対して Rust 側の `save_bytes_to_path` コマンドで書き込む
- Tauri の capabilities (`src-tauri/capabilities/`) で許可された操作のみ実行可能

## 分析/計測
- アプリ内では分析・計測を行わない（GA 等の組み込みなし）

## セキュリティ注意
- CSP は `src-tauri/tauri.conf.json` で厳格に管理。外部スクリプト導入時は要調整
- PDF.js worker/cmaps は `public/pdfjs/` に同梱。パスを変更しないこと
- 暗号化PDFは `pdfLoader.ts` がパスワード入力を促すか、非対応エラーを返す
