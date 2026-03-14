import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../state/store'
import { loadPdf } from '../pdf/pdfLoader'
import { navigateToLocale, type Locale } from '../i18n'
import { useEntitlements } from '../state/entitlements'
import { buildThumbCacheKey } from '../utils/thumbCacheKey'
import { useUiLayout } from '../state/uiLayout'

export function Header({ onOpenHelp, onOpenPrivacy, onOpenSettings }: { onOpenHelp?: () => void; onOpenPrivacy?: () => void; onOpenSettings?: () => void }) {
  const { t, i18n } = useTranslation('common')
  const inputRef = useRef<HTMLInputElement>(null)
  const addPages = useStore(s => s.addPages)
  const addFileRecord = useStore(s => s.addFileRecord)
  const allocateFileId = useStore(s => s.allocateFileId)
  const selectOnly = useStore(s => s.selectOnly)
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)
  const canUndo = useStore(s => s.history.past.length > 0)
  const canRedo = useStore(s => s.history.future.length > 0)
  const plan = useEntitlements(s => s.entitlements.plan)
  const toggleLeft = useUiLayout(s => s.toggleLeft)
  const toggleRight = useUiLayout(s => s.toggleRight)

  async function onFiles(files: FileList | null) {
    if (!files) return
    for (const file of Array.from(files)) {
      try {
        const buf = await file.arrayBuffer()
        const pdfjsData = buf.slice(0)
        const doc = await loadPdf(pdfjsData)
        const fileId = allocateFileId()
        const dataForPdfLib = new Uint8Array(buf)
        let hasPageLabels = false
        try {
          const labels = await (doc as any).getPageLabels?.()
          hasPageLabels = Array.isArray(labels) && labels.length === doc.numPages
        } catch {}
        const thumbCacheKey = await buildThumbCacheKey({ data: dataForPdfLib, fingerprint: (doc as any)?.fingerprint, fallbackId: fileId })
        addFileRecord({ id: fileId, name: file.name, data: dataForPdfLib, pageCount: doc.numPages, doc, hasPageLabels, thumbCacheKey })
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
    <header className="glass flex items-center justify-between p-4 border-b border-gray-700/50 backdrop-blur-xl shadow-lg relative z-50">
      <div className="flex items-center gap-2 lg:gap-4">
        <button className="lg:hidden p-2 rounded-lg glass-light hover:bg-gray-700/60 transition-smooth" onClick={toggleLeft} aria-label="Toggle pages">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <span className="text-3xl bg-gradient-to-r from-primary-400 via-accent-400 to-primary-500 bg-clip-text text-transparent animate-glow">
            {t('ui.app_title')}
          </span>
        </h1>
        <input ref={inputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={e => onFiles(e.target.files)} />
        <button className="px-3 lg:px-4 py-2 rounded-lg btn-gradient text-sm font-medium text-white shadow-lg hover:shadow-xl transition-smooth hover:scale-105" onClick={() => inputRef.current?.click()}>
          <span className="flex items-center gap-2">
            <span>📄</span>
            <span className="hidden sm:inline">{t('ui.add_file')}</span>
          </span>
        </button>
      </div>
      <div className="flex items-center gap-2 lg:gap-3 text-xs">
        <button className="lg:hidden p-2 rounded-lg glass-light hover:bg-gray-700/60 transition-smooth" onClick={toggleRight} aria-label="Toggle tools">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
        </button>
        <span aria-live="polite" className={`hidden lg:inline-flex px-3 py-1.5 rounded-lg font-medium transition-smooth ${plan==='pro' ? 'bg-gradient-to-r from-yellow-500/30 to-amber-600/30 border border-yellow-500/50 text-yellow-100 shadow-lg' : 'glass-light text-slate-200'}`}>
            {t(plan === 'pro' ? 'plan.pro' : 'plan.free')}
          </span>
        <button
            className="hidden lg:flex px-3 py-1.5 rounded-lg glass-light hover:bg-gray-700/60 border border-gray-600/50 text-slate-200 transition-smooth hover:scale-105 shadow"
            onClick={() => onOpenSettings?.()}
          >
            <span className="flex items-center gap-1.5">
              <span>⚙️</span>
              {t('ui.settings')}
            </span>
          </button>
        <button
          className="hidden lg:flex px-3 py-1.5 rounded-lg glass-light hover:bg-gray-700/60 border border-gray-600/50 text-slate-200 transition-smooth hover:scale-105 shadow"
          onClick={() => onOpenHelp?.()}
        >
          <span className="flex items-center gap-1.5">
            <span>❓</span>
            {t('ui.help')}
          </span>
        </button>
        <div className="hidden lg:flex items-center gap-2 glass-light px-3 py-1.5 rounded-lg border border-gray-600/50">
          <span className="text-slate-300">{t('lang.switch')}:</span>
          <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('ja') ? 'bg-primary-600 text-white shadow' : 'hover:bg-gray-700/60'}`} onClick={() => switchLang('ja')}>{t('lang.ja')}</button>
          <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('en') ? 'bg-primary-600 text-white shadow' : 'hover:bg-gray-700/60'}`} onClick={() => switchLang('en')}>{t('lang.en')}</button>
        </div>
      </div>
    </header>
  )
}
