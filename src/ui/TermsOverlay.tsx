import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiLayout } from '../state/uiLayout'

export function TermsOverlay() {
  const { i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const containerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'
  const open = useUiLayout(s => s.overlay === 'terms')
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
          <p className="text-xs text-slate-400">最終改定日: 2026年3月17日</p>
          <h3 className="font-medium mt-4 mb-2">利用規約</h3>
          <p>連絡先：{contactEmail}</p>

          <h4 className="font-medium mt-3">第1条（本規約の適用）</h4>
          <p>1. 本規約は、当方が開発、提供する「kasanepdf」（以下「本サービス」）の利用に関する条件を定めるものです。</p>
          <p>2. ユーザーは、本サービスを利用することにより、本規約に同意したものとみなされます。</p>

          <h4 className="font-medium mt-3">第2条（定義）</h4>
          <p>1. 当方とは、本サービスを開発する個人または法人をいいます。</p>
          <p>2. 「ユーザー」とは、本サービスを利用する個人または法人をいいます。</p>
          <p>3. 「本ソフトウェア」とは、ブラウザ上で動作するPDF編集アプリケーション一式（PWAを含む）をいいます。</p>
          <p>4. 「アカウント」とは、Firebase Authentication（Google OAuth）を通じて作成されるユーザーアカウントをいいます。</p>

          <h4 className="font-medium mt-3">第3条（規約の変更）</h4>
          <p>1. 当方は、必要に応じて本規約を変更することができます。変更後の本規約は、本サービス上に表示した時点または当方が定める時点から効力を生じます。</p>
          <p>2. 重要な変更を行う場合、当方は合理的な方法で事前に通知します（PWA更新トースト等のUI通知を含みます）。</p>

          <h4 className="font-medium mt-3">第4条（提供内容・特徴）</h4>
          <p>1. 本サービスは、PDFの回転・並べ替え・結合・抽出・メタデータ編集/クリーン・軽量化および書き出し等の機能を、ブラウザ内のみで処理します。ファイルはサーバーに送信されません。</p>
          <p>2. 本サービスはPWAとして提供され、オフライン環境でも編集から書き出しまで利用できます。</p>
          <p>3. アカウント認証およびライセンス管理のため、本サービスはGoogle社のFirebaseおよびStripe社の決済サービスを利用します。これらのクラウドサービスとの通信が発生しますが、ユーザーが編集するPDFファイルの内容がこれらのサービスに送信されることはありません。</p>

          <h4 className="font-medium mt-3">第5条（動作条件・対応環境）</h4>
          <p>1. 推奨ブラウザは最新版のChrome/Edge/Firefoxです。</p>
          <p>2. OffscreenCanvas非対応環境ではフォールバック動作となります。</p>
          <p>3. WCAG 2.2 AA相当のアクセシビリティ目標を掲げていますが、すべての環境で完全な適合を保証するものではありません。</p>

          <h4 className="font-medium mt-3">第6条（料金・プラン・ライセンス）</h4>
          <p>1. 本サービスはFreeプランおよびProプランを提供します。Proプランは、Googleアカウントでログイン後、Stripe社の決済システムを通じて購入することで利用可能になります。</p>
          <p>2. 有償機能・価格・支払方法・返金方針は、別途当方が定めるページに記載します（特定商取引法表記を含む）。</p>
          <p>3. 決済処理はStripe, Inc.を通じて行われます。当方はクレジットカード番号等の決済情報を直接保持しません。</p>
          <p>4. 当方は、本ソフトウェアの非独占的・譲渡不可・再許諾不可の使用許諾をユーザーに付与します。アカウントの共有・貸与、その他ライセンスの回避行為は禁止します。</p>

          <h4 className="font-medium mt-3">第6条の2（アカウント）</h4>
          <p>1. Proプランの利用にはアカウント登録が必要です。アカウント登録はGoogle OAuthを通じて行われます。</p>
          <p>2. ユーザーは、自己のアカウントを適切に管理し、第三者に利用させないものとします。</p>
          <p>3. アカウントの不正利用により生じた損害について、当方は故意または重過失がある場合を除き責任を負いません。</p>
          <p>4. ユーザーは、アカウントの削除を希望する場合、当方に連絡することで削除を要求できます。</p>

          <h4 className="font-medium mt-3">第7条（データの取扱い）</h4>
          <p>1. 本サービスは、ユーザーが投入するPDF等のファイルを端末内でのみ処理し、当方サーバーへ送信しません。ただし、以下の情報はクラウドサービスに送信・保存されます。</p>
          <ul className="list-disc pl-5 mt-1">
            <li>アカウント情報（Firebase Authentication経由：メールアドレス、表示名、プロフィール画像URL）</li>
            <li>決済情報（Stripe社が直接管理。当方はカード番号等を保持しません）</li>
            <li>ライセンス状態（Firestore：購入履歴、プラン情報）</li>
          </ul>
          <p>2. ユーザーのファイル・生成物はブラウザのストレージ/メモリ上で一時的に扱われ（サムネイル等の一時キャッシュ含む）、セッションの要件に従い削除・縮退される場合があります。</p>
          <p>3. メタデータの編集/クリーン機能では、情報（Title/Author等）やXMPの削除・同期などを行う場合があります。</p>
          <p>4. ユーザーは、当方に対して自己のデータ（当方が管理するアカウント情報等）の削除を要求することができます（当方は合理的な期間内に対応します）。ただし、法令に基づく保存義務がある場合はこれに従って保持することがあります。</p>
          <p>5. 詳細は別途「プライバシーポリシー」に定めます。</p>

          <h4 className="font-medium mt-3">第8条（ユーザーの責任）</h4>
          <p>1. ユーザーは、自己の責任において本サービスを利用し、入力・編集・書き出し結果の適法性、正確性、有用性を確認するものとします。</p>
          <p>2. ユーザーは、本サービスの利用に必要な端末・回線・ブラウザ環境を自己の費用と責任で準備・維持するものとします。</p>

          <h4 className="font-medium mt-3">第9条（禁止事項）</h4>
          <p>ユーザーは、以下の行為をしてはなりません。</p>
          <p>1. 法令または公序良俗に違反する行為、他者の権利侵害行為。</p>
          <p>2. リバースエンジニアリング、解析、改変、無断複製、再配布等（法令で許容される範囲を除く）。</p>
          <p>3. ライセンスの不正取得・回避、Pro機能の不正解錠。</p>
          <p>4. 本サービスの脆弱性を悪用する行為、過度な負荷を与える行為。</p>
          <p>5. 本サービスの趣旨に照らして不適切と当方が判断する行為。</p>

          <h4 className="font-medium mt-3">第10条（保証の否認）</h4>
          <p>1. 当方は、本サービスがユーザーの特定の目的に適合すること、完全性・正確性・有用性・互換性・不具合の不存在を保証しません。</p>
          <p>2. 現行バージョンでは、OCR/法的レベルのレダクション、パスワード付PDFの復号等は非対応です。</p>
          <p>3. ブラウザ・端末・OS等の環境差異により本サービスの全部または一部が利用できない場合があります（最小対応バージョンやフォールバックを参照）。</p>

          <h4 className="font-medium mt-3">第11条（免責・責任の制限）</h4>
          <p>1. 本サービスの利用によりユーザーに生じた損害（データ消失、業務中断、逸失利益を含むがこれらに限られない）について、故意または重過失がある場合を除き、責任を負いません。</p>
          <p>2. 責任を負う場合であっても、その賠償額は、過去12か月間にユーザーが当方に実際に支払った本サービスの対価の総額（無償の場合は1万円を上限）を超えないものとします。</p>
          <p>3. 本条の規定は、消費者契約法その他強行法規により責任制限が無効となる場合には、当該範囲で適用されません。</p>
          <p>4. ユーザーが本規約に違反して当方または第三者に損害を与えた場合、当該ユーザーは自己の費用と責任において当方および当方の関係者を補償し、損害（合理的な弁護士費用を含む）を賠償するものとします。ただし、当方の故意または重大な過失による損害についてはこの限りではありません。</p>

          <h4 className="font-medium mt-3">第12条（第三者サービス・OSS）</h4>
          <p>1. 本サービスは以下の第三者サービスを利用しています。</p>
          <ul className="list-disc pl-5 mt-1">
            <li>Firebase（Google LLC）：認証、データベース</li>
            <li>Stripe, Inc.：決済処理</li>
            <li>Google Analytics：アクセス解析</li>
          </ul>
          <p>2. 本サービスは第三者のオープンソースソフトウェア等を利用しており、そのライセンス表記は別途ページに掲示します。</p>
          <p>3. ユーザーは当該第三者サービスおよびソフトウェアに関する条件にも従うものとします。</p>

          <h4 className="font-medium mt-3">第13条（権利帰属）</h4>
          <p>1. 本サービスおよび本ソフトウェアに関する知的財産権は当方または当方にライセンスを許諾する第三者に帰属します。</p>

          <h4 className="font-medium mt-3">第14条（利用停止・解除）</h4>
          <p>1. 当方は、ユーザーが本規約に違反した場合、通知のうえ又は緊急の場合は通知なく、本サービスの利用停止・ライセンスの無効化等の措置を講じることができます。</p>
          <p>2. 当方は、やむを得ない事由により本サービスの全部または一部を中止・終了することがあります。</p>

          <h4 className="font-medium mt-3">第15条（不可抗力）</h4>
          <p>当方またはユーザーの責に帰すべき事由によらない、天災地変、戦争、動乱、暴動、内乱、労働争議、法令の制定改廃、公権力の行使、通信事業者の重大な障害その他当事者の合理的支配を越える事由により、本サービスの提供が遅延、不能又は変更された場合、当方はその責任を負わないものとします。</p>

          <h4 className="font-medium mt-3">第16条（輸出管理・制裁遵守）</h4>
          <p>ユーザーは、本サービスおよび本ソフトウェアの利用にあたり、適用法令（輸出管理、経済制裁等）を遵守するものとします。</p>

          <h4 className="font-medium mt-3">第17条（反社会的勢力の排除）</h4>
          <p>当方およびユーザーは、相手方に対し、反社会的勢力に該当しないこと、関与しないことを表明・保証し、違反した場合は何らの催告を要せず契約を解除できるものとします。</p>

          <h4 className="font-medium mt-3">第18条（準拠法・裁判管轄）</h4>
          <p>1. 本規約は日本法に準拠し、同法に従って解釈されます。</p>
          <p>2. 本サービスに関して当方とユーザーとの間に生じた紛争については、東京地方裁判所を第一審の専属的合意管轄裁判所とします。</p>

          <h4 className="font-medium mt-3">付則</h4>
          <p>1. 本規約は2025年9月5日から施行します。</p>
          <p>2. 2026年3月17日改定：アカウント機能（Firebase Authentication）および決済機能（Stripe）の導入に伴い、第2条、第4条、第6条、第6条の2（新設）、第7条、第12条、第13条を改定。</p>
          <p>3. 仕様・UI上の表示は、最新版の仕様に従い変更されることがあります。</p>
        </>
      )
    } else {
      return (
        <>
          <p className="text-xs text-slate-400">Last Revised: March 17, 2026</p>
          <h3 className="font-medium mt-4 mb-2">Terms of Use</h3>
          <p>Contact: {contactEmail}</p>

          <h4 className="font-medium mt-3">Article 1 (Application of These Terms)</h4>
          <p>1. These Terms govern the use of "kasanepdf" (hereinafter "the Service") developed and provided by us.</p>
          <p>2. By using the Service, the user agrees to these Terms.</p>

          <h4 className="font-medium mt-3">Article 2 (Definitions)</h4>
          <p>1. "We" means the individual or entity developing the Service.</p>
          <p>2. "User" means the individual or entity using the Service.</p>
          <p>3. "Software" means the entire PDF editing application suite (including PWA) that runs in the browser.</p>
          <p>4. "Account" means the user account created through Firebase Authentication (Google OAuth).</p>

          <h4 className="font-medium mt-3">Article 3 (Changes to Terms)</h4>
          <p>1. We may change these Terms as necessary. The revised Terms will take effect when displayed on the Service or at the time we specify.</p>
          <p>2. In the case of significant changes, we will notify users in a reasonable manner (including UI notifications such as PWA update toasts).</p>

          <h4 className="font-medium mt-3">Article 4 (Service Content and Features)</h4>
          <p>1. The Service processes PDF rotation, reordering, merging, extraction, metadata editing/cleaning, and export functions entirely within the browser. Files are not sent to our servers.</p>
          <p>2. The Service is provided as a PWA and can be used for editing to export even in offline environments.</p>
          <p>3. For account authentication and license management, the Service uses Google's Firebase and Stripe's payment services. Communication with these cloud services occurs, but the contents of PDF files being edited by the user are never sent to these services.</p>

          <h4 className="font-medium mt-3">Article 5 (Operating Conditions and Supported Environments)</h4>
          <p>1. Recommended browsers are the latest versions of Chrome/Edge/Firefox.</p>
          <p>2. Fallback operations apply in environments that do not support OffscreenCanvas.</p>
          <p>3. We aim for WCAG 2.2 AA level accessibility, but we do not guarantee complete compliance in all environments.</p>

          <h4 className="font-medium mt-3">Article 6 (Pricing, Plans, and Licenses)</h4>
          <p>1. The Service provides a Free plan and a Pro plan. The Pro plan becomes available by logging in with a Google account and purchasing through Stripe's payment system.</p>
          <p>2. Paid features, prices, payment methods, and refund policies are listed on the page we designate (including Specific Commercial Transaction Act notices).</p>
          <p>3. Payment processing is handled through Stripe, Inc. We do not directly store credit card numbers or other payment credentials.</p>
          <p>4. We grant the user a non-exclusive, non-transferable, non-sublicensable license to use the Software. Sharing or lending accounts, or any other acts to circumvent licensing, is prohibited.</p>

          <h4 className="font-medium mt-3">Article 6-2 (Accounts)</h4>
          <p>1. Account registration is required to use the Pro plan. Account registration is performed through Google OAuth.</p>
          <p>2. Users shall properly manage their accounts and shall not allow third parties to use them.</p>
          <p>3. We shall not be liable for damages caused by unauthorized use of accounts, except in cases of intentional or gross negligence on our part.</p>
          <p>4. Users may request deletion of their account by contacting us.</p>

          <h4 className="font-medium mt-3">Article 7 (Handling of Data)</h4>
          <p>1. The Service processes user-provided PDF files and similar data entirely on the device and does not send them to our servers. However, the following information is transmitted to and stored on cloud services:</p>
          <ul className="list-disc pl-5 mt-1">
            <li>Account information (via Firebase Authentication: email address, display name, profile picture URL)</li>
            <li>Payment information (directly managed by Stripe. We do not store card numbers or similar credentials)</li>
            <li>License status (Firestore: purchase history, plan information)</li>
          </ul>
          <p>2. User files and outputs are temporarily handled in the browser's storage/memory (including temporary caches for thumbnails), and may be deleted or degraded according to session requirements.</p>
          <p>3. In metadata editing/cleaning functions, information (such as Title/Author) or XMP may be deleted or synchronized.</p>
          <p>4. Users may request deletion of their data (account information managed by us, etc.) from us, and we will respond within a reasonable period. However, if there is an obligation to retain under laws, we will retain it accordingly.</p>
          <p>5. For further details, please refer to our Privacy Policy.</p>

          <h4 className="font-medium mt-3">Article 8 (User Responsibilities)</h4>
          <p>1. Users shall use the Service at their own responsibility and confirm the legality, accuracy, usefulness, etc., of input, editing, and export results.</p>
          <p>2. Users shall prepare and maintain the necessary devices, lines, browser environments, etc., at their own expense and responsibility.</p>

          <h4 className="font-medium mt-3">Article 9 (Prohibited Matters)</h4>
          <p>Users shall not engage in the following:</p>
          <p>1. Acts that violate laws or public order, or infringe on the rights of others.</p>
          <p>2. Reverse engineering, analysis, modification, unauthorized reproduction, redistribution, etc. (except as permitted by law).</p>
          <p>3. Illegal acquisition or circumvention of licenses, illegal unlocking of Pro features.</p>
          <p>4. Acts that exploit vulnerabilities in the Service or impose excessive load.</p>
          <p>5. Acts deemed inappropriate by us in light of the Service's purpose.</p>

          <h4 className="font-medium mt-3">Article 10 (Disclaimer of Warranties)</h4>
          <p>1. We do not warrant that the Service suits the user's specific purposes, completeness, accuracy, usefulness, compatibility, or absence of defects.</p>
          <p>2. The current version does not support OCR/legal-level redaction, decryption of password-protected PDFs, etc.</p>
          <p>3. Due to differences in browser, device, OS, etc., some or all of the Service may not be usable (refer to minimum supported versions or fallbacks).</p>

          <h4 className="font-medium mt-3">Article 11 (Disclaimer and Limitation of Liability)</h4>
          <p>1. We shall not be liable for damages incurred by the user due to the use of the Service (including data loss, business interruption, lost profits, etc.), except in cases of intentional or gross negligence.</p>
          <p>2. If liable, the amount of compensation shall not exceed the total amount of the Service's consideration actually paid by the user to us in the past 12 months (limited to 10,000 yen if free).</p>
          <p>3. This provision shall apply to the extent that limitation of liability is invalid under mandatory laws such as the Consumer Contract Act.</p>
          <p>4. If the user violates these Terms and causes damage to us or third parties, the user shall compensate us and our related parties for the damage (including reasonable attorney's fees) at their own expense and responsibility. However, this does not apply to damage caused by our intentional or serious negligence.</p>

          <h4 className="font-medium mt-3">Article 12 (Third-Party Services and OSS)</h4>
          <p>1. The Service uses the following third-party services:</p>
          <ul className="list-disc pl-5 mt-1">
            <li>Firebase (Google LLC): Authentication, database</li>
            <li>Stripe, Inc.: Payment processing</li>
            <li>Google Analytics: Access analysis</li>
          </ul>
          <p>2. The Service uses third-party open-source software, and license notices are posted on a separate page.</p>
          <p>3. Users shall comply with the terms and conditions of such third-party services and software.</p>

          <h4 className="font-medium mt-3">Article 13 (Intellectual Property Rights)</h4>
          <p>1. Intellectual property rights related to the Service and Software belong to us or third parties who license them to us.</p>

          <h4 className="font-medium mt-3">Article 14 (Suspension or Termination of Use)</h4>
          <p>1. If the user violates these Terms, we may suspend or terminate the use of the Service or invalidate the license after notification or without notification in emergencies.</p>
          <p>2. We may suspend or terminate all or part of the Service for unavoidable reasons.</p>

          <h4 className="font-medium mt-3">Article 15 (Force Majeure)</h4>
          <p>We shall not be liable if the provision of the Service is delayed, impossible, or changed due to causes not attributable to us or the user, such as natural disasters, wars, disturbances, riots, civil unrest, labor disputes, enactment or amendment of laws, exercise of public authority, major failures of telecommunications carriers, or other causes beyond the reasonable control of the parties.</p>

          <h4 className="font-medium mt-3">Article 16 (Compliance with Export Controls and Sanctions)</h4>
          <p>Users shall comply with applicable laws (export controls, economic sanctions, etc.) in using the Service and Software.</p>

          <h4 className="font-medium mt-3">Article 17 (Exclusion of Antisocial Forces)</h4>
          <p>We and the user represent and warrant to each other that they do not fall under antisocial forces and are not involved, and in case of violation, the contract can be terminated without any notice.</p>

          <h4 className="font-medium mt-3">Article 18 (Governing Law and Jurisdiction)</h4>
          <p>1. These Terms shall be governed by and construed in accordance with Japanese law.</p>
          <p>2. Disputes between us and the user regarding the Service shall be subject to the exclusive jurisdiction of the Tokyo District Court as the court of first instance.</p>

          <h4 className="font-medium mt-3">Supplementary Provisions</h4>
          <p>1. These Terms shall come into effect on September 5, 2025.</p>
          <p>2. Revised on March 17, 2026: Articles 2, 4, 6, 6-2 (new), 7, 12, and 13 were revised to reflect the introduction of account functionality (Firebase Authentication) and payment functionality (Stripe).</p>
          <p>3. Specifications and UI displays may be changed in accordance with the latest specifications.</p>
        </>
      )
    }
  }, [isJa])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={isJa ? '利用規約' : 'Terms of Use'}>
      <div ref={containerRef} className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(760px,92%)] h-[min(80vh,720px)] text-slate-200 shadow-lg flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-semibold">{isJa ? '利用規約' : 'Terms of Use'}</h2>
          <button ref={closeBtnRef} className="px-2 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={closeOverlay}>{isJa ? '閉じる' : 'Close'}</button>
        </div>
        <div className="flex-1 min-h-0 overflow-auto pr-1">
          {content}
        </div>
      </div>
    </div>
  )
}
