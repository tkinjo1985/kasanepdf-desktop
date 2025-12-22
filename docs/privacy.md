# プライバシー/データ取扱いメモ

## 方針（要約）
- すべてのPDF処理はブラウザ内で完結し、外部送信しない
- サムネイルや設定はブラウザストレージに保存される
- アクセス解析は設定時のみ有効（GA）

## 実装の参照先
- 表示文言: `src/ui/PrivacyPage.tsx`
- 解析の実装: `src/analytics.ts`
- ストレージ: `src/utils/idb.ts`, `src/utils/idbKv.ts`, `src/utils/entitlements.ts`

## 運用注意
- Privacy 文言変更時は UI 表示内容と同期させる
- GA を有効化する場合は CSP を許可する
