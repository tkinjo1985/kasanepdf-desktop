# オフライン検証・買い切りライセンス仕様書（Webブラウザアプリ）
**版**: 1.0  
**作成**: 2025-09-01 06:46  
**対象**: Vite + React + TypeScript + Tailwind + Zustand + dnd-kit + i18next + Workbox (PWA) + PDF.js / pdf-lib + Canvas API + JSZip  
**方針**: アプリ実行時は**完全フロントエンドのみ**（ネット通信なし）。配布側で Stripe Checkout により決済後、**署名付きライセンス**をメール送付。アプリは**公開鍵検証**で権利を解決。

---

## 1. 目的と背景
- 本アプリは**買い切り**課金モデルを採用し、**ユーザログイン機能を持たない**。
- ランタイムは**ブラウザのみ**で完結（サーバ問い合わせなし）。
- 不正対策は「強固な停止」より**“現実的な抑止”**を重視：署名検証、バージョン境界、WASM/難読化、ウォーターマーク表示、価値アセット暗号化。

### 非達成事項（制約）
- 返金・チャージバック後の**強制停止**は不可（旧版は動作する可能性あり）。
- **厳密な台数制限**は不可（サーバ照会なしのため）。

---

## 2. 全体アーキテクチャ

```
[User] --(Stripe Checkout 決済)--> [Stripe]
     <--(メール: .lic ライセンス)--- [配布側: 署名器/ノーコード]
[Webアプリ(ブラウザ)] --(オフライン)--> [ライセンス検証(公開鍵)]
```

- 配布側（社内/CI）は**秘密鍵**を安全に保管し、決済完了（`checkout.session.completed`）時に**署名付きライセンス**を生成。
- ユーザはメールで受け取った**ライセンス文字列/.lic**をアプリに入力/ドラッグ&ドロップ。
- アプリは**公開鍵のみ**を同梱し、**Ed25519**署名検証→権利解決→ローカル保存（IndexedDB）。

---

## 3. Stripe Checkout 連携（配布側運用）

### 3.1 設定
- **Product/Price**: one-time（買い切り）
- **Checkout Session**: success_url に `{CHECKOUT_SESSION_ID}` を含める（任意）。
- **Webhook** 最低購読イベント:
  - `checkout.session.completed`: 購入成立→ライセンス生成・送付
  - `refund.created` / `charge.refunded`: 返金記録
  - `charge.dispute.created`: チャージバック記録

### 3.2 メタデータ
Checkout Session `metadata` に以下を設定（省略時の既定値あり）：
- `product_id`: 例 `pdfkit-pro`
- `updates_rule`: 例 `<=1.x`（買い切りの境界）
- `features`: 例 `export,ocr`
- `kid`: 署名鍵ID（鍵ローテ対応）

### 3.3 配布側処理（例）
- トリガ: Webhook（または Zapier/Make）
- アクション1: `signLicense(payload, kid)` で `.lic` 生成（Ed25519 署名）
- アクション2: `customer_details.email` 宛にメール送付（本文に文字列 / 添付）
- アクション3（任意）: 社内DBに購入記録と `revoked` フラグ用行を保持（将来の配布/サポート運用に利用）

---

## 4. ライセンス仕様

### 4.1 形式（JWS風）
```
license := base64url(header) "." base64url(payload) "." base64url(signature)
header.typ = "LJC"
header.alg = "Ed25519"
header.kid = "<鍵ID>"
```
- 署名メッセージ: `canonicalJson(header) + "." + canonicalJson(payload)`  
- 文字列化は**キー名ソート済み JSON**（canonical JSON）。

### 4.2 ペイロード（署名対象）
```json
{
  "v": 1,
  "pid": "pdfkit-pro",
  "email": "buyer@example.com",
  "grants": { "updates": "<=1.x", "features": ["export", "ocr"] },
  "issued_at": 1751328000,
  "kid": "2025-08-ed25519"
}
```

### 4.3 鍵とローテーション
- 算法: **Ed25519**
- `kid` で公開鍵を選択。バンドルには**複数公開鍵**を含め、旧鍵は**猶予期間**を持って廃止。

---

## 5. フロントエンド実装（React + TS）

### 5.1 依存
- `@noble/ed25519`（署名検証）
- IndexedDB（永続化）。将来 OPFS も可。
- Zustand（状態）/ i18next（文言）/ Tailwind（UI）。

### 5.2 主要モジュール
- `src/lib/license/base64url.ts`: base64url, UTF-8, canonical JSON
- `src/lib/license/schema.ts`: 型定義
- `src/lib/license/version.ts`: `<=1.x` 等のルール判定
- `src/lib/license/verify.ts`: 文字列→デコード→Ed25519 検証
- `src/lib/storage/idb.ts`: IndexedDB 簡易KV
- `src/state/licenseStore.ts`: 読込/検証/保存（Zustand）
- `src/components/LicenseDialog.tsx`: 入力/ドロップUI（i18n）
- `src/components/LicenseGate.tsx`: 起動時ゲート + ウォーターマーク表示

### 5.3 公開鍵の埋め込み
```ts
const PUBKEYS: Record<string, Uint8Array> = {
  "2025-08-ed25519": new Uint8Array([ /* 32 bytes */ ])
};
```

### 5.4 バージョン境界のチェック
- Vite の `define` で `__APP_VERSION__` を埋め込み。
- `isVersionAllowed(__APP_VERSION__, payload.grants.updates)` で判定。

### 5.5 永続化
- IndexedDB に `license:string` と `license:payload`、`firstActivatedAt`、`deviceId`（ランダム）を保存。

### 5.6 UI / A11y / i18n
- ダイアログは**貼り付け**・**.lic ドロップ**・**ファイル選択**を提供。
- i18next: `public/locales/<locale>/license.json` に翻訳キー。
- Playwright + axe-core による自動A11y検査。

---

## 6. PDF/画像処理への統合（ウォーターマーク）

### 6.1 PDF.js（表示）
- ページ描画後、Canvas に**半透明テキスト**で `Licensed to {email}` を重畳。
- pdf-lib（生成/編集）時も、**透かしレイヤ**を追加可能。

### 6.2 画像処理
- Canvas / OffscreenCanvas / ImageBitmap による描画チェーンの最終段でウォーターマーク。
- PWA のオフライン処理でも動作。

---

## 7. PWA / セキュリティ

### 7.1 Workbox
- App Shell キャッシュ。SW 更新時は**再読み込み通知**。
- ライセンスは IndexedDB のため SW 更新に非依存。

### 7.2 CSP / SRI
- 例: `Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline';`
- 署名検証コードと主要バンドルに SRI を付与（ホスティング要件に応じて）。

### 7.3 難読化 / WASM
- ライセンス検証の**コア**は Rust→WASM 化が望ましい（JS 単体より逆コンが難）。
- 重要アセット（テンプレ/辞書/モデル等）は**暗号化**し、ライセンスの一部から鍵導出して復号。

### 7.4 自己整合性チェック（任意）
- ビルド時ハッシュを埋め込み、起動時に主要モジュールのハッシュ検証。

---

## 8. エラーハンドリング / UX
- 代表コード: `errors.signature invalid`, `errors.version_not_allowed`, `errors.unknown_kid` を i18n で表示。
- ライセンス無効時は**機能ロック**とし、購入案内/ヘルプへ誘導。

---

## 9. テスト計画
- **ユニット（Vitest）**: base64url, canonical JSON, 署名検証、バージョン判定。
- **E2E（Playwright）**: 初回起動→ライセンス入力→機能解放→再起動で持続。
- **A11y（axe-core）**: ライセンスダイアログのコントラスト/ラベル/キーボード操作。

---

## 10. 運用（配布側）

### 10.1 鍵管理
- Ed25519 秘密鍵は**社内金庫**（HSM/ハードウェアトークン/秘密管理）で保管。
- 鍵ローテ: 新 `kid` の公開鍵をアプリに追加 → 旧鍵は段階的に停止。

### 10.2 返金・異議の扱い
- アプリ側は停止できないため、**新バージョン（>1.x）の配布**や**再送/サポート**で運用差別化。

### 10.3 ノーコード開始手順（例）
1) Stripe: 「Checkout Session Completed」をトリガ  
2) Code（JS）で `signLicense()` 実行  
3) Email（SendGrid/SES）で `.lic` 送付  

---

## 11. 参考実装スニペット

### 11.1 署名（配布側 / Node）
```ts
import * as ed from "@noble/ed25519";
import { canonicalJson } from "./canonical";

const KID = "2025-08-ed25519";
const priv = Uint8Array.from(Buffer.from(process.env.LIC_PRIV_HEX!, "hex"));

export async function signLicense(payload: any) {
  const header = { alg: "Ed25519", typ: "LJC", kid: KID };
  const h = canonicalJson(header);
  const p = canonicalJson(payload);
  const msg = new TextEncoder().encode(`${h}.${p}`);
  const sig = await ed.sign(msg, priv);
  return toB64u(h) + "." + toB64u(p) + "." + toB64u(sig);
}
```

### 11.2 検証（フロント）
```ts
import * as ed from "@noble/ed25519";
// PUBKEYS[kid] をバンドル

export async function verify(lic: string) {
  const [h, p, s] = lic.split(".");
  const header = JSON.parse(fromB64u(h));
  const payload = JSON.parse(fromB64u(p));
  const msg = enc(canonicalJson(header) + "." + canonicalJson(payload));
  const ok = await ed.verify(fromB64u(s), msg, PUBKEYS[header.kid]);
  if (!ok) throw new Error("signature invalid");
  return payload;
}
```

---

## 12. データ仕様（ローカル）
- `license:string`: 署名付き文字列
- `license:payload`: 検証済み JSON
- `deviceId`: 初回生成のランダムID（UX用途）
- `firstActivatedAt`: epoch sec

---

## 13. 画面フロー
1. 初回起動 → ライセンス未登録 → **LicenseDialog** 表示  
2. 文字列貼付/`.lic` ドロップ → 検証 → 保存  
3. 利用中は常に UI 右下に「Licensed to {email}」ウォーターマーク  
4. 設定ページで**ライセンス確認/削除/再インポート**

---

## 14. 非機能要件
- **パフォーマンス**: 署名検証は 5ms 前後（デスクトップ想定）。初回のみ。
- **アクセシビリティ**: フォーカスリング, aria-label, 色コントラスト準拠。
- **国際化**: i18next + ICU MessageFormat。文言はコード分割で遅延ロード。
- **ブラウザ対応**: Evergreen 最新2世代 + iOS Safari 最新。

---

## 15. 変更管理
- 仕様変更は本ドキュメントのバージョンをインクリメント。
- 公開鍵追加/削除は `kid` 履歴に追記。

---

## 付録 A: i18n キー例（`public/locales/ja/license.json`）
```json
{
  "title": "ライセンス入力",
  "dropzone_label": ".lic ファイルをドロップ",
  "drop_hint": ".lic をドロップするか、下に貼り付けてください",
  "textarea_label": "ライセンス文字列を貼り付け",
  "activate": "有効化",
  "choose_file": "ファイルを選択",
  "privacy": "ライセンスは端末内（IndexedDB）にのみ保存されます。ネットワーク通信は行いません。",
  "errors": {
    "signature invalid": "署名が不正です。",
    "version_not_allowed": "このバージョンではご利用いただけません。",
    "unknown key id": "不明な鍵IDです。"
  }
}
```

## 付録 B: ビルド設定（抜粋）
- Vite `define`: `__APP_VERSION__` を注入（`package.json` の version を流用）。
- CSP ヘッダ設定（ホスティング環境に応じて）。
- Workbox: App Shell precache + 更新通知。

## 付録 C: 受領メールテンプレ（例）
```
件名: Your License for {product_name}

本文:
Thank you for your purchase.
Please copy the license string below or save the attached .lic file,
and activate it in the app (Settings → License).

{license_string}

Support: {support_url}
```

---

## 承認基準（Acceptance Criteria）
- [ ] ライセンス未登録時、アプリ機能がロックされる。
- [ ] `.lic` 文字列/ファイルからの**オフライン検証**が成功し、機能が解放される。
- [ ] アプリ再起動後も**オフラインのまま**有効。
- [ ] `<=1.x` ルールで**メジャー境界**が適用される。
- [ ] UI に**ウォーターマーク**（メール）が表示される。
- [ ] Vitest/Playwright/axe-core のテストが合格する。
