import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { track } from '../analytics'

export function PaywallOverlay({ open, onClose, featureTag }: { open: boolean; onClose: () => void; featureTag?: string }) {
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
        <div className="text-sm text-slate-300 mb-3">下記の機能は、有料のPro機能としてご提供しております。</div>
        <ul className="list-disc pl-5 text-sm text-slate-300 mb-3">
          <li>{t('pro.feature.flatten')}</li>
          <li>{t('pro.feature.sanitize_embeds')}</li>
          <li>{t('pro.feature.strip_js')}</li>
        </ul>
        {t('pro.buy_url') && (
          <div className="mb-4">
            <a className="inline-block px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm" href={t('pro.buy_url')} target="_blank" rel="noreferrer noopener">{t('pro.buy_link_text')}</a>
          </div>
        )}
        <div className="text-sm mb-4">
          <a className="text-blue-400 hover:underline" href={`mailto:${email}`}>
            {t('contact.email', { email })}
          </a>
        </div>
        <div className="flex justify-end">
          <button ref={closeBtnRef} className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={onClose}>{t('paywall.close')}</button>
        </div>
      </div>
    </div>
  )
}
