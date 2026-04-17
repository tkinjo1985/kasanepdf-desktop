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
- `sinceFull`: 差分/フルスナップ切替の目安（約10MBで古い履歴を破棄）

### 主要アクション
- `reorder`, `rotateSelected`, `deleteSelected`, `moveSelectionBy`
- `undo`, `redo`（差分/フルスナップ混在）
- `commitHistory`（50件/10MB相当で制限）
- `clearAll`（PDF.js doc を破棄）

## 補助ストア
- `useExport` (`state/export.ts`): エクスポート進行状況/メッセージ/キャンセル
- `useExportResult` (`state/exportResult.ts`): 書き出し結果ダイアログ
- `useFileLoading` (`state/fileLoading.ts`): PDF読み込み進行状況/キャンセル
- `useToast` (`state/toast.ts`): トースト通知（info / error）
- `useConfirm` (`state/confirm.ts`): 確認ダイアログ（Promiseベース）
- `usePasswordPrompt` (`state/passwordPrompt.ts`): 暗号化PDF向けパスワード入力（Promiseベース）
- `useUiLayout` (`state/uiLayout.ts`): サイドバー開閉、オーバーレイ（help/privacy/terms/tokushoho/settings）

## 関連ユーティリティ
- `utils/idb.ts`: サムネイル用 IndexedDB（`kasanepdf@v1` / `thumbs` ストア、LRU 最大400件）
- `utils/idbKv.ts`: 同一DBの汎用 `kv` ストア
- `utils/tauriFs.ts`: Tauri環境検出とネイティブファイル保存
- `utils/saveFile.ts`: Tauri / ブラウザ双方をラップした保存処理
