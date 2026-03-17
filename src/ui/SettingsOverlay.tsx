import { useEffect, useRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEntitlements, devUnlockPro } from '../state/entitlements'
import { useAuth } from '../state/auth'
import { getCustomerPortalUrl } from '../utils/stripe'

export function SettingsOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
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
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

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
      <div className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(740px,95%)] text-slate-200 shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-4xl">⚙️</span>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-primary-400 via-accent-400 to-primary-500 bg-clip-text text-transparent">{t('settings.title')}</h2>
        </div>

        {/* Account section */}
        <section className="mb-5">
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <span>👤</span>
            <span>{t('settings.account.title')}</span>
          </h3>

          {user ? (
            <div className="glass-light p-4 rounded-xl border border-gray-600/50 mb-4">
              <div className="flex items-center gap-3 mb-3">
                {user.photoURL && (
                  <img src={user.photoURL} alt="" className="w-10 h-10 rounded-full border border-gray-600/50" referrerPolicy="no-referrer" />
                )}
                <div>
                  {user.displayName && <div className="text-sm font-medium text-slate-100">{user.displayName}</div>}
                  {user.email && <div className="text-xs text-slate-400">{user.email}</div>}
                </div>
              </div>
              <button
                className="px-3 py-1.5 rounded-lg glass-light hover:bg-red-600/30 transition-smooth text-xs font-medium border border-gray-600/50 hover:border-red-500/50"
                onClick={async () => { await signOut(); onClose() }}
              >
                {t('auth.logout')}
              </button>
            </div>
          ) : (
            <div className="glass-light p-4 rounded-xl border border-gray-600/50 mb-4 text-center">
              <p className="text-sm text-slate-400 mb-3">{t('settings.account.not_logged_in')}</p>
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
            <div className="glass-light p-4 rounded-xl border border-gray-600/50 hover:border-primary-500/50 transition-smooth">
              <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">{t('settings.license.current_plan')}</div>
              <div className="mt-2">
                <span className={`px-3 py-1.5 rounded-lg border text-sm font-semibold ${ent.plan==='pro' ? 'bg-gradient-to-r from-yellow-500/30 to-amber-600/30 border-yellow-500/50 text-yellow-100' : 'glass-light border-gray-600 text-slate-200'}`}>
                  {t(ent.plan === 'pro' ? 'plan.pro' : 'plan.free')}
                </span>
              </div>
            </div>
            {ent.plan === 'pro' && user && (
              <div className="glass-light p-4 rounded-xl border border-gray-600/50 hover:border-primary-500/50 transition-smooth flex items-center">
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

          <div className="glass-light p-4 rounded-xl mb-4 border border-gray-600/50">
            <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">{t('settings.license.features')}</div>
            {featureNames.length ? (
              <ul className="space-y-2">
                {featureNames.map((name, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-200">
                    <span className="text-green-400">✓</span>
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-slate-400 italic">{t('settings.license.none') as string}</div>
            )}
          </div>

          {/* Dev unlock (dev only) */}
          {import.meta.env.DEV && (
            <div className="glass-light p-3 rounded-lg border border-gray-600/50 mb-4">
              <p className="text-xs text-slate-400 italic mb-2">{t('settings.license.dev_hint')}</p>
              <button
                className="px-3 py-1.5 rounded-lg glass-light hover:bg-accent-600/30 transition-smooth text-xs font-medium"
                onClick={() => devUnlockPro()}
              >
                Dev Unlock Pro
              </button>
            </div>
          )}
        </section>

        <div className="flex justify-end pt-4 border-t border-gray-700/50">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg glass-light hover:bg-gray-700/60 transition-smooth text-sm font-medium shadow" onClick={onClose}>
            {t('overlay.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
