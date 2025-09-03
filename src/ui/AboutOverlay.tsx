import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export function AboutOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('common')
  const containerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const handle = (import.meta.env.VITE_CONTACT_TW as string) || 'tkinjo1'

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('about.title') as string}>
      <div ref={containerRef} className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(560px,92%)] text-slate-200 shadow-lg">
        <h2 className="text-base font-semibold mb-2">{t('about.title')}</h2>
        <section className="mb-3">
          <h3 className="font-medium mb-1 text-slate-300">{t('about.license.title')}</h3>
          <pre className="text-xs whitespace-pre-wrap bg-gray-900/60 p-2 rounded border border-gray-700">
PDF.js is a library from Mozilla that allows you to display PDFs in your web application.
Copyright 2012 Mozilla Foundation.
Licensed under the Apache License, Version 2.0.
          </pre>
        </section>
        <section className="mb-2">
          <h3 className="font-medium mb-1 text-slate-300">{t('about.contact.title')}</h3>
          <p className="text-sm">
            <a className="text-blue-400 hover:underline" href={`https://twitter.com/${handle}`} target="_blank" rel="noreferrer noopener">
              {t('about.contact.twitter', { handle })}
            </a>
          </p>
        </section>
        <div className="mt-4 flex justify-end">
          <button ref={closeBtnRef} className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={onClose}>{t('about.close')}</button>
        </div>
      </div>
    </div>
  )
}

