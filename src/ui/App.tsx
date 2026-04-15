import { Header } from './Header'
import { SidebarLeft } from './SidebarLeft'
import { SidebarRight } from './sidebar/SidebarRight'
import { Preview } from './Preview'
import { ExportOverlay } from './ExportOverlay'
import { LoadingOverlay } from './LoadingOverlay'
import { Toast } from './Toast'
import { HelpOverlay } from './HelpOverlay'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../state/store'
import { ExportResultDialog } from './ExportResultDialog'
import { ConfirmDialog } from './ConfirmDialog'
import { PasswordDialog } from './PasswordDialog'
import { useUiLayout } from '../state/uiLayout'
import { SettingsOverlay } from './SettingsOverlay'
import { Routes, Route } from 'react-router-dom'
import { AboutPage } from './AboutPage'
import { HelpPage } from './HelpPage'

export function App() {
  const { t } = useTranslation('common')
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)
  const { leftOpen, rightOpen, closeAll } = useUiLayout()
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
    <Routes>
      <Route path="/" element={
        <div className="flex flex-col h-screen bg-animated-gradient text-[#E8E0D4] overflow-hidden pb-0">
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-primary-700 focus:text-white focus:px-3 focus:py-1 rounded">Skip to main content</a>
          <Header />
          <main id="main" className="flex flex-1 min-h-0 overflow-hidden relative">
            {(leftOpen || rightOpen) && (
              <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={closeAll} />
            )}
            <SidebarLeft />
            <Preview />
            <SidebarRight />
          </main>
          <ExportOverlay />
          <LoadingOverlay />
          <ExportResultDialog />
          <ConfirmDialog />
          <PasswordDialog />
          <Toast />
          <HelpOverlay />
          <SettingsOverlay />
        </div>
      } />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/help" element={<HelpPage />} />
    </Routes>
  )
}
