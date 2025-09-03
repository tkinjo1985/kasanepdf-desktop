import { Header } from './Header'
import { SidebarLeft } from './SidebarLeft'
import { SidebarRight } from './SidebarRight'
import { Preview } from './Preview'
import { ExportOverlay } from './ExportOverlay'
import { UpdateToast } from './UpdateToast'
import { Toast } from './Toast'
import { AboutOverlay } from './AboutOverlay'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../state/store'

export function App() {
  const { t } = useTranslation('common')
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)
  const [aboutOpen, setAboutOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = (target?.tagName || '').toLowerCase()
      const isTyping = tag === 'input' || tag === 'textarea' || (target as any)?.isContentEditable
      if (isTyping) return
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || (e.key.toLowerCase() === 'y')) { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])
  return (
    <div className="flex flex-col h-screen bg-gray-900 text-slate-200">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-blue-700 focus:text-white focus:px-3 focus:py-1 rounded">Skip to main content</a>
      <Header />
      <main id="main" className="flex flex-1 min-h-0 overflow-hidden">
        <SidebarLeft />
        <Preview />
        <SidebarRight />
      </main>
      <footer role="contentinfo" className="text-xs text-slate-400 border-t border-gray-700 px-3 py-2 flex items-center justify-between gap-3">
        <div>{t('footer.local_only')}</div>
        <button className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700" onClick={()=>setAboutOpen(true)}>{t('ui.about')}</button>
      </footer>
      <ExportOverlay />
      <UpdateToast />
      <Toast />
      <AboutOverlay open={aboutOpen} onClose={()=>setAboutOpen(false)} />
    </div>
  )
}
