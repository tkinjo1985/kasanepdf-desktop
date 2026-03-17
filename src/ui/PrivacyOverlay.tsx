import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiLayout } from '../state/uiLayout'

export function PrivacyOverlay() {
  const { i18n, t } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const containerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const email = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'
  const open = useUiLayout(s => s.overlay === 'privacy')
  const closeOverlay = useUiLayout(s => s.closeOverlay)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeOverlay() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, closeOverlay])

  const content = useMemo(() => {
    if (isJa) {
      return (
        <>
          <p className="text-xs text-slate-400">最終更新日: 2026年3月17日</p>
          <p className="mt-2">kasanepdf（以下、「本アプリ」といいます）は、ユーザーのプライバシーを尊重し、個人情報の保護に最大限の注意を払っています。</p>

          <h3 className="font-medium mt-4 mb-2">データの取り扱い</h3>
          <p><strong>本アプリは、PDFファイルの編集処理をすべてユーザーの端末（ブラウザ）内で完結して行います。</strong></p>
          <p className="mt-1">編集対象のPDFファイル、およびそこから抽出されるメタデータ、サムネイル画像などの情報を、外部のサーバーに送信またはアップロードすることはありません。</p>
          <p className="mt-1">ただし、アカウント認証・決済処理・アクセス解析の目的で、以下に記載する情報をクラウドサービスに送信します。</p>

          <h3 className="font-medium mt-4 mb-2">アカウント情報</h3>
          <p>Proプランの利用にあたり、Google OAuth（Firebase Authentication）を通じてアカウント登録を行います。この際、以下の情報がFirebase（Google LLC）に送信・保存されます。</p>
          <ul className="list-disc pl-5 mt-1">
            <li>メールアドレス</li>
            <li>表示名</li>
            <li>プロフィール画像URL</li>
          </ul>
          <p className="mt-1">これらの情報は、ユーザーの認証およびライセンス管理の目的でのみ利用します。</p>

          <h3 className="font-medium mt-4 mb-2">決済情報</h3>
          <p>Proプランの購入時、決済処理はStripe, Inc.を通じて行われます。</p>
          <p className="mt-1">クレジットカード番号等の決済情報はStripe社が直接管理しており、当方のサーバーやデータベースに保存されることはありません。</p>
          <p className="mt-1">購入履歴およびライセンス状態は、Firebase（Firestore）上に保存されます。</p>
          <p className="mt-1">Stripe社のプライバシーポリシーについては、<a className="text-blue-400 hover:underline" href="https://stripe.com/jp/privacy" target="_blank" rel="noreferrer noopener">こちら</a>をご覧ください。</p>

          <h3 className="font-medium mt-4 mb-2">アクセス解析（Google Analytics）</h3>
          <p>本アプリでは、サービスの改善や利用状況の分析を目的として、Google社の提供するアクセス解析ツール「Googleアナリティクス」を利用しています。</p>
          <p className="mt-1">Googleアナリティクスは、Cookieを利用して、お客様のトラフィックデータを収集します。このトラフィックデータは匿名で収集されており、個人を特定するものではありません。収集される情報には、お使いのブラウザの種類、OS、アクセスしたページ、滞在時間などが含まれますが、これらによって個人が識別されることはありません。</p>
          <p className="mt-1">収集されたデータはGoogle社によって管理されます。Google社のプライバシーポリシーについては、<a className="text-blue-400 hover:underline" href="https://policies.google.com/privacy?hl=ja" target="_blank" rel="noreferrer noopener">こちら</a>をご覧ください。</p>
          <p className="mt-1">お客様は、ブラウザの設定でCookieを無効にすることや、<a className="text-blue-400 hover:underline" href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noreferrer noopener">Googleアナリティクス オプトアウト アドオン</a>を利用することで、データ収集を拒否することができます。</p>

          <h3 className="font-medium mt-4 mb-2">利用するクラウドサービス</h3>
          <p>本アプリは、以下のクラウドサービスを利用しています。各サービスにおける個人情報の取扱いについては、それぞれのプライバシーポリシーをご確認ください。</p>
          <ul className="list-disc pl-5 mt-1">
            <li>Firebase / Google Cloud（Google LLC）：認証、データベース — <a className="text-blue-400 hover:underline" href="https://policies.google.com/privacy?hl=ja" target="_blank" rel="noreferrer noopener">プライバシーポリシー</a></li>
            <li>Stripe, Inc.：決済処理 — <a className="text-blue-400 hover:underline" href="https://stripe.com/jp/privacy" target="_blank" rel="noreferrer noopener">プライバシーポリシー</a></li>
            <li>Google Analytics：アクセス解析 — <a className="text-blue-400 hover:underline" href="https://policies.google.com/privacy?hl=ja" target="_blank" rel="noreferrer noopener">プライバシーポリシー</a></li>
          </ul>

          <h3 className="font-medium mt-4 mb-2">ブラウザのストレージ利用</h3>
          <p>本アプリは、処理の高速化や利便性向上のため、以下の情報をユーザーのブラウザのローカルストレージ（IndexedDBなど）に保存することがあります。</p>
          <ul className="list-disc pl-5 mt-1">
            <li>ページのサムネイル画像のキャッシュ</li>
            <li>その他、アプリの設定に関する情報</li>
          </ul>
          <p className="mt-1">これらのデータは、お使いのブラウザの設定からいつでも削除することが可能です。</p>

          <h3 className="font-medium mt-4 mb-2">使用しているライブラリ</h3>
          <p>本アプリは、以下のオープンソースライブラリを使用しています。</p>
          <ul className="list-disc pl-5 mt-1">
            <li>PDF.js: Mozillaが提供するPDFレンダリングライブラリ。Apache License 2.0の下でライセンスされています。詳細は<a className="text-blue-400 hover:underline" href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noreferrer noopener">公式サイト</a>をご覧ください。</li>
          </ul>

          <h3 className="font-medium mt-4 mb-2">データの削除</h3>
          <p>ユーザーは、当方に対してアカウント情報および関連データの削除を要求することができます。削除を希望される場合は、下記の連絡先までお問い合わせください。当方は合理的な期間内に対応します。</p>
          <p className="mt-1">ただし、法令に基づく保存義務がある場合は、当該義務の範囲内で保持することがあります。</p>

          <h3 className="font-medium mt-4 mb-2">お問い合わせ</h3>
          <p>本プライバシーポリシーに関するご質問やご懸念がある場合は、以下の連絡先までお問い合わせください。</p>
          <p className="mt-1"><a className="text-blue-400 hover:underline" href={`mailto:${email}`}>{t('contact.email', { email })}</a></p>
        </>
      )
    }
    return (
      <>
        <p className="text-xs text-slate-400">Last updated: March 17, 2026</p>
        <p className="mt-2">kasanepdf (hereinafter referred to as "this application") respects user privacy and pays the utmost attention to the protection of personal information.</p>

        <h3 className="font-medium mt-4 mb-2">Data Handling</h3>
        <p><strong>This application performs all PDF editing processing entirely within the user's device (browser).</strong></p>
        <p className="mt-1">No PDF files being edited, metadata extracted from them, or thumbnail images are transmitted or uploaded to an external server.</p>
        <p className="mt-1">However, for the purposes of account authentication, payment processing, and access analysis, the information described below is sent to cloud services.</p>

        <h3 className="font-medium mt-4 mb-2">Account Information</h3>
        <p>To use the Pro plan, account registration is performed through Google OAuth (Firebase Authentication). The following information is transmitted to and stored on Firebase (Google LLC):</p>
        <ul className="list-disc pl-5 mt-1">
          <li>Email address</li>
          <li>Display name</li>
          <li>Profile picture URL</li>
        </ul>
        <p className="mt-1">This information is used solely for user authentication and license management purposes.</p>

        <h3 className="font-medium mt-4 mb-2">Payment Information</h3>
        <p>When purchasing the Pro plan, payment processing is handled through Stripe, Inc.</p>
        <p className="mt-1">Payment credentials such as credit card numbers are managed directly by Stripe and are not stored on our servers or databases.</p>
        <p className="mt-1">Purchase history and license status are stored on Firebase (Firestore).</p>
        <p className="mt-1">For more information on Stripe's privacy policy, please see <a className="text-blue-400 hover:underline" href="https://stripe.com/privacy" target="_blank" rel="noreferrer noopener">here</a>.</p>

        <h3 className="font-medium mt-4 mb-2">Access Analysis (Google Analytics)</h3>
        <p>This application uses Google Analytics, an access analysis tool provided by Google, for the purpose of improving our services and analyzing usage.</p>
        <p className="mt-1">Google Analytics uses cookies to collect your traffic data. This traffic data is collected anonymously and does not personally identify you. The information collected includes your browser type, OS, pages visited, and time spent on each page, but this does not identify you personally.</p>
        <p className="mt-1">The collected data is managed by Google. For more information on Google's privacy policy, please see <a className="text-blue-400 hover:underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer noopener">here</a>.</p>
        <p className="mt-1">You can refuse data collection by disabling cookies in your browser settings or by using the <a className="text-blue-400 hover:underline" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noreferrer noopener">Google Analytics Opt-out Add-on</a>.</p>

        <h3 className="font-medium mt-4 mb-2">Cloud Services Used</h3>
        <p>This application uses the following cloud services. For information on how personal data is handled by each service, please refer to their respective privacy policies.</p>
        <ul className="list-disc pl-5 mt-1">
          <li>Firebase / Google Cloud (Google LLC): Authentication, database — <a className="text-blue-400 hover:underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer noopener">Privacy Policy</a></li>
          <li>Stripe, Inc.: Payment processing — <a className="text-blue-400 hover:underline" href="https://stripe.com/privacy" target="_blank" rel="noreferrer noopener">Privacy Policy</a></li>
          <li>Google Analytics: Access analysis — <a className="text-blue-400 hover:underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer noopener">Privacy Policy</a></li>
        </ul>

        <h3 className="font-medium mt-4 mb-2">Use of Browser Storage</h3>
        <p>This application may store the following information in your browser's local storage (such as IndexedDB) to speed up processing and improve convenience.</p>
        <ul className="list-disc pl-5 mt-1">
          <li>Cache of page thumbnail images</li>
          <li>Other information related to application settings</li>
        </ul>
        <p className="mt-1">This data can be deleted at any time from your browser's settings.</p>

        <h3 className="font-medium mt-4 mb-2">Third-Party Libraries</h3>
        <p>This application uses the following open-source libraries.</p>
        <ul className="list-disc pl-5 mt-1">
          <li>PDF.js: A PDF rendering library provided by Mozilla. It is licensed under the Apache License 2.0. For more details, please visit the <a className="text-blue-400 hover:underline" href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noreferrer noopener">official website</a>.</li>
        </ul>

        <h3 className="font-medium mt-4 mb-2">Data Deletion</h3>
        <p>Users may request deletion of their account information and related data by contacting us at the address below. We will respond within a reasonable period.</p>
        <p className="mt-1">However, if there is a legal obligation to retain data, we may retain it to the extent required by such obligation.</p>

        <h3 className="font-medium mt-4 mb-2">Contact Us</h3>
        <p>If you have any questions or concerns about this privacy policy, please contact us at the following:</p>
        <p className="mt-1"><a className="text-blue-400 hover:underline" href={`mailto:${email}`}>{t('contact.email', { email })}</a></p>
      </>
    )
  }, [isJa])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={isJa ? 'プライバシーポリシー' : 'Privacy Policy'}>
      <div ref={containerRef} className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(760px,92%)] h-[min(80vh,720px)] text-slate-200 shadow-lg flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-semibold">{isJa ? 'プライバシーポリシー' : 'Privacy Policy'}</h2>
          <button ref={closeBtnRef} className="px-2 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={closeOverlay}>{isJa ? '閉じる' : 'Close'}</button>
        </div>
        <div className="flex-1 min-h-0 overflow-auto pr-1">
          {content}
        </div>
      </div>
    </div>
  )
}
