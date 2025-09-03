import { useExport } from '../state/export'
import { useTranslation } from 'react-i18next'
import { useEffect, useRef } from 'react'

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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('overlay.export.title') as string}>
      <div ref={containerRef} className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(420px,92%)] text-slate-200 shadow-lg">
        <div className="text-sm mb-2">{message || (t('overlay.export.message') as string)}（{done}/{total}）</div>
        <div className="w-full h-2 bg-gray-700 rounded" role="progressbar" aria-label={t('overlay.export.title') as string} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className="h-2 bg-blue-600 rounded" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <div>{pct}%</div>
          <button ref={cancelBtnRef} className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500" onClick={requestCancel}>{t('overlay.cancel')}</button>
        </div>
      </div>
    </div>
  ) : null
}
