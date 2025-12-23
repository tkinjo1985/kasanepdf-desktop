import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { track } from '../analytics'
import { useTrial } from '../state/trial'
import { usePaywall } from '../state/paywall'

const FEATURES = [
  { key: 'flatten', icon: '🎨', tag: 'flatten' },
  { key: 'sanitize_embeds', icon: '🛡️', tag: 'sanitize_embeds' },
  { key: 'strip_js', icon: '🔒', tag: 'strip_js' },
] as const

export function PaywallOverlay({ open, onClose, featureTag, onOpenSettings }: { open: boolean; onClose: () => void; featureTag?: string; onOpenSettings?: () => void }) {
  const { t, i18n } = useTranslation('common')
  const buyBtnRef = useRef<HTMLAnchorElement>(null)
  const trialBtnRef = useRef<HTMLButtonElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const email = import.meta.env.VITE_CONTACT_EMAIL || 'default@example.com'
  const trialRemaining = useTrial(s => s.remaining)
  const refreshTrial = useTrial(s => s.refresh)
  const useTr = useTrial(s => s.useTrial)
  const onTrialCallback = usePaywall(s => s.onTrialCallback)

  useEffect(() => {
    if (!open) return
    refreshTrial()
    const prev = document.activeElement as HTMLElement | null
    // Focus the trial button if available, otherwise buy button
    if (trialRemaining > 0 && trialBtnRef.current) {
      trialBtnRef.current.focus()
    } else {
      buyBtnRef.current?.focus()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose, trialRemaining])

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

  // Find the triggered feature for context display
  const triggeredFeature = featureTag ? FEATURES.find(f => f.tag === featureTag) : null

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in p-4" role="dialog" aria-modal="true" aria-label={t('paywall.title') as string}>
      <div className="card-modern border-2 border-yellow-500/40 rounded-2xl p-6 w-[min(640px,100%)] text-slate-200 shadow-2xl animate-scale-in relative">
        {/* Close button (top-right) */}
        <button
          ref={closeBtnRef}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full glass-light hover:bg-gray-600/60 transition-smooth text-slate-400 hover:text-slate-200"
          onClick={onClose}
          aria-label={t('paywall.close') as string}
        >
          ✕
        </button>

        {/* Header */}
        <div className="text-center mb-5">
          <span className="text-5xl mb-3 block">✨</span>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
            {t('paywall.title')}
          </h2>
          <p className="text-sm text-slate-400 mt-2">{t('paywall.subtitle')}</p>
        </div>

        {/* Context: which feature triggered */}
        {triggeredFeature && (
          <div className="glass-light rounded-lg p-3 mb-4 border border-yellow-500/20 text-center">
            <span className="text-lg mr-2">{triggeredFeature.icon}</span>
            <span className="text-sm text-yellow-300">{t('paywall.triggered', { feature: t(`pro.feature.${triggeredFeature.key}`) })}</span>
          </div>
        )}

        {/* Price banner */}
        <div className="bg-gradient-to-r from-yellow-500/20 via-amber-500/20 to-yellow-500/20 rounded-xl p-4 mb-5 border border-yellow-500/30 text-center">
          <div className="text-3xl font-bold text-yellow-400 mb-1">{t('paywall.price')}</div>
          <div className="flex flex-wrap justify-center gap-3 text-xs text-yellow-300/90">
            <span className="flex items-center gap-1">✓ {t('paywall.benefit.lifetime')}</span>
            <span className="flex items-center gap-1">✓ {t('paywall.benefit.commercial')}</span>
            <span className="flex items-center gap-1">✓ {t('paywall.benefit.device')}</span>
          </div>
        </div>

        {/* Features - 3-column cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          {FEATURES.map((f, idx) => (
            <div
              key={f.key}
              className={`glass-light rounded-xl p-4 text-center transition-smooth hover:scale-[1.02] border ${
                triggeredFeature?.key === f.key ? 'border-yellow-500/50 bg-yellow-500/10' : 'border-transparent'
              }`}
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              <span className="text-3xl block mb-2">{f.icon}</span>
              <div className="font-semibold text-slate-100 text-sm mb-1">{t(`pro.feature.${f.key}`)}</div>
              <div className="text-xs text-slate-400 leading-relaxed">{t(`pro.feature.${f.key}_desc`)}</div>
            </div>
          ))}
        </div>

        {/* Primary CTA */}
        <div className="text-center mb-4 space-y-3">
          {/* Trial button - show if trial available and callback exists */}
          {trialRemaining > 0 && featureTag && onTrialCallback && (
            <button
              ref={trialBtnRef}
              className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-lg shadow-lg hover:scale-105 hover:shadow-emerald-500/30 transition-smooth w-full sm:w-auto"
              onClick={() => {
                if (onTrialCallback && useTr()) {
                  track('trial_used', { feature_tag: featureTag, language: i18n?.language })
                  onClose()
                  // Execute the callback after closing
                  setTimeout(() => onTrialCallback(), 50)
                }
              }}
            >
              <span>🎁</span>
              <span>{t('trial.use_now')}</span>
            </button>
          )}
          {trialRemaining > 0 && featureTag && onTrialCallback && (
            <div className="text-xs text-emerald-400">{t('trial.remaining', { count: trialRemaining })}</div>
          )}
          {trialRemaining === 0 && (
            <div className="glass-light rounded-lg p-2 mb-2 text-xs text-slate-400 flex items-center justify-center gap-2">
              <span>⏰</span>
              <span>{t('trial.used_today')}</span>
            </div>
          )}
          {t('pro.buy_url') && (
            <a
              ref={buyBtnRef}
              className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-500 text-gray-900 font-bold text-lg shadow-lg hover:scale-105 hover:shadow-yellow-500/30 transition-smooth w-full sm:w-auto"
              href={t('pro.buy_url')}
              target="_blank"
              rel="noreferrer noopener"
            >
              <span>💳</span>
              <span>{t('pro.buy_link_text')}</span>
            </a>
          )}
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-4 text-xs text-slate-400 mb-4">
          <span className="flex items-center gap-1">
            <span>🔐</span> {t('paywall.trust.stripe')}
          </span>
          <span className="flex items-center gap-1">
            <span>🌐</span> {t('paywall.trust.local')}
          </span>
        </div>

        {/* Secondary actions */}
        <div className="flex flex-wrap justify-center items-center gap-4 text-sm border-t border-gray-700/50 pt-4">
          {onOpenSettings && (
            <button
              className="flex items-center gap-2 text-primary-400 hover:text-primary-300 transition-smooth font-medium"
              onClick={() => { onClose(); onOpenSettings(); }}
            >
              <span>🔑</span>
              <span>{t('paywall.license_link')}</span>
            </button>
          )}
          <a
            className="flex items-center gap-2 text-slate-400 hover:text-slate-300 transition-smooth"
            href={`mailto:${email}`}
          >
            <span>📧</span>
            <span>{t('paywall.contact_support')}</span>
          </a>
        </div>
      </div>
    </div>
  )
}
