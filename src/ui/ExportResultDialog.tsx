import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle } from 'lucide-react'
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
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('overlay.result.title') as string}>
      <div ref={containerRef} className="card-modern border-2 border-green-600/50 rounded-2xl p-6 w-[min(500px,92%)] text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-4">
          <CheckCircle size={32} strokeWidth={1.5} />
          <h3 className="text-2xl font-bold bg-gradient-to-r from-emerald-400 to-emerald-600 bg-clip-text text-transparent">{t('overlay.result.title')}</h3>
        </div>
        
        <div className="space-y-3 text-sm">
          <div className="glass-light p-3 rounded-lg">
            <span className="text-[#E8E0D4]/60 text-xs uppercase tracking-wide">{t('overlay.result.file')}</span>
            <div className="mt-1 break-all font-medium text-slate-100">{filename}</div>
          </div>
          
          <div className="grid grid-cols-2 gap-3">
            <div className="glass-light p-3 rounded-lg">
              <span className="text-[#E8E0D4]/60 text-xs uppercase tracking-wide">{t('overlay.result.size_out')}</span>
              <div className="mt-1 font-semibold text-green-400">{fmtBytes(outBytes)}</div>
            </div>
            {baseBytes ? (
              <div className="glass-light p-3 rounded-lg">
                <span className="text-[#E8E0D4]/60 text-xs uppercase tracking-wide">{t('overlay.result.size_in')}</span>
                <div className="mt-1 font-semibold text-[#E8E0D4]/80">{fmtBytes(baseBytes)}</div>
              </div>
            ) : null}
          </div>
          
          {rate != null ? (
            <div className="glass-light p-3 rounded-lg border border-green-500/30">
              <div className="flex items-center justify-between">
                <span className="text-[#E8E0D4]/80 font-medium">{t('overlay.result.reduction', { rate })}</span>
                <span className="text-2xl font-bold text-green-400">{rate}%</span>
              </div>
            </div>
          ) : null}
          
          <div className="glass-light p-3 rounded-lg">
            <span className="text-[#E8E0D4]/60 text-xs uppercase tracking-wide">{t('overlay.result.pages')}</span>
            <div className="mt-1 font-medium text-slate-100">{added}/{attempted} {skipped>0? `(${t('overlay.result.skipped', { count: skipped })})`: ''}</div>
          </div>
          
          {Array.isArray(notes) && notes.length > 0 ? (
            <div className="glass-light p-3 rounded-lg">
              <div className="text-[#E8E0D4]/60 text-xs uppercase tracking-wide mb-2">{t('overlay.result.notes')}</div>
              <ul className="space-y-1.5 text-sm">
                {notes.map((n, i) => (
                  <li key={i} className="flex items-start gap-2 break-all">
                    <span className="text-green-400 mt-0.5">•</span>
                    <span className="text-[#E8E0D4]/80">{n}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        
        <div className="mt-5 flex justify-end">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth" onClick={close}>{t('overlay.close')}</button>
        </div>
      </div>
    </div>
  )
}
