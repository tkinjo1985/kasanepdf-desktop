import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { useConfirm } from '../state/confirm'

export function ConfirmDialog() {
  const { t } = useTranslation('common')
  const { open, message, respond } = useConfirm()
  const containerRef = useRef<HTMLDivElement>(null)
  const okBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    okBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); respond(false); return }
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
  }, [open, respond])

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('confirm.title', { defaultValue: 'Confirm' }) as string}>
      <div ref={containerRef} className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(460px,92%)] text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-4">
          <AlertTriangle size={24} strokeWidth={1.5} />
          <h3 className="text-xl font-bold text-slate-100">{t('confirm.title', { defaultValue: 'Confirm' })}</h3>
        </div>
        <p className="text-sm text-[#E8E0D4]/80 whitespace-pre-line mb-6 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-3">
          <button className="px-4 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium" onClick={() => respond(false)}>
            {t('confirm.cancel')}
          </button>
          <button ref={okBtnRef} className="px-4 py-2 rounded-lg btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth" onClick={() => respond(true)}>
            {t('confirm.ok')}
          </button>
        </div>
      </div>
    </div>
  )
}
