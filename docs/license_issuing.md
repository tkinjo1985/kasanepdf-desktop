## kasanepdf ライセンス発行手順（オフライン・Ed25519）

このドキュメントは、kasanepdf のオフラインライセンス（JWS風トークン）を発行・検証する手順をまとめたものです。

### 概要
- 方式: Ed25519（署名）/ JWS風トークン `base64url(header).base64url(payload).base64url(signature)`、先頭に `LJC:` を付与
- 検証: 完全オフライン（ブラウザ内）。kid に対応する公開鍵を内蔵し、署名・audience・期限を検証
- 反映: 成功すると `Entitlements`（plan/features）が即時適用（タブ間は BroadcastChannel で同期）

### 1) 前提ソフトウェア
- Node.js 18+（LTS 推奨）
- リポジトリ依存をインストール済み（`npm install` 済み）

### 2) キー管理（本番）
- 公開鍵はアプリに内蔵（`kid` 別に複数保持可能）
- 秘密鍵はアプリ外（署名サーバー/オフライン端末/CI シークレット）で厳密に保護

公開鍵の登録手順（本番鍵）
1. Ed25519 鍵ペアを用意（生成方法は後述「付録A」を参照）
2. 公開鍵（32バイト）を base64url 文字列に変換
3. `src/utils/licenseVerify.ts` の `PUBLIC_KEYS` に `kid` と base64url(pubkey) を追加
4. ビルドし、当該 `kid` を使って署名したトークンで Import → 有効化

注意: dev 用 `dev` 鍵は開発専用です。本番ビルドからは削除/無効化してください。

### 3) トークン仕様
- header 例: `{ "alg": "EdDSA", "kid": "k1", "typ": "LJC" }`
- payload 例:
  - `aud`: 文字列（既定 `kasanepdf`。アプリ側 `.env` の `VITE_LICENSE_AUD` と一致が必要）
  - `plan`: `free` | `pro`
  - `features`: 付与機能（例: `flatten, sanitize_embeds, strip_js, batch_process`）
  - `iat`/`nbf`/`exp`: 秒単位のUNIX時刻。`exp` 省略で無期限
  - `sub`/`iss`: 任意

アプリ側は以下を検証します:
- 署名（Ed25519 / kid 対応）
- audience（`payload.aud` が一致）
- 期限（`nbf` の前は無効、`exp` が過去は無効。`exp` なしは無期限）
- features は許可リストに正規化

### 4) 発行（サイン）方法
本リポには開発用サインスクリプトを同梱しています。

- スクリプト: `scripts/sign-license.mjs`
- dev秘密鍵: 既定のテスト鍵を内蔵（kid=`dev`）。本番では環境変数で差し替え必須
- 使い方（抜粋）:
  - Pro（30日）: `node scripts/sign-license.mjs --plan=pro --features=flatten,sanitize_embeds,strip_js,batch_process --days=30 --sub=user@example.com`
  - Pro（無期限）: `node scripts/sign-license.mjs --plan=pro --features=flatten,strip_js --no-exp --sub=user@example.com`
  - Free（無期限）: `node scripts/sign-license.mjs --free --no-exp --sub=user@example.com`
  - audience変更: `--aud=myapp`（アプリ側 `.env` の `VITE_LICENSE_AUD` と一致させる）
  - kid変更: `--kid=k1`
  - 本番秘密鍵で署名: `KASANEPDF_DEV_SK_HEX=<hex32bytes> node scripts/sign-license.mjs --kid=k1 ...`

出力: `LJC:...` で始まる1行のトークン。これをアプリの「設定 → ライセンス」に貼り付けて Import。

### 5) 検証・反映
- アプリ: 設定 → ライセンス → トークン貼付 → Import
- 成功: ヘッダーバッジが Pro、右パネルの🔒解除。タブ間も即時同期
- 失敗: 「無効なライセンス（LICENSE_XXXX）」を表示（Console に詳細）

代表的なエラーコード
- `LICENSE_FORMAT`/`LICENSE_HEADER`/`LICENSE_PAYLOAD`: トークン破損（base64url/JSON）
- `LICENSE_KID`/`LICENSE_KEY`: kid 未登録/鍵長不正
- `LICENSE_SIGNATURE`: 署名不一致
- `LICENSE_AUD`: audience 不一致
- `LICENSE_TIME`: 期限外（nbf/exp）
- `LICENSE_ALG`: alg 不正（EdDSA 以外）

### 6) 運用のヒント
- 鍵ローテーション: `PUBLIC_KEYS` に新旧 `kid` を並存 → 新規発行は新 `kid`、旧 `kid` は段階的に廃止
- 失効: 本方式はオフライン前提のため「全失効」はできません。短い期限＋再発行を推奨（無期限は取り扱い注意）
- セキュリティ: 秘密鍵はリポジトリに置かない。CI シークレット/オフライン端末で保護

---

### 付録A: Ed25519 鍵ペア生成（例）
ライブラリ: `@noble/ed25519` + `@noble/hashes`

例）Nodeワンライナー（公開鍵を base64url で出力）

```bash
node --input-type=module -e '
  import { sha512 } from "@noble/hashes/sha512";
  import * as ed from "@noble/ed25519";
  ed.etc.sha512Sync = (msg)=> sha512(msg);
  const skHex = crypto.randomUUID().replace(/-/g, "").slice(0,64); // 例: 擬似生成
  const sk = Buffer.from(skHex, "hex");
  const pk = await ed.getPublicKey(sk);
  const b64url = Buffer.from(pk).toString("base64").replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,'');
  console.log("SK_HEX=", skHex);
  console.log("PK_B64URL=", b64url);
'
```

生成した `PK_B64URL` を `PUBLIC_KEYS[kid]` に設定、`SK_HEX` を署名側の環境変数（`KASANEPDF_DEV_SK_HEX`）で使用してください。

---

### 付録B: トークンの正規化（注意）
チャット/メール経由の貼り付けで、全角記号や不可視文字が混入する場合があります。アプリ側では自動正規化（空白・改行・ゼロ幅除去、全角→ASCII 変換）を行いますが、うまくいかない場合はプレーンテキストで貼り付けてください。

