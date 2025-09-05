import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../state/store'
import { loadPdf } from '../pdf/pdfLoader'
import { navigateToLocale, type Locale } from '../i18n'
import { useEntitlements } from '../state/entitlements'

let fileCounter = 0

export function Header({ onOpenHelp, onOpenPrivacy, onOpenSettings }: { onOpenHelp?: () => void; onOpenPrivacy?: () => void; onOpenSettings?: () => void }) {
  const { t, i18n } = useTranslation('common')
  const inputRef = useRef<HTMLInputElement>(null)
  const addPages = useStore(s => s.addPages)
  const addFileRecord = useStore(s => s.addFileRecord)
  const selectOnly = useStore(s => s.selectOnly)
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)
  const canUndo = useStore(s => s.history.past.length > 0)
  const canRedo = useStore(s => s.history.future.length > 0)
  const plan = useEntitlements(s => s.entitlements.plan)

  async function onFiles(files: FileList | null) {
    if (!files) return
    for (const file of Array.from(files)) {
      try {
        const buf = await file.arrayBuffer()
        const pdfjsData = buf.slice(0)
        const doc = await loadPdf(pdfjsData)
        const fileId = `f${++fileCounter}`
        const dataForPdfLib = new Uint8Array(buf)
        let hasPageLabels = false
        try {
          const labels = await (doc as any).getPageLabels?.()
          hasPageLabels = Array.isArray(labels) && labels.length === doc.numPages
        } catch {}
        addFileRecord({ id: fileId, name: file.name, data: dataForPdfLib, pageCount: doc.numPages, doc, hasPageLabels })
        const newPages = Array.from({ length: doc.numPages }).map((_, i) => ({
          uid: `${fileId}:${i + 1}`,
          srcFileId: fileId,
          pageIndex: i + 1,
          rotate: 0 as 0 | 90 | 180 | 270,
        }))
        addPages(newPages)
        const hasSelection = useStore.getState().selection.length > 0
        if (!hasSelection && newPages.length > 0) selectOnly(newPages[0].uid)
      } catch (e: any) {
        if (e?.code === 'PDF_ENCRYPTED_UNSUPPORTED') {
          alert(t('error.encrypted_pdf_unsupported', { name: file.name }) as string)
        } else {
          console.error('PDF load error', e)
          alert(t('error.pdf_open_failed', { name: file.name }) as string)
        }
      }
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  function switchLang(lang: 'ja'|'en') {
    try { localStorage.setItem('locale', lang) } catch {}
    i18n.changeLanguage(lang)
    // Update URL prefix and push state
    navigateToLocale(lang as Locale)
  }

  return (
    <header className="flex items-center justify-between p-3 border-b border-gray-700 bg-gray-900">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold flex items-center gap-2">
          <span className="text-2xl bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-500 bg-clip-text text-transparent">
            {t('ui.app_title')}
          </span>
        </h1>
        <input ref={inputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={e => onFiles(e.target.files)} />
  <button className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-sm text-white" onClick={() => inputRef.current?.click()}>
          {t('ui.add_file')}
        </button>
  {/* Undo/Redo buttons removed from header as requested */}
      </div>
      <div className="flex items-center gap-3 text-xs text-slate-400">
        {false && (
          <span aria-live="polite" className={`px-2 py-1 rounded border ${plan==='pro' ? 'bg-yellow-600/30 border-yellow-500 text-yellow-200' : 'bg-gray-800 border-gray-700 text-slate-200'}`}>
            {t(plan === 'pro' ? 'plan.pro' : 'plan.free')}
          </span>
        )}
        {false && (
          <button
            className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-slate-200"
            onClick={() => onOpenSettings?.()}
          >
            {t('ui.settings')}
          </button>
        )}
        <button
          className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-slate-200"
          onClick={() => onOpenHelp?.()}
        >
          {t('ui.help')}
        </button>
        <button
          className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-slate-200"
          onClick={() => onOpenPrivacy?.()}
        >
          {t('ui.privacy')}
        </button>
        <div className="flex items-center gap-1">
          <span>{t('lang.switch')}:</span>
          <button className={`px-2 py-1 rounded ${i18n.language.startsWith('ja') ? 'bg-gray-700' : 'bg-gray-800 hover:bg-gray-700'}`} onClick={() => switchLang('ja')}>{t('lang.ja')}</button>
          <button className={`px-2 py-1 rounded ${i18n.language.startsWith('en') ? 'bg-gray-700' : 'bg-gray-800 hover:bg-gray-700'}`} onClick={() => switchLang('en')}>{t('lang.en')}</button>
        </div>
      </div>
    </header>
  )
}
