import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { track } from '../analytics'

export function PaywallOverlay({ open, onClose, featureTag, onOpenSettings }: { open: boolean; onClose: () => void; featureTag?: string; onOpenSettings?: () => void }) {
  const { t, i18n } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const handle = (import.meta.env.VITE_CONTACT_TW as string) || 'tkinjo1'
  const email = import.meta.env.VITE_CONTACT_EMAIL || 'default@example.com'

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  // Track when the paywall modal becomes visible
  useEffect(() => {
    if (!open) return
    track('pro_modal_view', {
      feature_tag: featureTag || 'unknown',
      page_path: location.pathname,
      language: i18n?.language,
    })
  }, [open, featureTag])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('paywall.title') as string}>
      <div className="card-modern border-2 border-accent-600/50 rounded-2xl p-6 w-[min(580px,92%)] text-slate-200 shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-4xl">✨</span>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 bg-clip-text text-transparent">{t('paywall.title')}</h2>
        </div>
        
        <div className="glass-light rounded-xl p-4 mb-4 border border-yellow-500/30">
          <div className="text-2xl font-bold text-yellow-400 mb-1">{t('paywall.price')}</div>
          <div className="text-sm text-yellow-300/90">{t('paywall.price_desc')}</div>
        </div>

        <ul className="space-y-3 mb-4">
          <li className="glass-light rounded-lg p-3 hover:bg-gray-700/40 transition-smooth">
            <div className="flex items-start gap-2">
              <span className="text-xl mt-0.5">🎨</span>
              <div className="flex-1">
                <div className="font-semibold text-slate-100">{t('pro.feature.flatten')}</div>
                <div className="text-xs text-slate-400 mt-1">{t('pro.feature.flatten_desc')}</div>
              </div>
            </div>
          </li>
          <li className="glass-light rounded-lg p-3 hover:bg-gray-700/40 transition-smooth">
            <div className="flex items-start gap-2">
              <span className="text-xl mt-0.5">🛡️</span>
              <div className="flex-1">
                <div className="font-semibold text-slate-100">{t('pro.feature.sanitize_embeds')}</div>
                <div className="text-xs text-slate-400 mt-1">{t('pro.feature.sanitize_embeds_desc')}</div>
              </div>
            </div>
          </li>
          <li className="glass-light rounded-lg p-3 hover:bg-gray-700/40 transition-smooth">
            <div className="flex items-start gap-2">
              <span className="text-xl mt-0.5">🔒</span>
              <div className="flex-1">
                <div className="font-semibold text-slate-100">{t('pro.feature.strip_js')}</div>
                <div className="text-xs text-slate-400 mt-1">{t('pro.feature.strip_js_desc')}</div>
              </div>
            </div>
          </li>
        </ul>

        <div className="glass-light rounded-lg p-3 mb-4 text-sm">
          <a className="text-primary-400 hover:text-primary-300 transition-smooth flex items-center gap-2" href={`mailto:${email}`}>
            <span>📧</span>
            <span>{t('contact.email', { email })}</span>
          </a>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3">
          <button ref={closeBtnRef} className="px-4 py-2 rounded-lg glass-light hover:bg-gray-700/60 transition-smooth text-sm font-medium" onClick={onClose}>
            {t('paywall.close')}
          </button>
          
          <div className="flex items-center gap-3">
            {onOpenSettings && (
              <button className="flex items-center gap-2 text-primary-400 hover:text-primary-300 transition-smooth text-sm font-medium" onClick={() => { onClose(); onOpenSettings(); }}>
                <span>🔑</span>
                <span>{t('paywall.license_link')}</span>
              </button>
            )}
            {t('pro.buy_url') && (
              <a className="inline-flex items-center gap-2 px-5 py-2 rounded-lg btn-gradient text-white text-sm font-semibold shadow-lg hover:scale-105 transition-smooth" href={t('pro.buy_url')} target="_blank" rel="noreferrer noopener">
                <span>💳</span>
                <span>{t('pro.buy_link_text')}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
