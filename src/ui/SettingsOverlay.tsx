import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Settings } from 'lucide-react'
import { useUiLayout } from '../state/uiLayout'

export function SettingsOverlay() {
  const { t } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const open = useUiLayout(s => s.overlay === 'settings')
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
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('settings.title') as string}>
      <div className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(740px,95%)] text-[#E8E0D4] shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-5">
          <Settings size={32} strokeWidth={1.5} />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-primary-400 via-accent-400 to-primary-500 bg-clip-text text-transparent">{t('settings.title')}</h2>
        </div>

        <div className="flex justify-end pt-4 border-t border-accent-700/20">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium shadow" onClick={closeOverlay}>
            {t('overlay.close')}
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-accent-700/20">
          <div className="flex flex-wrap justify-center gap-3 text-xs text-[#E8E0D4]/50">
            <Link to="/about" className="hover:text-[#E8E0D4]/80 transition-smooth">{t('footer.about')}</Link>
          </div>
          <p className="text-center text-xs text-[#E8E0D4]/30 mt-2">&copy; {new Date().getFullYear()} tkdeveloper</p>
        </div>
      </div>
    </div>
  )
}
