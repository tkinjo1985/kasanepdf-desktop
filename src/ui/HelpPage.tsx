import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Footer } from './Footer'
import { HelpContent } from './HelpContent'

export function HelpPage() {
  const { t, i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')

  return (
    <div className="min-h-screen bg-[#1A1A2E] text-[#E8E0D4] flex flex-col">
      <div className="flex-1 p-4 overflow-auto pb-14">
        <div className="max-w-4xl mx-auto">
          <Link to="/" className="text-blue-400 hover:underline mb-4 inline-block">&larr; {isJa ? '戻る' : 'Back'}</Link>
          <div className="bg-primary-700 border border-accent-700/20 rounded-lg p-6">
            <h1 className="text-xl font-semibold mb-4">{t('ui.help')}</h1>
            <HelpContent />
          </div>
        </div>
      </div>
      <Footer />
    </div>
  )
}
