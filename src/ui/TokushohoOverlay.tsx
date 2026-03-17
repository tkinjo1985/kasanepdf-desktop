import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiLayout } from '../state/uiLayout'

export function TokushohoOverlay() {
  const { i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const containerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const email = import.meta.env.VITE_SELLER_EMAIL || 't.kinjo@tkdeveloper.jp'
  const open = useUiLayout(s => s.overlay === 'tokushoho')
  const closeOverlay = useUiLayout(s => s.closeOverlay)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeOverlay() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, closeOverlay])

  const contentText = useMemo(() => {
    return [
      '【事業者】',
      '・ 事業者名：金城 匠',
      '・ 運営責任者：金城 匠',
      `・ メールアドレス：${email}`,
      '※お問い合わせはメールで受け付けます。電話での対応行っておりません。',
      '※電話番号についてはお問い合わせ先メールアドレスにてご請求をいただければ、遅滞なく開示いたします。',
      '※住所についてはお問い合わせ先メールアドレスにてご請求をいただければ、遅滞なく開示いたします。',
      '',
      '【販売価格】',
      '・ 各商品・プランのページに税込価格（消費税を含む）で表示します。',
      '',
      '〈追加手数料等〉',
      '・ クレジットカード分割手数料：お客様のカード会社の規約に基づき発生する場合があります。',
      '・ 銀行振込手数料：現在銀行振込には対応しておりません。',
      '・ 配送料：デジタル商品のため なし（物理的な発送がある場合は条件を明示します）。',
      '',
      '【代金の支払時期・方法】',
      '・ 支払方法：クレジットカード等（Stripe等の決済システムを利用）。',
      '・ 支払時期：購入手続き時に即時決済されます。カード会社の引落日は各社の規定に従います。',
      '・ 領収書：決済完了後にStripeから自動送信される領収書メールをご確認ください（紙の領収書が必要な場合は事前にお問い合わせください）。',
      '',
      '【商品の引渡時期／役務の提供時期】',
      '・ 決済確認後、即座にPro機能が有効化されます（システム障害等により遅延する場合は別途ご連絡します）。',
      '',
      '【返品・キャンセル・返金について】',
      '・ デジタル商品の性質上、購入確定後の返品・返金は原則としてお受けしておりません。',
      `・ ただし、当方の責に帰す不具合（Pro機能が有効化されない等）が発生した場合は、購入日から7日以内に ${email} 宛てにご連絡ください。確認のうえ、返金またはPro機能の再有効化で対応いたします。`,
      '',
      '〈キャンセル可否の基準〉',
      '・ 購入手続き完了前：いつでもキャンセル可能。',
      '・ 購入手続き完了後：原則不可。ただし上記の不具合対応は除きます。',
      '',
      '【動作環境・必要要件（該当する場合）】',
      '・ 対応ブラウザ：最新版の Chrome／Safari／Firefox／Edge',
      '',
      '【サポート体制】',
      `・ 窓口：${email}`,
      '・ 対応時間：平日 10:00〜18:00（祝日・年末年始を除く）',
      '・ 返答目安：原則2営業日以内にご返信します。繁忙期は遅れる場合があります。',
      '',
      '【特別な販売条件】',
      '・ 反社会的勢力等への提供はお断りします。',
      '',
      '【クーリング・オフについて】',
      '・ 本サービスはインターネットを通じて提供するデジタルコンテンツの販売に該当するため、クーリング・オフ制度の適用対象外です。',
      '',
      '【事業者への連絡先】',
      `・ メール：${email}`,
      '',
      '【関連ポリシー】',
      '・ 利用規約：サイト内「利用規約」ページを参照してください。',
      '・ プライバシーポリシー：サイト内「プライバシーポリシー」ページを参照してください。',
    ].join('\n')
  }, [email])

  const contentTextEn = useMemo(() => {
    return [
      'Seller Information Based on the Specified Commercial Transactions Act',
      '',
      '--------------------------------------------------',
      '',
      '【Seller】',
      '- Seller Name: Takumi Kinjo',
      '- Person in Charge of Operations: Takumi Kinjo',
      `- Email Address: ${email}`,
      '※Inquiries are accepted by email. We do not provide phone support.',
      '※Phone number will be disclosed without delay upon request via the contact email address.',
      '※Address will be disclosed without delay upon request via the contact email address.',
      '',
      '--------------------------------------------------',
      '',
      '【Sales Price】',
      '- Tax-inclusive prices (including consumption tax) are displayed on each product/plan page.',
      '',
      '〈Additional Fees, etc.〉',
      '- Credit card installment fees: May occur in accordance with the customer\'s card company\'s regulations.',
      '- Bank transfer fees: Bank transfer is not currently supported.',
      '- Shipping fees: None for digital products (conditions will be clearly stated if physical shipping is involved).',
      '',
      '--------------------------------------------------',
      '',
      '【Payment Timing and Methods】',
      '- Payment Methods: Credit cards, etc. (using payment systems such as Stripe).',
      '- Payment Timing: Immediate settlement at the time of purchase procedure. Debit dates follow each company\'s regulations.',
      '- Receipts: Please refer to the receipt email automatically sent by Stripe after settlement (please inquire in advance if a paper receipt is required).',
      '',
      '--------------------------------------------------',
      '',
      '【Delivery Timing of Goods/Services】',
      '- After confirmation of settlement, Pro features are activated immediately (contact separately if delayed due to system failures, etc.).',
      '',
      '--------------------------------------------------',
      '',
      '【Returns, Cancellations, and Refunds】',
      '- Due to the nature of digital products, returns and refunds are not accepted in principle after purchase confirmation.',
      `- However, if there is a defect attributable to us (Pro features not activated, etc.), please contact ${email} within 7 days from the date of purchase. After confirmation, we will respond with a refund or reactivation of Pro features.`,
      '',
      '〈Cancellation Possibility Criteria〉',
      '- Before completion of purchase procedure: Cancellation possible at any time.',
      '- After completion of purchase procedure: Not possible in principle. Excludes the above defect responses.',
      '',
      '--------------------------------------------------',
      '',
      '【Operating Environment and Requirements (if applicable)】',
      '- Supported Browsers: Latest versions of Chrome/Safari/Firefox/Edge',
      '',
      '--------------------------------------------------',
      '',
      '【Support System】',
      `- Contact: ${email}`,
      '- Response Hours: Weekdays 10:00-18:00 (excluding holidays and year-end/New Year)',
      '- Response Time: Reply within 2 business days in principle. May be delayed during busy periods.',
      '',
      '--------------------------------------------------',
      '',
      '【Special Sales Conditions】',
      '- Provision to antisocial forces, etc., is refused.',
      '',
      '--------------------------------------------------',
      '',
      '【Cooling-Off Period】',
      '- This service falls under the sale of digital content provided via the Internet, and is not subject to the cooling-off system.',
      '',
      '--------------------------------------------------',
      '',
      '【Contact Information for Seller】',
      `- Email: ${email}`,
      '',
      '--------------------------------------------------',
      '',
      '【Related Policies】',
      '- Terms of Use: Refer to the "Terms of Use" page on the site.',
      '- Privacy Policy: Refer to the "Privacy Policy" page on the site.',
      '',
      '--------------------------------------------------',
    ].join('\n')
  }, [email])

  const content = useMemo(() => {
    if (isJa) {
      return <div className="whitespace-pre-wrap text-sm text-slate-300">{contentText}</div>
    } else {
      return <div className="whitespace-pre-wrap text-sm text-slate-300">{contentTextEn}</div>
    }
  }, [isJa, contentText, contentTextEn])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={isJa ? '特定商取引法に基づく表記' : 'Seller Information'}>
      <div ref={containerRef} className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(760px,92%)] h-[min(80vh,720px)] text-slate-200 shadow-lg flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-semibold">{isJa ? '特定商取引法に基づく表記' : 'Seller Information'}</h2>
          <button ref={closeBtnRef} className="px-2 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={closeOverlay}>{isJa ? '閉じる' : 'Close'}</button>
        </div>
        <div className="flex-1 min-h-0 overflow-auto pr-1">
          {content}
        </div>
      </div>
    </div>
  )
}
