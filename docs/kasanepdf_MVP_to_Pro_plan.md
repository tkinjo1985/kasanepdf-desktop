# kasanepdf: MVP→v1.1 Proライセンス導入計画（実装下地付き）
作成日時：2025-09-01 14:01:04 UTC+09:00

## 結論 / 方針
- ✅ **MVPはFreeのみで公開**し、**v1.1でProライセンスを実装**する。
- ⚠️ ただしMVPの段階で**Proを前提とした非機能の「骨組み」**（フック）を必ず仕込む。
- 🎯 目的は「MVPの体験は完成」「v1.1での改修は最小・UXは連続」。

---

## MVPで“今すぐ”入れておくべき下地（1–2日で仕込める最小セット）

### 1) エンタイトルメント層（空でも良い）
- `getEntitlements()` を用意（デフォは `{ plan: 'free', features: [] }` を返す）。
- `hasFeature('flatten')` のユーティリティを全Pro候補機能の呼び出し前に挟む（現時点は常にfalseでOK）。
- ストレージは IndexedDB/OPFS を前提に設計（キー例：`entitlements@v1`）。MVPでは実装容易性から一時的に `localStorage` でも可だが、API/キー名は固定しておき、v1.1でIDBに移行（マイグレーター経由）。

```ts
// entitlements.ts（MVP時点：常にFree）
type Entitlements = { plan:'free'|'pro'; features:string[]; ver:1 };
export function getEntitlements(): Entitlements {
  try {
    // NOTE: MVPは簡便のため localStorage を使用。v1.1で IndexedDB に移行するが、キー名とスキーマは不変。
    return JSON.parse(localStorage.getItem('entitlements@v1')!) ?? { plan:'free', features:[], ver:1 };
  } catch {
    return { plan:'free', features:[], ver:1 };
  }
}
export const hasFeature = (f:string) => getEntitlements().features.includes(f);
```

### 2) Paywallモーダルの“枠”だけ
- Pro機能ボタン押下時に**同一モーダル**を開く（文言は「近日公開／通知受付」）。
- **Waitlist登録**（メール収集）と**追加要望フォーム**を設置。
- 出し分けテキストはi18n化（後で価格や機能差を差し替え）。
- 鍵アイコンに `aria-label` とツールチップ（i18nキー例：`pro.locked_tooltip`）を付与。
- Waitlist送信はネットワーク通信が発生するため、送信直前に明示の同意テキストを表示（PDF等のユーザーファイルは送信しない）。

```ts
// paywall.ts（MVP：近日公開モーダルを開くだけ）
export function guard(feature:string, onOk:()=>void){
  if (hasFeature(feature)) return onOk();
  openPaywall(feature); // MVPは「近日公開 + 通知登録」
}
```

### 3) ライセンス導入UIの“入口”だけ
- 設定画面に「ライセンス」タブを追加（**MVPでは“Coming soon”**）。
- ファイルインポートUIの雛形と**バリデーション結果の出し方**だけ作る（実際の検証はv1.1で実装）。
- ストレージ移行テスト用に**ダミー保存/読込**を通す（I/O配線の確認）。

```ts
// settings-license.tsx（MVPダミー）
function LicensePane(){
  const [raw, setRaw] = useState<string>('');
  const onImport = () => {
    // MVPでは未実装。後方互換のための枠だけ確保。
    alert('ライセンス機能は近日公開です。メール登録でお知らせします。');
  };
  return (
    <Card>
      <CardHeader>ライセンス（近日公開）</CardHeader>
      <CardContent>
        <textarea value={raw} onChange={e => setRaw(e.target.value)} placeholder="ここにライセンス文字列（LJC/JWS風）を貼り付け"/>
        <Button onClick={onImport}>インポート</Button>
      </CardContent>
    </Card>
  )
}
```

### 4) 署名検証（Ed25519, オフライン）
- `verifyLicense(license: string): Promise<Entitlements>` を実装（Ed25519 / @noble/ed25519）。
- JWS風トークン（`b64url(header).b64url(payload).b64url(signature)`、`alg:EdDSA`,`kid`で鍵選択）。
- 公開鍵はプレースホルダとして同梱。`PUBLIC_KEYS[kid]` に base64url(pubkey) を設定すると有効化。

```ts
// license-verify.ts（MVPスタブ）
export async function verifyLicense(jws: string){
  // TODO(v1.1): Ed25519（@noble/ed25519）で公開鍵検証し、payloadからgrants/planを解決
  throw new Error('Not implemented in MVP');
}
```

### 5) UI配線の一貫化
- Pro候補ボタン（Flatten等）は**表示はするが鍵アイコン付き**。
- クリック→`if(!hasFeature('...')) openPaywall('...')` の導線を**全て同じ関数**に集約。

### 6) 文書・メッセージ
- LPとアプリ内に**「コア機能は無料で今後も継続／Proは業務向け拡張」**の宣言。
- 「PDFは送信しません」はMVPから明記。
- 規約・プライバシー・特商法は**Pro前提の節を空欄で用意**（後で追記）。
- 通信方針を明記：アプリは機能利用時にファイルや操作内容を送信しない。Waitlist登録・ヘルプ/購入ページ遷移など、ユーザーが明示操作した場合のみ最小限の通信を行う。

### 7) データ互換の準備
- IndexedDB/OPFSのキーに**バージョン付け**（例：`app-settings@v1`, `entitlements@v1`）。
- Service Worker更新で**古いキーは温存**する方針を決め、マイグレーター関数を空実装で配置。
- ビルド時に `__APP_VERSION__` を Vite の `define` で注入（MVP時点では未使用でも可）。v1.1でのバージョン境界チェックに利用。

---

## v1.1で“後から”実装すればよいもの
- 決済（Stripe Checkout/税設定/領収書）
- 署名鍵管理＆Webhook→ライセンス（LJC: JWS風/Ed25519）発行
- オフライン検証（Ed25519 / @noble/ed25519）とライセンス取り込み
- Pro機能の本実装（Flatten、埋込/JS除去、バッチ等）
- 管理ミニダッシュボード（再発行/失効）
- 価格表・返金ポリシーの本番文面

---

## ユーザー体験の“摩擦”を防ぐコツ
- **約束の一貫性**：「無料でできること」はMVPとv1.1で**後退させない**。
- **名称固定**：今からPro名称（例：**kasanepdf Pro**）と**機能タグ名**を決め、UI文言・i18nキーに反映。
- **早割/創業者特典**：MVP利用者は**Proを割引**（ライセンス発行時にクーポン配布）と宣言。

---

## v1.1移行時の受け入れ基準（E2E）
- [ ] **オフライン**でPro機能が実行できる（機内モードE2E）
- [ ] ライセンスインポート→**即時UI反映**（再読込不要）
- [ ] Free機能は**挙動もUIも不変**
- [ ] 旧バージョンからのアップデートで**データ破壊ゼロ**
- [ ] 価格/返金/問い合わせが**アプリ内1クリックで到達**
- [ ] 「PDFは送信しない」を**技術設計図orFAQ**で再確認できる
- [ ] 通信が発生する操作（Waitlist登録/外部ページ遷移など）は**明示の同意/表示**がある

---

## LP/アプリ内メッセージ雛形
- **Freeでできること**：結合・分割・回転・メタデータ編集・軽量化（※PDFは一切アップロードされません）
- **Pro（近日公開）**：配布用に最適化（Flatten / 埋込&スクリプト除去 / バッチ処理 …）
- **方針**：コア機能は無料で継続、Proは「壊れにくさ・業務効率」に特化。MVPユーザーには**特別価格**をご案内します。
- **通信について**：本アプリは機能利用時にデータ送信を行いません。通知登録などユーザーが選択した操作時のみ通信します。

---

## 変更履歴
- v0.1（2025-09-01 14:01:04 UTC+09:00）: 初版作成
- v0.2（2025-09-01）: 署名方式をEd25519に統一／用語を「LJC(JWS風)」に整理／ストレージ方針（IDB前提・キー固定）と通信方針の但し書きを追記／`__APP_VERSION__` 注入の準備を追加／アクセシビリティ(i18n/aria)補足
- v0.3（2025-09-05）: verifyLicense のEd25519実装を追加（公開鍵プレースホルダ）。ライセンスUIに現在プラン/付与機能/ステータス/リセットを表示。BroadcastChannelで即時反映（E2E実装）。
 - v0.4（2025-09-05）: ライセンス発行手順ドキュメントを追加（docs/license_issuing.md）。無期限発行（`--no-exp`）に対応。
