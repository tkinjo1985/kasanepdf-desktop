# kasanepdf 実装タスク（MVP v1.0 + v1.1準備）

本タスクは docs/spec.md を実装可能な単位に分解したものです。
MVPでは完全ローカル（計測/広告なし）、Safari/iOS 18以上、PDF.jsのworker/cmapsは同梱（確定）。

## マイルストーン（4週間目安）
- Week 1: 技術スパイク（PDF.js×pdf-lib連携、/Rotate・抽出・結合・メタデ/XMP、DCT判定）、データモデル/履歴の骨格
- Week 2: MVP UI（サムネ/プレビュー/ツール）実装、PWA/Workbox、書き出し（進捗/保存名）
- Week 3: 軽量化（ハイブリッド）実装、並列/Worker最適化、IDBサムネLRU
- Week 4: QA（E2E/A11y/受け入れ基準）、フィクスチャ整備、微調整/ドキュメント

## 優先度（MVP）
- Must: 閲覧・並べ替え・回転・削除・抽出・結合・メタデ編集/クリーン・軽量化・書き出し・PWA/オフライン・A11y・i18n(ja/en)
- Should: DCT再圧縮ファストパス・ページラベル確認ダイアログ・Undo/Redoグルーピング
- Could: 成果ダイアログの詳細サマリ・サイズ目標の自動反復（内部ロジック活用）
- v1.1: Pro解錠（オフライン）・Paywall経由での実行解放

## 1) プロジェクト/ビルド環境
- [x] Vite + React + TypeScript 初期化（build.target=es2022、module workers）
- [x] Tailwind 設定、基本テーマ/トークン
- [x] ランタイム定数 `__APP_VERSION__` 注入
- [x] PDF.js をローカル同梱（`public/pdfjs/pdf.worker.min.mjs` と `public/pdfjs/cmaps/**`）
- [x] pdf-lib 追加、型設定
- [x] Vitest 導入（ユニットテスト実行）
- [x] Playwright / axe-core 導入（最小セット）
- [x] Service Worker 設定（App Shell、更新通知トースト、同一オリジン制限）※Workbox未使用（カスタムSW）
- [x] CSP（MVP）: `default-src 'self'`, `script-src 'self'` 等をmeta/headersに反映

## 2) セキュリティ/ネットワーク
- [x] MVPは外部送信を完全OFF（解析/広告スクリプト未読込）
- [x] 外部送信制御はCSPで実施（SWは同一オリジン資産のみキャッシュ）
- [ ] 将来の計測フックはダミー実装（ビルドフラグで無効化）

## 3) PDFコア統合
- [x] PDF.js 初期化（workerSrc/cmapsパス、ESM Worker）
- [x] ドキュメントロード/解放、サムネ/本文レンダAPI
- [x] pdf-lib を用いた編集（内訳）
  - [x] ページ抽出
  - [x] 結合
  - [x] メタデータ更新（Info/XMP 同期含む）
  - [x] 書き出し
- [x] 暗号化PDFの検出と中断ダイアログ（v1非対応）

## 4) 中間表現/状態管理（Zustand）
- [x] Pageエンティティ: { uid, srcFileId, pageIndex, rotate, labels? }
- [x] 並び/選択/回転/削除を表す操作API
- [x] 履歴（最大50）: 500ms内の連続操作をグルーピング、5ステップ毎にフルスナップショット、約10MB上限
- [x] 結合確定は1ステップで履歴登録

## 5) UIスケルトン（A11y対応）
- [x] レイアウト: 左サムネlistbox、中央プレビュー（role=main）、右ツール、ヘッダー/フッター
- [x] 全体スクロール抑止（左右パネルのみスクロール）
- [x] サムネlistbox（複数選択・roving tabindex・ライブリージョン）
- [x] D&D（dnd-kit）+ キーボード操作（↑↓/Alt+↑↓/Home/End/PageUp/Down/Space/範囲）
- [x] 書き出し進捗ダイアログ（role=dialog/aria-modal/progressbar）
- [x] モーダルのフォーカストラップ/Esc
- [x] フッター表示（端末内処理の明示、ライセンス/プライバシー、同意管理リンク）

## 6) サムネイル/プレビュー
- [x] サムネ生成優先度制御
- [x] 近傍先読み（フォーカス周辺の事前生成）
- [x] DPRクランプ（縮小サムネのDPR反映）
- [ ] 仮想リスト（MVPは見送り）
- [x] IndexedDB LRUキャッシュ（最大件数のみによるPrune）
- [x] 回転はCSS即時反映→500ms後に再生成
- [x] プレビュー高解像度レンダ（ズーム/スクロールでキャンセル）

## 7) ページ操作（並べ替え/回転/削除/Undo-Redo）
- [x] 複数選択、D&D並べ替え、Alt+↑↓で移動
- [x] 回転（±90°、複数一括）→ /Rotate 更新（内容ストリームは再配置しない）
- [x] 削除とUndo復帰（位置/選択状態も復元）
- [x] 履歴UI（50ステップ、グループ化挙動）

## 8) 抽出（範囲指定→新規PDF）
- [x] 文字種正規化（全角→半角、空白除去）
- [x] パーサ: 単一N、A-B、カンマ区切り。記述順尊重、重複スキップ
- [x] エラー: 逆順範囲、0/負数、存在しないページ、文法、空/長すぎ（>200文字）
- [x] 出力: 現在の並び/回転を反映、元ドキュメントは不変
- [x] 抽出ファイル名 `{basename}-p{rangesNorm}.pdf`（長すぎ時の短縮/フォールバック）
- [x] 初期表示で空入力エラーは非表示（入力開始後のみ検証）

## 9) 結合
- [x] UI順で全ページ連結（混在ページサイズ/向き保持）
- [x] しおり/リンク/注釈/フォーム/添付維持と再マップ（NamedDestリネーム、フォーム名衝突回避`f{index}.`、NeedAppearances=true、XFAは保持のみ）
- [x] 添付重名の連番改名
- [x] ページラベル: 先頭PDFのみ採用。不整合時は確認ダイアログ（続行=ラベル削除/キャンセル=中止）

## 10) メタデータ
- [x] Info 読み取り表示（pdf-lib getterベース）
- [x] 編集UI（Title/Author/Subject/Keywords）
- [x] クリーンON時: 既存メタの非適用、Producer/ModDateのみ（CreationDateは保持）
- [x] 日付: ModDateをUTC形式で設定（Infoへ）
 - [x] エンコーディング: 非ASCIIはUTF-16BE+BOM
- [x] 同期規則（編集あり）: Infoへ上書き＋最小XMPを生成して付与
  - [x] XMP保持（編集なし）: clean=OFFかつ編集なしの場合は元XMPの保持を試行
- [x] 読み取り中インジケーター（ボタン/ステータスにスピナー表示）
- [x] UIの位置: 「履歴」と「結合」の間に配置

## 11) 軽量化（ハイブリッド）
- [x] 画像主体判定（operatorListの画像描画回数で判定）
- [x] ラスタライズ: pdf.js→Canvas→JPEG、/Rotate適用、長辺pxクランプ、アップスケール禁止
- [x] 白背景/DeviceRGBの明示設定
- [x] JPEGエンコード（ブラウザ既定サブサンプリング、メタデ除去）
- [ ] DCT再圧縮ファストパス（単一イメージ×DCTDecodeのみ対象、失敗時はフルレンダ）
- [x] 品質スライダとプリセット（画質優先/サイズ優先）
- [x] サイズ目標の自動反復（内部ロジック実装。UI未露出）
- [x] ハイブリッド: ベクタ保持ページは /Rotate のみ更新、ラスタページは内容に回転適用して /Rotate=0 正規化

## 12) 書き出し/保存
- [ ] PDF 1.5、常にフルリビルド（非リニアライズ）
  - 備考: 現状は pdf-lib 既定（1.7想定）。1.5固定は未実装。
- [x] 進捗: ページ単位カウント/キャンセル対応（加重なし）
- [ ] 進捗: analyze/render/encode/write の配点と集計、12fpsスロットル
- [x] ファイル名サニタイズ（ASCII固定・予約語・長さ・拡張子 .pdf）
- [x] 保存: File System Access API 優先、非対応はBlobダウンロード
- [x] 成果ダイアログ（サイズ削減率、スキップ件数）

## 13) 並列/Worker/縮退
- [ ] Worker分離、進捗/キャンセル/縮退イベント設計
- [ ] 並列: render 2–4、encode 1–2、バックプレッシャ
- [ ] 縮退段階（トリガ/OOM等）: サムネ縮小→並列低下→軽量化OFF→中断
- [ ] 成功時の段階リセット

## 14) ストレージ
- [x] IndexedDB: サムネLRUキャッシュ（上限＝件数Prune）
- [ ] 期限/容量上限・セッション終了スイープ
- [ ] navigator.storage.persist() 試行（ユーザー操作後）

## 15) アクセシビリティ
- [x] ランドマーク/スキップリンク/フォーカス順序
- [x] コントラスト/フォーカス可視性（基準値満たす）
- [x] ライブリージョン（status/alert/progressbar）
- [x] `prefers-reduced-motion` 対応
- [x] axe-core 自動検査で重大/中程度=0

## 16) i18n（ja/en 必須）
- [x] i18next + ICU 設定、辞書配置 `public/locales/{locale}/{namespace}.json`
- [x] ルーティング `/{locale}/...` と動的ロード
 - [x] 言語切替UI（即時反映、localStorageに保持）
- [x] 未翻訳は英語にフォールバック（dev警告）

## 17) PWA/更新通知
 - [x] App Shellプリキャッシュ（カスタムSW）
 - [x] 更新検知→トースト（今すぐ/後で）
 - [x] skipWaiting→clientsClaim→リロード制御
 - [x] アイドル再提示（編集中/重処理なしのときに再提示）

## 18) ライセンス/Pro（v1.1 実装、MVPはUIのみ）
- [x] 機能タグ: `flatten`, `sanitize_embeds`, `strip_js`, `batch_process`
- [x] `hasFeature(tag)` ガード、`guard(featureTag, onOk)` 共通関数
- [x] v1.0: Pro候補UIは鍵表示、押下でPaywallモーダルのみ
- [x] v1.1土台: ライセンス取り込みUI（貼り付け）、オフライン検証（Ed25519/@noble/ed25519）、BroadcastChannelで即時反映
  - 備考: 公開鍵は `PUBLIC_KEYS` に設定が必要。未設定時は検証NG。
  - ヘッダーに現在プラン（Free/Pro）バッジを表示し即時同期。

## 19) エラーハンドリング/コード
- [ ] エラーコード列挙（spec準拠）
- [x] ユーザー通知（トースト／書き出し失敗などの共通表示）
- [ ] 失敗時の継続/サマリ（バッチ/書き出し）

## 20) テスト/QA
- 単体
  - [x] 範囲パーサ
  - [x] ファイル名サニタイズ
  - [ ] Undo/Redo
  - [x] 品質スライダ→Q換算
- E2E（Playwright）
  - [ ] 並べ替え/回転/削除/抽出/結合/メタデ/軽量化/書き出しの代表動線
  - [ ] A11yキーボード操作、モーダル、ライブリージョン
  - [ ] オフライン動作（Service Worker有効）
  - [x] ライセンス解錠のタブ間同期（BroadcastChannel）
- A11y
  - [ ] axeで重大/中=0、コントラスト測定

## 21) フィクスチャ/ドキュメント
- [ ] `scripts/gen-fixtures.ts`（pdf-lib中心で自動生成、ダミー画像同梱）
- [ ] `docs/perf.md`（測定条件/端末/ブラウザ/手順）
- [x] ユーザー向け簡易ヘルプ/プライバシーポリシー

## 22) 受け入れ基準トレーサビリティ
- [ ] docs/spec.mdの受け入れ基準に対し、テストケースIDを対応付け

## 非対象（MVP）
- OCR/法的レダクション、パスワード復号/暗号化、バックエンド/アカウント/同期

## ブラウザ要件
- Desktop: Chrome/Edge 114+, Firefox 115+, Safari 18+
- Mobile: iOS Safari 18+、Android Chrome同等（FS Access非対応はBlob DLにフォールバック）

## 参考（spec主要参照）
- 入出力/メタデータ: docs/spec.md:142, 152–176
- 軽量化: docs/spec.md:177–205
- パフォーマンス/互換性: docs/spec.md:201–220
- 書き出し/保存: docs/spec.md:328–396
- 技術仕様: docs/spec.md:400–558
- 受け入れ基準/i18n/ライセンス: docs/spec.md:660–673
