import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Footer } from './Footer'

export function ContactPage() {
  const { i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'

  const content = useMemo(() => {
    if (isJa) {
      return (
        <>
          <p className="text-xs text-[#E8E0D4]/60">最終更新日: 2026年3月17日</p>
          <h3 className="font-medium mt-4 mb-2">お問い合わせ</h3>
          <p>このアプリに関するご質問、ご意見、ご要望などがございましたら、以下の連絡先までお気軽にお問い合わせください。</p>

          <h4 className="font-medium mt-4 mb-2">連絡先</h4>
          <p><strong>メールアドレス:</strong> <a className="text-blue-400 hover:underline" href={`mailto:${contactEmail}`}>{contactEmail}</a></p>
          <p><strong>Twitter:</strong> <a className="text-blue-400 hover:underline" href="https://twitter.com/tkdeveloper1985" target="_blank" rel="noopener">@tkdeveloper1985</a></p>

          <h4 className="font-medium mt-4 mb-2">お問い合わせの際の注意事項</h4>
          <ul className="list-disc pl-5 mt-1">
            <li>お問い合わせはメールまたはTwitterでお受けしております。</li>
            <li>返信までにお時間をいただく場合がございます。</li>
            <li>技術的なご質問については、可能な限りお答えいたします。</li>
            <li>不具合のご報告の際は、ブラウザの種類、OS、発生した状況を詳しくお知らせいただけると助かります。</li>
          </ul>

          <h4 className="font-medium mt-4 mb-2">開発者について</h4>
          <p>このアプリは個人開発者によって作成されています。フィードバックを歓迎いたします。</p>
        </>
      )
    } else {
      return (
        <>
          <p className="text-xs text-[#E8E0D4]/60">Last updated: March 17, 2026</p>
          <h3 className="font-medium mt-4 mb-2">Contact</h3>
          <p>If you have any questions, feedback, or requests regarding this app, please feel free to contact us using the information below.</p>

          <h4 className="font-medium mt-4 mb-2">Contact Information</h4>
          <p><strong>Email:</strong> <a className="text-blue-400 hover:underline" href={`mailto:${contactEmail}`}>{contactEmail}</a></p>
          <p><strong>Twitter:</strong> <a className="text-blue-400 hover:underline" href="https://twitter.com/tkdeveloper1985" target="_blank" rel="noopener">@tkdeveloper1985</a></p>

          <h4 className="font-medium mt-4 mb-2">Contact Guidelines</h4>
          <ul className="list-disc pl-5 mt-1">
            <li>We accept inquiries via email or Twitter.</li>
            <li>Please allow some time for responses.</li>
            <li>We will answer technical questions to the best of our ability.</li>
            <li>When reporting bugs, please include details about your browser, OS, and the circumstances of the issue.</li>
          </ul>

          <h4 className="font-medium mt-4 mb-2">About the Developer</h4>
          <p>This app was created by an individual developer. Feedback is always welcome.</p>
        </>
      )
    }
  }, [isJa])

  return (
    <div className="min-h-screen bg-[#1A1A2E] text-[#E8E0D4] flex flex-col">
      <div className="flex-1 p-4 overflow-auto pb-14">
        <div className="max-w-4xl mx-auto">
          <Link to="/" className="text-blue-400 hover:underline mb-4 inline-block">&larr; {isJa ? '戻る' : 'Back'}</Link>
          <div className="bg-primary-700 border border-accent-700/20 rounded-lg p-6">
            <h1 className="text-xl font-semibold mb-4">{isJa ? 'お問い合わせ' : 'Contact'}</h1>
            <div className="prose prose-invert max-w-none">
              {content}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  )
}
