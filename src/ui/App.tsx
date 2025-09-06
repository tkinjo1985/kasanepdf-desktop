import { Header } from './Header'
import { SidebarLeft } from './SidebarLeft'
import { SidebarRight } from './SidebarRight'
import { Preview } from './Preview'
import { ExportOverlay } from './ExportOverlay'
import { UpdateToast } from './UpdateToast'
import { Toast } from './Toast'
import { HelpOverlay } from './HelpOverlay'
import { useEffect, useState } from 'react'
import { PrivacyOverlay } from './PrivacyOverlay'
import { TermsOverlay } from './TermsOverlay'
import { TokushohoOverlay } from './TokushohoOverlay'
import { useTranslation } from 'react-i18next'
import { useStore } from '../state/store'
import { ExportResultDialog } from './ExportResultDialog'
import { usePaywall } from '../state/paywall'
import { PaywallOverlay } from './PaywallOverlay'
import { SettingsOverlay } from './SettingsOverlay'
import { useEntitlements } from '../state/entitlements'
import { ensureEntitlementsMigrated } from '../utils/entitlements'

export function App() {
  const { t } = useTranslation('common')
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)
  const [helpOpen, setHelpOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [tokushoOpen, setTokushoOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const paywall = usePaywall()
  const loadEnt = useEntitlements(s => s.load)
  useEffect(() => {
    // Hydrate entitlements at startup (MVP uses localStorage)
    // Migrate entitlements to IDB and hydrate state
    try { ensureEntitlementsMigrated().then(() => loadEnt()) } catch { loadEnt() }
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
  }, [undo, redo, loadEnt])
  return (
    <div className="flex flex-col h-screen bg-gray-900 text-slate-200">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-blue-700 focus:text-white focus:px-3 focus:py-1 rounded">Skip to main content</a>
  <Header onOpenHelp={()=>setHelpOpen(true)} onOpenPrivacy={()=>setPrivacyOpen(true)} onOpenSettings={()=>setSettingsOpen(true)} />
      <main id="main" className="flex flex-1 min-h-0 overflow-hidden">
        <SidebarLeft />
        <Preview />
        <SidebarRight />
      </main>
      <footer role="contentinfo" className="text-xs text-slate-400 border-t border-gray-700 px-3 py-2 flex items-center justify-between gap-3">
        <div>{t('footer.local_only')}</div>
        <div className="flex items-center gap-3">
          <button
            className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-slate-200"
            onClick={() => setTermsOpen(true)}
          >
            {t('footer.terms')}
          </button>
          <button
            className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-slate-200"
            onClick={() => setTokushoOpen(true)}
          >
            {t('footer.tokushoho')}
          </button>
          <button
            className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-slate-200"
            onClick={() => setPrivacyOpen(true)}
          >
            {t('ui.privacy_policy')}
          </button>
          <div>© 2025 tkinjo. All rights reserved.</div>
        </div>
      </footer>
      <ExportOverlay />
  <ExportResultDialog />
      <UpdateToast />
      <Toast />
  <HelpOverlay open={helpOpen} onClose={()=>setHelpOpen(false)} />
  <PrivacyOverlay open={privacyOpen} onClose={()=>setPrivacyOpen(false)} />
  <SettingsOverlay open={settingsOpen} onClose={()=>setSettingsOpen(false)} />
  <PaywallOverlay open={paywall.open} onClose={paywall.closePaywall} featureTag={paywall.featureTag} />
  <TermsOverlay open={termsOpen} onClose={() => setTermsOpen(false)} />
  <TokushohoOverlay open={tokushoOpen} onClose={() => setTokushoOpen(false)} />
    </div>
  )
}
