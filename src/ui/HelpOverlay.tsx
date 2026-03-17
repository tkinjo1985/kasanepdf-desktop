import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { HelpContent } from './HelpContent'
import { useUiLayout } from '../state/uiLayout'

export function HelpOverlay() {
  const { i18n, t } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const open = useUiLayout(s => s.overlay === 'help')
  const closeOverlay = useUiLayout(s => s.closeOverlay)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeOverlay() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, closeOverlay])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={isJa ? 'ヘルプ' : 'Help'}>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(860px,95%)] max-h-[min(80vh,720px)] text-slate-200 shadow-lg flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold">{t('ui.help')}</h2>
          <button ref={closeBtnRef} className="px-2 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={closeOverlay}>{isJa ? '閉じる' : 'Close'}</button>
        </div>
        <div className="flex-1 min-h-0 overflow-auto pr-1">
          <HelpContent />
        </div>
      </div>
    </div>
  )
}
