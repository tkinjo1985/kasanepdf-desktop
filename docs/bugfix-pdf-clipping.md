# PDF表示の見切れ問題の修正

## 問題の概要
PDFを読み込んだ際、プレビュー画面で右側や下側が見切れて表示される問題がありました。

## 原因
1. Canvas要素に`max-width: 100%`と`max-height: 100%`が設定されていたため、親コンテナ内でのスクロールが正常に機能していませんでした
2. 自動フィットズーム計算でスクロールバー分の余白が考慮されていませんでした

## 解決策

### 1. Canvas要素のスタイル変更（`src/ui/Preview.tsx`）
```typescript
// 修正前
canvas.style.maxWidth = '100%'
canvas.style.maxHeight = '100%'

// 修正後
canvas.style.maxWidth = 'none'
canvas.style.maxHeight = 'none'
```

**効果**: Canvasが親コンテナの`overflow-auto`設定により、必要に応じてスクロールバーが表示されるようになります。

### 2. Fit Zoom計算の改善（`src/ui/Preview.tsx`）
```typescript
// スクロールバー用のバッファを追加
const scrollbarBuffer = 20
const availWidth = Math.max(0, maxCardWidth - cardPadding - scrollbarBuffer)
const availHeight = Math.max(0, maxCardHeight - cardPadding - scrollbarBuffer)
```

**効果**: 自動フィット時に、スクロールバー分の余白を考慮することで、より確実にPDF全体が表示されます。

## テスト方法
1. 大きなPDFファイルを読み込む
2. 自動フィット状態（デフォルト）で全体が見えることを確認
3. ズームインすると、スクロールバーが表示され、見切れた部分もスクロールで見られることを確認
4. ⤢ボタンで自動フィットに戻れることを確認

## 関連ファイル
- `src/ui/Preview.tsx`: メインのプレビューコンポーネント
- `src/pdf/thumbs.ts`: サムネイル生成（こちらは問題なし）

## 今後の検討事項
- 高DPIディスプレイでの更なる品質向上
- デバイスピクセル比を考慮したレンダリング最適化
