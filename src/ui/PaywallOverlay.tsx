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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('paywall.title') as string}>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(560px,92%)] text-slate-200 shadow-lg">
        <h2 className="text-base font-semibold mb-2">{t('paywall.title')}</h2>
        <div className="text-lg font-bold text-yellow-400 mb-2">{t('paywall.price')}</div>
        <div className="text-xs text-yellow-300 mb-3">{t('paywall.price_desc')}</div>
        <ul className="list-disc pl-5 text-sm text-slate-300 mb-3 space-y-2">
          <li>
            <div className="font-medium">{t('pro.feature.flatten')}</div>
            <div className="text-xs text-slate-400 mt-1">{t('pro.feature.flatten_desc')}</div>
          </li>
          <li>
            <div className="font-medium">{t('pro.feature.sanitize_embeds')}</div>
            <div className="text-xs text-slate-400 mt-1">{t('pro.feature.sanitize_embeds_desc')}</div>
          </li>
          <li>
            <div className="font-medium">{t('pro.feature.strip_js')}</div>
            <div className="text-xs text-slate-400 mt-1">{t('pro.feature.strip_js_desc')}</div>
          </li>
        </ul>
        <div className="text-sm mb-4">
          <a className="text-blue-400 hover:underline" href={`mailto:${email}`}>
            {t('contact.email', { email })}
          </a>
        </div>
        <div className="flex justify-between items-center">
          <button ref={closeBtnRef} className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={onClose}>{t('paywall.close')}</button>
          {onOpenSettings && (
            <div className="flex items-center gap-1">
              <span>🔑</span>
              <button className="text-blue-400 hover:underline text-sm" onClick={() => { onClose(); onOpenSettings(); }}>
                {t('paywall.license_link')}
              </button>
            </div>
          )}
          {t('pro.buy_url') && (
            <a className="inline-block px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm" href={t('pro.buy_url')} target="_blank" rel="noreferrer noopener">{t('pro.buy_link_text')}</a>
          )}
        </div>
      </div>
    </div>
  )
}
