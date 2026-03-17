import { useTranslation } from 'react-i18next'
import { navigateToLocale, type Locale } from '../i18n'

export function LanguageSwitcher({ className, labelClassName }: {
  className?: string
  labelClassName?: string
}) {
  const { t, i18n } = useTranslation('common')

  function switchLang(lang: 'ja' | 'en') {
    try { localStorage.setItem('locale', lang) } catch {}
    i18n.changeLanguage(lang)
    navigateToLocale(lang as Locale)
  }

  return (
    <div className={`flex items-center gap-2 glass-light px-3 py-2 rounded-lg border border-accent-700/20 ${className ?? ''}`}>
      <span className={`text-[#E8E0D4]/80 ${labelClassName ?? ''}`}>{t('lang.switch')}:</span>
      <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('ja') ? 'bg-primary-600 text-white shadow' : 'hover:bg-primary-600/60'}`} onClick={() => switchLang('ja')}>{t('lang.ja')}</button>
      <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('en') ? 'bg-primary-600 text-white shadow' : 'hover:bg-primary-600/60'}`} onClick={() => switchLang('en')}>{t('lang.en')}</button>
    </div>
  )
}
