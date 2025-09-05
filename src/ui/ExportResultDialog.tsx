import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useExportResult } from '../state/exportResult'

export function ExportResultDialog() {
  const { t, i18n } = useTranslation('common')
  const { open, outcome, close } = useExportResult()
  const containerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return }
      if (e.key === 'Tab' && containerRef.current) {
        const focusables = containerRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        const list = Array.from(focusables).filter(el => !el.hasAttribute('disabled'))
        if (list.length === 0) return
        const first = list[0]
        const last = list[list.length - 1]
        const cur = document.activeElement as HTMLElement | null
        const back = e.shiftKey
        if (!cur || !containerRef.current.contains(cur)) { e.preventDefault(); (back ? last : first).focus(); return }
        if (!back && cur === last) { e.preventDefault(); first.focus(); return }
        if (back && cur === first) { e.preventDefault(); last.focus(); return }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, close])

  if (!open || !outcome) return null
  const { filename, outBytes, baseBytes, attempted, added, notes } = outcome
  const skipped = Math.max(0, attempted - added)
  const rate = baseBytes && baseBytes > 0 ? Math.max(0, Math.min(100, Math.round((1 - outBytes / baseBytes) * 100))) : null
  const fmtBytes = (n: number) => {
    if (n < 1024) return `${n} B`
    if (n < 1024*1024) return `${(n/1024).toFixed(1)} KB`
    if (n < 1024*1024*1024) return `${(n/1024/1024).toFixed(2)} MB`
    return `${(n/1024/1024/1024).toFixed(2)} GB`
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('overlay.result.title') as string}>
      <div ref={containerRef} className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(460px,92%)] text-slate-200 shadow-lg">
        <h3 className="text-lg font-semibold mb-2">{t('overlay.result.title')}</h3>
        <div className="text-sm space-y-1">
          <div><span className="text-slate-400">{t('overlay.result.file')}</span> <span className="break-all">{filename}</span></div>
          <div><span className="text-slate-400">{t('overlay.result.size_out')}</span> {fmtBytes(outBytes)}</div>
          {baseBytes ? (
            <>
              <div>
                <span className="text-slate-400">{t('overlay.result.size_in')}</span> {fmtBytes(baseBytes)}
              </div>
              {rate != null ? (
                <div>
                  <span className="text-slate-400">{t('overlay.result.reduction', { rate })}</span>
                </div>
              ) : null}
            </>
          ) : null}
          <div><span className="text-slate-400">{t('overlay.result.pages')}</span> {added}/{attempted} {skipped>0? `(${t('overlay.result.skipped', { count: skipped })})`: ''}</div>
          {Array.isArray(notes) && notes.length > 0 ? (
            <div className="mt-2">
              <div className="text-slate-400 mb-1">{t('overlay.result.notes')}</div>
              <ul className="list-disc pl-5 text-sm">
                {notes.map((n, i) => (<li key={i} className="break-all">{n}</li>))}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="mt-4 text-right">
          <button ref={closeBtnRef} className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500" onClick={close}>{t('overlay.close')}</button>
        </div>
      </div>
    </div>
  )
}
