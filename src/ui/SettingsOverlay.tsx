import { useEffect, useRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Settings, User, Check, X } from 'lucide-react'
import { useEntitlements, devUnlockPro } from '../state/entitlements'
import { useAuth } from '../state/auth'
import { getCustomerPortalUrl } from '../utils/stripe'
import { useUiLayout } from '../state/uiLayout'

export function SettingsOverlay() {
  const { t } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const open = useUiLayout(s => s.overlay === 'settings')
  const closeOverlay = useUiLayout(s => s.closeOverlay)
  const ent = useEntitlements(s => s.entitlements)
  const user = useAuth(s => s.user)
  const signIn = useAuth(s => s.signIn)
  const signOut = useAuth(s => s.signOut)
  const [portalLoading, setPortalLoading] = useState(false)

  const featureNames = useMemo(() => {
    const tags = ent.features || []
    if (!tags.length) return [] as string[]
    return tags.map(tag => {
      const key = ('pro.feature.' + tag) as any
      const translated = t(key, { defaultValue: '' }) as string
      return translated || tag
    })
  }, [ent.features, t])

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeOverlay() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, closeOverlay])

  if (!open) return null

  async function handlePortal() {
    if (!user) return
    setPortalLoading(true)
    try {
      const url = await getCustomerPortalUrl(user.uid)
      window.open(url, '_blank')
    } catch (e) {
      console.error('Portal error:', e)
    } finally {
      setPortalLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('settings.title') as string}>
      <div className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(740px,95%)] text-[#E8E0D4] shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-5">
          <Settings size={32} strokeWidth={1.5} />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-primary-400 via-accent-400 to-primary-500 bg-clip-text text-transparent">{t('settings.title')}</h2>
        </div>

        {/* Account section */}
        <section className="mb-5">
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <User size={24} strokeWidth={1.5} />
            <span>{t('settings.account.title')}</span>
          </h3>

          {user ? (
            <div className="glass-light p-4 rounded-xl border border-accent-700/20 mb-4">
              <div className="flex items-center gap-3 mb-3">
                {user.photoURL && (
                  <img src={user.photoURL} alt="" className="w-10 h-10 rounded-full border border-accent-700/20" referrerPolicy="no-referrer" />
                )}
                <div>
                  {user.displayName && <div className="text-sm font-medium text-slate-100">{user.displayName}</div>}
                  {user.email && <div className="text-xs text-[#E8E0D4]/60">{user.email}</div>}
                </div>
              </div>
              <button
                className="px-3 py-1.5 rounded-lg glass-light hover:bg-red-600/30 transition-smooth text-xs font-medium border border-accent-700/20 hover:border-red-500/50"
                onClick={async () => { await signOut(); closeOverlay() }}
              >
                {t('auth.logout')}
              </button>
            </div>
          ) : (
            <div className="glass-light p-4 rounded-xl border border-accent-700/20 mb-4 text-center">
              <p className="text-sm text-[#E8E0D4]/60 mb-3">{t('settings.account.not_logged_in')}</p>
              <button
                className="px-4 py-2 rounded-lg btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth"
                onClick={signIn}
              >
                {t('auth.login')}
              </button>
            </div>
          )}
        </section>

        {/* Plan & features */}
        <section className="mb-5">
          <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-light p-4 rounded-xl border border-accent-700/20 hover:border-primary-500/50 transition-smooth">
              <div className="text-xs text-[#E8E0D4]/60 mb-2 font-medium uppercase tracking-wide">{t('settings.license.current_plan')}</div>
              <div className="mt-2">
                <span className={`px-3 py-1.5 rounded-lg border text-sm font-semibold ${ent.plan==='pro' ? 'bg-gradient-to-r from-accent-500/30 to-accent-600/30 border-accent-500/50 text-accent-100' : 'glass-light border-accent-700/20 text-[#E8E0D4]'}`}>
                  {t(ent.plan === 'pro' ? 'plan.pro' : 'plan.free')}
                </span>
              </div>
            </div>
            {ent.plan === 'pro' && user && (
              <div className="glass-light p-4 rounded-xl border border-accent-700/20 hover:border-primary-500/50 transition-smooth flex items-center">
                <button
                  className="px-4 py-2 rounded-lg btn-gradient text-white font-medium shadow hover:scale-105 transition-smooth text-sm"
                  onClick={handlePortal}
                  disabled={portalLoading}
                >
                  {portalLoading ? '...' : t('settings.account.manage_subscription')}
                </button>
              </div>
            )}
          </div>

          <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
            <div className="text-xs text-[#E8E0D4]/60 mb-2 font-medium uppercase tracking-wide">{t('settings.license.features')}</div>
            {featureNames.length ? (
              <ul className="space-y-2">
                {featureNames.map((name, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-[#E8E0D4]">
                    <span className="text-emerald-400"><Check size={14} strokeWidth={1.5} /></span>
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-[#E8E0D4]/60 italic">{t('settings.license.none') as string}</div>
            )}
          </div>

          {/* Dev unlock (dev only) */}
          {import.meta.env.DEV && (
            <div className="glass-light p-3 rounded-lg border border-accent-700/20 mb-4">
              <p className="text-xs text-[#E8E0D4]/60 italic mb-2">{t('settings.license.dev_hint')}</p>
              <button
                className="px-3 py-1.5 rounded-lg glass-light hover:bg-accent-600/30 transition-smooth text-xs font-medium"
                onClick={() => devUnlockPro()}
              >
                Dev Unlock Pro
              </button>
            </div>
          )}
        </section>

        <div className="flex justify-end pt-4 border-t border-accent-700/20">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium shadow" onClick={closeOverlay}>
            {t('overlay.close')}
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-accent-700/20">
          <div className="flex flex-wrap justify-center gap-3 text-xs text-[#E8E0D4]/50">
            <Link to="/terms" className="hover:text-[#E8E0D4]/80 transition-smooth">{t('footer.terms')}</Link>
            <Link to="/tokushoho" className="hover:text-[#E8E0D4]/80 transition-smooth">{t('footer.tokushoho')}</Link>
            <Link to="/privacy" className="hover:text-[#E8E0D4]/80 transition-smooth">{t('footer.privacy')}</Link>
            <Link to="/contact" className="hover:text-[#E8E0D4]/80 transition-smooth">{t('footer.contact')}</Link>
            <Link to="/about" className="hover:text-[#E8E0D4]/80 transition-smooth">{t('footer.about')}</Link>
          </div>
          <p className="text-center text-xs text-[#E8E0D4]/30 mt-2">&copy; {new Date().getFullYear()} tkdeveloper</p>
        </div>
      </div>
    </div>
  )
}
