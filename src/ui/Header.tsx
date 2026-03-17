import { useRef } from 'react'
import { FileText, Settings, HelpCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigateToLocale, type Locale } from '../i18n'
import { useEntitlements } from '../state/entitlements'
import { useAuth } from '../state/auth'
import { useUiLayout } from '../state/uiLayout'
import { useFileLoader } from '../hooks/useFileLoader'

export function Header({ onOpenHelp, onOpenPrivacy, onOpenSettings }: { onOpenHelp?: () => void; onOpenPrivacy?: () => void; onOpenSettings?: () => void }) {
  const { t, i18n } = useTranslation('common')
  const inputRef = useRef<HTMLInputElement>(null)
  const { loadFiles } = useFileLoader()
  const plan = useEntitlements(s => s.entitlements.plan)
  const user = useAuth(s => s.user)
  const authLoading = useAuth(s => s.loading)
  const signIn = useAuth(s => s.signIn)
  const signOut = useAuth(s => s.signOut)
  const toggleLeft = useUiLayout(s => s.toggleLeft)
  const toggleRight = useUiLayout(s => s.toggleRight)

  function switchLang(lang: 'ja'|'en') {
    try { localStorage.setItem('locale', lang) } catch {}
    i18n.changeLanguage(lang)
    // Update URL prefix and push state
    navigateToLocale(lang as Locale)
  }

  return (
    <header className="glass flex items-center justify-between p-4 border-b border-accent-700/20 backdrop-blur-xl shadow-lg relative z-50">
      <div className="flex items-center gap-2 lg:gap-4">
        <button className="lg:hidden p-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth" onClick={toggleLeft} aria-label="Toggle pages">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <span className="text-3xl bg-gradient-to-r from-accent-400 via-accent-500 to-primary-400 bg-clip-text text-transparent">
            {t('ui.app_title')}
          </span>
        </h1>
        <input ref={inputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={async e => { await loadFiles(e.target.files); if (inputRef.current) inputRef.current.value = '' }} />
        <button className="px-3 lg:px-4 py-2 rounded-lg btn-gradient text-sm font-medium text-white shadow-lg hover:shadow-xl transition-smooth hover:scale-105" onClick={() => inputRef.current?.click()}>
          <span className="flex items-center gap-2">
            <FileText size={20} strokeWidth={1.5} />
            <span className="hidden sm:inline">{t('ui.add_file')}</span>
          </span>
        </button>
      </div>
      <div className="flex items-center gap-2 lg:gap-3 text-xs">
        <button className="lg:hidden p-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth" onClick={toggleRight} aria-label="Toggle tools">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
        </button>
        {!authLoading && !user && (
          <button
            className="hidden lg:flex px-3 py-1.5 rounded-lg btn-gradient text-sm font-medium text-white shadow hover:shadow-lg transition-smooth hover:scale-105"
            onClick={signIn}
          >
            {t('auth.login')}
          </button>
        )}
        {user && (
          <div className="hidden lg:flex items-center gap-2">
            {user.photoURL && (
              <img src={user.photoURL} alt="" className="w-7 h-7 rounded-full border border-accent-700/20" referrerPolicy="no-referrer" />
            )}
            <button
              className="px-2 py-1 rounded-lg glass-light hover:bg-primary-600/60 text-xs text-[#E8E0D4]/80 transition-smooth"
              onClick={signOut}
            >
              {t('auth.logout')}
            </button>
          </div>
        )}
        <span aria-live="polite" className={`hidden lg:inline-flex px-3 py-1.5 rounded-lg font-medium transition-smooth ${plan==='pro' ? 'bg-gradient-to-r from-accent-500/30 to-accent-600/30 border border-accent-500/50 text-accent-100 shadow-lg' : 'glass-light text-[#E8E0D4]'}`}>
            {t(plan === 'pro' ? 'plan.pro' : 'plan.free')}
          </span>
        <button
            className="hidden lg:flex px-3 py-1.5 rounded-lg glass-light hover:bg-primary-600/60 border border-accent-700/20 text-[#E8E0D4] transition-smooth hover:scale-105 shadow"
            onClick={() => onOpenSettings?.()}
          >
            <span className="flex items-center gap-1.5">
              <Settings size={16} strokeWidth={1.5} />
              {t('ui.settings')}
            </span>
          </button>
        <button
          className="hidden lg:flex px-3 py-1.5 rounded-lg glass-light hover:bg-primary-600/60 border border-accent-700/20 text-[#E8E0D4] transition-smooth hover:scale-105 shadow"
          onClick={() => onOpenHelp?.()}
        >
          <span className="flex items-center gap-1.5">
            <HelpCircle size={16} strokeWidth={1.5} />
            {t('ui.help')}
          </span>
        </button>
        <div className="hidden lg:flex items-center gap-2 glass-light px-3 py-1.5 rounded-lg border border-accent-700/20">
          <span className="text-[#E8E0D4]/80">{t('lang.switch')}:</span>
          <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('ja') ? 'bg-primary-600 text-white shadow' : 'hover:bg-primary-600/60'}`} onClick={() => switchLang('ja')}>{t('lang.ja')}</button>
          <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('en') ? 'bg-primary-600 text-white shadow' : 'hover:bg-primary-600/60'}`} onClick={() => switchLang('en')}>{t('lang.en')}</button>
        </div>
      </div>
    </header>
  )
}
