import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Sparkles, Palette, Shield, Lock, Droplet, KeyRound, Hash, Camera, Key, Gift, Clock, CreditCard, Globe, Mail, X } from 'lucide-react'
import { track } from '../analytics'
import { useTrial } from '../state/trial'
import { usePaywall, type PaywallReason } from '../state/paywall'
import { useAuth } from '../state/auth'
import { createCheckoutSession } from '../utils/stripe'

const FEATURES: { key: string; icon: ReactNode; tag: string }[] = [
  { key: 'flatten', icon: <Palette size={24} strokeWidth={1.5} />, tag: 'flatten' },
  { key: 'sanitize_embeds', icon: <Shield size={24} strokeWidth={1.5} />, tag: 'sanitize_embeds' },
  { key: 'strip_js', icon: <Lock size={24} strokeWidth={1.5} />, tag: 'strip_js' },
  { key: 'watermark', icon: <Droplet size={24} strokeWidth={1.5} />, tag: 'watermark' },
  { key: 'password_protect', icon: <KeyRound size={24} strokeWidth={1.5} />, tag: 'password_protect' },
  { key: 'page_numbering', icon: <Hash size={24} strokeWidth={1.5} />, tag: 'page_numbering' },
  { key: 'image_export', icon: <Camera size={24} strokeWidth={1.5} />, tag: 'image_export' },
]

export function PaywallOverlay({ open, onClose, featureTag }: { open: boolean; onClose: () => void; featureTag?: string }) {
  const { t, i18n } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const email = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'
  const user = useAuth(s => s.user)
  const signIn = useAuth(s => s.signIn)
  const uid = user?.uid
  const canTrial = useTrial(s => featureTag ? s.canUseTrial(featureTag, uid) : false)
  const refreshTrial = useTrial(s => s.refresh)
  const useTr = useTrial(s => s.useTrial)
  const onTrialCallback = usePaywall(s => s.onTrialCallback)
  const reason = usePaywall(s => s.reason)
  const [checkoutLoading, setCheckoutLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    refreshTrial(uid)
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    track('pro_modal_view', {
      feature_tag: featureTag || 'unknown',
      reason: reason || 'unknown',
      page_path: location.pathname,
      language: i18n?.language,
    })
  }, [open, featureTag])

  if (!open) return null

  const triggeredFeature = featureTag ? FEATURES.find(f => f.tag === featureTag) : null

  async function handleCheckout() {
    if (!user) return
    setCheckoutLoading(true)
    try {
      await createCheckoutSession(user.uid)
    } catch (e) {
      console.error('Checkout error:', e)
      setCheckoutLoading(false)
    }
  }

  async function handleLogin() {
    try {
      await signIn()
      onClose()
    } catch {
      // user cancelled popup
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in p-4" role="dialog" aria-modal="true" aria-label={t('paywall.title') as string}>
      <div className="card-modern border-2 border-accent-500/40 rounded-2xl p-6 w-[min(640px,100%)] max-h-[90vh] overflow-y-auto text-[#E8E0D4] shadow-2xl animate-scale-in relative">
        {/* Close button */}
        <button
          ref={closeBtnRef}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full glass-light hover:bg-primary-500/60 transition-smooth text-[#E8E0D4]/60 hover:text-[#E8E0D4]"
          onClick={onClose}
          aria-label={t('paywall.close') as string}
        >
          <X size={18} strokeWidth={1.5} />
        </button>

        {/* Header */}
        <div className="text-center mb-5">
          <span className="text-5xl mb-3 block"><Sparkles size={40} strokeWidth={1.5} className="mx-auto" /></span>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-accent-400 via-accent-500 to-accent-400 bg-clip-text text-transparent">
            {t('paywall.title')}
          </h2>
          <p className="text-sm text-[#E8E0D4]/60 mt-2">{t('paywall.subtitle')}</p>
        </div>

        {/* Context: which feature triggered */}
        {triggeredFeature && (
          <div className="glass-light rounded-lg p-3 mb-4 border border-accent-500/20 text-center">
            <span className="text-lg mr-2 inline-flex align-middle">{triggeredFeature.icon}</span>
            <span className="text-sm text-accent-300">{t('paywall.triggered', { feature: t(`pro.feature.${triggeredFeature.key}`) })}</span>
          </div>
        )}

        {/* Price banner */}
        <div className="bg-gradient-to-r from-accent-500/20 via-accent-600/20 to-accent-500/20 rounded-xl p-4 mb-5 border border-accent-500/30 text-center">
          <div className="text-3xl font-bold text-accent-400 mb-1">{t('paywall.price')}</div>
          <div className="flex flex-wrap justify-center gap-3 text-xs text-accent-300/90">
            <span className="flex items-center gap-1">✓ {t('paywall.benefit.lifetime')}</span>
            <span className="flex items-center gap-1">✓ {t('paywall.benefit.commercial')}</span>
            <span className="flex items-center gap-1">✓ {t('paywall.benefit.device')}</span>
          </div>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          {FEATURES.map((f, idx) => (
            <div
              key={f.key}
              className={`glass-light rounded-xl p-4 text-center transition-smooth hover:scale-[1.02] border ${
                triggeredFeature?.key === f.key ? 'border-accent-500/50 bg-accent-500/10' : 'border-transparent'
              }`}
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              <span className="text-3xl block mb-2">{f.icon}</span>
              <div className="font-semibold text-slate-100 text-sm mb-1">{t(`pro.feature.${f.key}`)}</div>
              <div className="text-xs text-[#E8E0D4]/60 leading-relaxed">{t(`pro.feature.${f.key}_desc`)}</div>
            </div>
          ))}
        </div>

        {/* CTA area - depends on reason */}
        <div className="text-center mb-4 space-y-3">
          {reason === 'not_logged_in' && (
            <>
              <div className="glass-light rounded-lg p-2 mb-2 text-xs text-[#E8E0D4]/60 flex items-center justify-center gap-2">
                <Key size={16} strokeWidth={1.5} />
                <span>{t('trial.login_required')}</span>
              </div>
              <button
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-bold text-lg shadow-lg hover:scale-105 hover:shadow-blue-500/30 transition-smooth w-full sm:w-auto"
                onClick={handleLogin}
              >
                <KeyRound size={16} strokeWidth={1.5} />
                <span>{t('auth.login')}</span>
              </button>
            </>
          )}

          {reason === 'trial_available' && featureTag && onTrialCallback && (
            <>
              <button
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-lg shadow-lg hover:scale-105 hover:shadow-emerald-500/30 transition-smooth w-full sm:w-auto"
                onClick={() => {
                  if (onTrialCallback && uid) {
                    useTrial.getState().grantTrial(featureTag, uid)
                    track('trial_started', { feature_tag: featureTag, language: i18n?.language })
                    onClose()
                    setTimeout(() => onTrialCallback(), 50)
                  }
                }}
              >
                <Gift size={16} strokeWidth={1.5} />
                <span>{t('trial.use_now')}</span>
              </button>
              <div className="text-xs text-emerald-400">{t('trial.available')}</div>
              <button
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-accent-500 to-accent-600 text-primary-950 font-bold text-lg shadow-lg hover:scale-105 hover:shadow-accent-500/30 transition-smooth w-full sm:w-auto"
                onClick={handleCheckout}
                disabled={checkoutLoading}
              >
                <CreditCard size={16} strokeWidth={1.5} />
                <span>{checkoutLoading ? t('paywall.checkout_loading') : t('pro.buy_link_text')}</span>
              </button>
            </>
          )}

          {reason === 'trial_exhausted' && (
            <>
              <div className="glass-light rounded-lg p-2 mb-2 text-xs text-[#E8E0D4]/60 flex items-center justify-center gap-2">
                <Clock size={16} strokeWidth={1.5} />
                <span>{t('trial.used_feature')}</span>
              </div>
              <button
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-accent-500 to-accent-600 text-primary-950 font-bold text-lg shadow-lg hover:scale-105 hover:shadow-accent-500/30 transition-smooth w-full sm:w-auto"
                onClick={handleCheckout}
                disabled={checkoutLoading}
              >
                <CreditCard size={16} strokeWidth={1.5} />
                <span>{checkoutLoading ? t('paywall.checkout_loading') : t('pro.buy_link_text')}</span>
              </button>
            </>
          )}
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-4 text-xs text-[#E8E0D4]/60 mb-4">
          <span className="flex items-center gap-1">
            <KeyRound size={16} strokeWidth={1.5} /> {t('paywall.trust.stripe')}
          </span>
          <span className="flex items-center gap-1">
            <Globe size={14} strokeWidth={1.5} /> {t('paywall.trust.local')}
          </span>
        </div>

        {/* Contact */}
        <div className="flex flex-wrap justify-center items-center gap-4 text-sm border-t border-accent-700/20 pt-4">
          <a
            className="flex items-center gap-2 text-[#E8E0D4]/60 hover:text-[#E8E0D4]/80 transition-smooth"
            href={`mailto:${email}`}
          >
            <Mail size={16} strokeWidth={1.5} />
            <span>{t('paywall.contact_support')}</span>
          </a>
        </div>
      </div>
    </div>
  )
}
