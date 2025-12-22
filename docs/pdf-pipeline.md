# PDF 処理フロー

## 読み込み
- `Preview` が `loadPdf` を呼び PDF.js で `PDFDocumentProxy` を生成
- 読み込み失敗時はエラーを表示（暗号化PDFは未対応）
- `FileRecord` と `PageItem` を `store` に追加
- サムネイルキャッシュキーは `buildThumbCacheKey` で生成

## サムネイル
- `ThumbScheduler` が優先度付きで描画キューを管理
- `IndexedDB` にサムネイルの LRU キャッシュを保持（最大約400件）
- スクロール可視状態と選択状態で優先度を調整

## プレビュー描画
- PDF.js `page.render` で `<canvas>` に描画
- コンテナサイズから自動フィット倍率を算出
- PageUp/PageDown でページ移動

## エクスポート（標準）
### `exportAllPages`
- 現在の並び順で全ページを出力
- PDF情報の統合:
  - Named Destinations の統合
  - リンク/注釈の宛先再マップ
  - Outlines (しおり) をファイル単位で統合
  - AcroForm と埋め込みファイルの統合
- メタデータは `finalizeMetadata` で整理

### `exportExtracted`
- 指定範囲のみ抽出して出力
- ページ選別後にメタデータ整形

## エクスポート（軽量化）
### `exportLightweightHybrid`
ハイブリッド方式でファイルサイズを削減。
- 画像が多いページはラスタ化
- 画像が少ないページはベクタを保持
- 長辺/画質/モード（`hybrid`/`raster_all`）を指定

## Pro機能
### フラット化
- `flattenPagesRaster` で全ページをラスタ化（注釈/フォームの見た目固定）

### 埋め込み/JSの除去
- `sanitizeEmbedsBytes`: 埋め込みファイル・リッチメディア除去
- `stripJavaScriptBytes`: OpenAction/AA/注釈/フォームのJS削除

## 例外とキャンセル
- 書き出し中に `shouldCancel` が true なら中断
- 失敗時は `toast` / `alert` で通知
