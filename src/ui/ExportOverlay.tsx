import { useExport } from '../state/export'
import { useTranslation } from 'react-i18next'
import { useEffect, useRef } from 'react'
import { Loader, X } from 'lucide-react'

export function ExportOverlay() {
  const { t } = useTranslation('common')
  const { exporting, total, done, message, requestCancel } = useExport()
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  const containerRef = useRef<HTMLDivElement>(null)
  const cancelBtnRef = useRef<HTMLButtonElement>(null)

  // 初期フォーカス + Esc でキャンセル + 簡易フォーカストラップ
  useEffect(() => {
    if (!exporting) return
    const prevActive = document.activeElement as HTMLElement | null
    cancelBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); requestCancel(); return }
      if (e.key === 'Tab' && containerRef.current) {
        const focusables = containerRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        const list = Array.from(focusables).filter(el => !el.hasAttribute('disabled'))
        if (list.length === 0) return
        const first = list[0]
        const last = list[list.length - 1]
        const current = document.activeElement as HTMLElement | null
        const goingBackward = e.shiftKey
        if (!current || !containerRef.current.contains(current)) {
          e.preventDefault(); (goingBackward ? last : first).focus(); return
        }
        if (!goingBackward && current === last) { e.preventDefault(); first.focus(); return }
        if (goingBackward && current === first) { e.preventDefault(); last.focus(); return }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (prevActive) prevActive.focus()
    }
  }, [exporting, requestCancel])

  // 注意: 一部環境でinert/aria-hidden操作が描画不具合を起こすため無効化。
  // フォーカストラップとEscのみに留める。
  return exporting ? (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('overlay.export.title') as string}>
      <div ref={containerRef} className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(460px,92%)] text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-4">
          <Loader size={24} strokeWidth={1.5} className="animate-spin" />
          <div>
            <h3 className="text-lg font-bold text-slate-100">{message || (t('overlay.export.message') as string)}</h3>
            <div className="text-sm text-[#E8E0D4]/60 mt-0.5">{t('overlay.export.page_progress', { done, total })}</div>
          </div>
        </div>
        
        <div className="w-full h-3 bg-primary-600/50 rounded-full overflow-hidden" role="progressbar" aria-label={t('overlay.export.title') as string} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className="h-3 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full transition-all duration-300 shadow-lg" style={{ width: `${pct}%` }} />
        </div>
        
        <div className="mt-4 flex items-center justify-between">
          <div className="text-lg font-bold text-primary-400">{pct}%</div>
          <button ref={cancelBtnRef} className="px-4 py-2 rounded-lg glass-light hover:bg-red-600/30 transition-smooth text-sm font-medium border border-accent-700/20 hover:border-red-500/50" onClick={requestCancel}>
            <span className="flex items-center gap-2">
              <X size={16} strokeWidth={1.5} />
              {t('overlay.cancel')}
            </span>
          </button>
        </div>
      </div>
    </div>
  ) : null
}
