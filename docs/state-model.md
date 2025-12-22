# 状態モデル

## コアストア (`src/state/store.ts`)
### `pages: PageItem[]`
- `uid`: `${fileId}:${pageIndex}`
- `srcFileId`: 元PDFのID
- `pageIndex`: 1-based
- `rotate`: 0/90/180/270

### `files: Record<string, FileRecord>`
- `id`, `name`, `data` (Uint8Array)
- `pageCount`, `thumbCacheKey`
- `doc`: PDF.js の `PDFDocumentProxy`（描画用）
- `hasPageLabels`: ページラベル有無

### `selection: string[]`
選択中ページ UID 配列（最後がフォーカス対象）

### `history`
- `past`: 履歴（最大50）
- `future`: redo用スナップショット
- `last`: グルーピング用タイムスタンプ
- `sinceFull`: 差分/フルスナップ切替の目安

### 主要アクション
- `reorder`, `rotateSelected`, `deleteSelected`
- `undo`, `redo`（差分/フルスナップ混在）
- `commitHistory`（50件/10MB相当で制限）
- `clearAll`（PDF.js doc を破棄）

## 補助ストア
- `useExport`: エクスポート進行状況/キャンセル
- `useExportResult`: 書き出し結果ダイアログ
- `useToast`: トースト通知
- `usePaywall`: ペイウォール表示状態
- `useEntitlements`: Pro機能権限（BroadcastChannel 同期）
- `useSwUpdate`: SW更新通知/適用

## 関連ユーティリティ
- `utils/entitlements.ts`: localStorage + IDB（非同期）永続化
- `utils/licenseVerify.ts`: JWS (Ed25519) でライセンス検証
