import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import { usePasswordPrompt } from '../state/passwordPrompt'

export function PasswordDialog() {
  const { t } = useTranslation('common')
  const { open, filename, isRetry, respond } = usePasswordPrompt()
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [pw, setPw] = useState('')

  useEffect(() => {
    if (!open) return
    setPw('')
    const raf = requestAnimationFrame(() => inputRef.current?.focus())
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); respond(null); return }
      if (e.key === 'Tab' && containerRef.current) {
        const focusables = containerRef.current.querySelectorAll<HTMLElement>('button, input, [tabindex]:not([tabindex="-1"])')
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
    return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, respond])

  if (!open) return null

  const submit = () => { if (pw) respond(pw) }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('password.dialog_title') as string}>
      <div ref={containerRef} className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(460px,92%)] text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-4">
          <KeyRound size={24} strokeWidth={1.5} />
          <h3 className="text-xl font-bold text-slate-100">{t('password.dialog_title')}</h3>
        </div>
        <p className="text-sm text-[#E8E0D4]/80 mb-2 leading-relaxed">{t('password.prompt')}</p>
        <p className="text-xs text-[#E8E0D4]/60 mb-4 truncate" title={filename}>{filename}</p>
        {isRetry && (
          <p className="text-sm text-red-400 mb-3">{t('password.wrong_password')}</p>
        )}
        <label className="block text-xs text-[#E8E0D4]/60 mb-1">{t('password.input_label')}</label>
        <input
          ref={inputRef}
          type="password"
          className="w-full px-3 py-2 rounded-lg bg-primary-700/80 border border-accent-700/20 text-slate-100 text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 mb-5"
          value={pw}
          onChange={e => setPw(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit() } }}
        />
        <div className="flex justify-end gap-3">
          <button className="px-4 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium" onClick={() => respond(null)}>
            {t('password.cancel')}
          </button>
          <button className="px-4 py-2 rounded-lg btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth disabled:opacity-50 disabled:hover:scale-100" disabled={!pw} onClick={submit}>
            {t('password.ok')}
          </button>
        </div>
      </div>
    </div>
  )
}
