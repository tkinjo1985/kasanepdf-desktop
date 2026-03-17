import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export function Footer() {
  const { t } = useTranslation('common')
  return (
    <footer
      role="contentinfo"
      className="fixed bottom-0 left-0 right-0 z-40 text-xs text-[#E8E0D4]/60 border-t border-accent-700/20 px-3 py-2 flex flex-col items-center gap-1 sm:flex-row sm:justify-between sm:gap-3 bg-[#1A1A2E]"
    >
      <div className="shrink-0 hidden sm:block">{t('footer.local_only')}</div>
      <nav className="flex-1 mx-0 sm:mx-3" aria-label="Footer">
        <div className="grid grid-cols-3 md:grid-cols-5 gap-1 sm:gap-2 justify-items-center">
          <Link
            to="/terms"
            className="px-2 py-1 rounded bg-primary-700 hover:bg-primary-600 border border-accent-700/20 text-[#E8E0D4]"
          >
            {t('footer.terms')}
          </Link>
          <Link
            to="/tokushoho"
            className="px-2 py-1 rounded bg-primary-700 hover:bg-primary-600 border border-accent-700/20 text-[#E8E0D4]"
          >
            {t('footer.tokushoho')}
          </Link>
          <Link
            to="/privacy"
            className="px-2 py-1 rounded bg-primary-700 hover:bg-primary-600 border border-accent-700/20 text-[#E8E0D4]"
          >
            {t('footer.privacy')}
          </Link>
          <Link
            to="/contact"
            className="px-2 py-1 rounded bg-primary-700 hover:bg-primary-600 border border-accent-700/20 text-[#E8E0D4]"
          >
            {t('footer.contact')}
          </Link>
          <Link
            to="/about"
            className="px-2 py-1 rounded bg-primary-700 hover:bg-primary-600 border border-accent-700/20 text-[#E8E0D4]"
          >
            {t('footer.about')}
          </Link>
        </div>
      </nav>
      <div className="shrink-0">&copy; {new Date().getFullYear()} tkdeveloper. All rights reserved.</div>
    </footer>
  )
}
