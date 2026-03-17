import { Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useExport } from '../state/export'
import { useExportResult } from '../state/exportResult'
import { useToast } from '../state/toast'
import { prepareSaveHandle, saveBytes } from '../utils/saveFile'
import { buildMergedBytesBasic } from '../pdf/pro'
import { encryptPdfBytes, type EncryptOptions } from '../pdf/encrypt'
import { useTrial } from '../state/trial'

type FilesMap = Record<string, { id: string; name: string; data: Uint8Array; pageCount?: number; doc?: any }>

function firstBaseName(files: FilesMap, pages: any[]) {
  const fid = pages[0]?.srcFileId
  const name = (fid && files[fid]?.name) || 'document.pdf'
  return name.replace(/\.pdf$/i, '')
}

function tsStamp(d: Date) {
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function ProtectDialog({
  open,
  onClose,
  pages,
  files,
  clean,
  meta,
}: {
  open: boolean
  onClose: () => void
  pages: any[]
  files: FilesMap
  clean: boolean
  meta: { title?: string; author?: string; subject?: string; keywords?: string }
}) {
  const { t } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)

  const [userPw, setUserPw] = useState('')
  const [ownerPw, setOwnerPw] = useState('')
  const [showUserPw, setShowUserPw] = useState(false)
  const [showOwnerPw, setShowOwnerPw] = useState(false)
  const [perms, setPerms] = useState({ print: true, copy: true, modify: false, annotate: true })

  useEffect(() => {
    if (!open) return
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); useTrial.getState().clearPendingTrial(); onClose() }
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
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const canRun = ownerPw.length > 0 || userPw.length > 0

  async function run() {
    if (!canRun || !pages.length) return
    onClose()
    try {
      exp.start(pages.length, t('pro.progress.password_protect') as string)
      const merged = await buildMergedBytesBasic(pages as any, files as any)
      const opts: EncryptOptions = {
        userPassword: userPw,
        ownerPassword: ownerPw || userPw,
        permissions: perms,
      }
      const encrypted = await encryptPdfBytes(merged, opts)
      const suggested = `${firstBaseName(files, pages)}-protected-${tsStamp(new Date())}.pdf`
      await saveBytes(encrypted, suggested, await prepareSaveHandle(suggested))
      showResult({
        filename: suggested,
        outBytes: encrypted.byteLength,
        attempted: pages.length,
        added: pages.length,
        notes: [],
      })
      useTrial.getState().commitPendingTrial()
    } catch (e) {
      console.error(e)
      toast.error(t('error.export_failed') as string)
    } finally {
      exp.finish()
    }
  }

  const togglePerm = (key: keyof typeof perms) => setPerms(p => ({ ...p, [key]: !p[key] }))

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('protect.dialog_title') as string}>
      <div ref={containerRef} className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(500px,92%)] text-[#E8E0D4] shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Lock size={24} strokeWidth={1.5} />{t('protect.dialog_title')}
          </h3>
          <button ref={closeBtnRef} className="text-[#E8E0D4]/60 hover:text-white text-lg" onClick={() => { useTrial.getState().clearPendingTrial(); onClose() }} aria-label={t('overlay.close') as string}>&times;</button>
        </div>

        {/* User password */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-[#E8E0D4]/80 mb-1">{t('protect.user_password')}</label>
          <p className="text-xs text-[#E8E0D4]/50 mb-1">{t('protect.user_password_hint')}</p>
          <div className="flex gap-2">
            <input
              type={showUserPw ? 'text' : 'password'}
              className="flex-1 px-3 py-2 rounded-lg bg-primary-700/80 border border-accent-700/20 text-slate-100 text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              value={userPw}
              onChange={e => setUserPw(e.target.value)}
            />
            <button className="px-3 py-2 rounded-lg glass-light text-xs font-medium" onClick={() => setShowUserPw(v => !v)}>
              {t(showUserPw ? 'protect.hide_password' : 'protect.show_password')}
            </button>
          </div>
        </div>

        {/* Owner password */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-[#E8E0D4]/80 mb-1">{t('protect.owner_password')}</label>
          <p className="text-xs text-[#E8E0D4]/50 mb-1">{t('protect.owner_password_hint')}</p>
          <div className="flex gap-2">
            <input
              type={showOwnerPw ? 'text' : 'password'}
              className="flex-1 px-3 py-2 rounded-lg bg-primary-700/80 border border-accent-700/20 text-slate-100 text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              value={ownerPw}
              onChange={e => setOwnerPw(e.target.value)}
            />
            <button className="px-3 py-2 rounded-lg glass-light text-xs font-medium" onClick={() => setShowOwnerPw(v => !v)}>
              {t(showOwnerPw ? 'protect.hide_password' : 'protect.show_password')}
            </button>
          </div>
        </div>

        {/* Permissions */}
        <div className="mb-5">
          <h4 className="text-sm font-medium text-[#E8E0D4]/80 mb-2">{t('protect.permissions')}</h4>
          <div className="grid grid-cols-2 gap-2">
            {(['print', 'copy', 'modify', 'annotate'] as const).map(key => (
              <label key={key} className="flex items-center gap-2 text-sm text-[#E8E0D4]/80 cursor-pointer">
                <input type="checkbox" checked={perms[key]} onChange={() => togglePerm(key)} className="rounded border-accent-700/20 bg-primary-700/80 text-primary-500 focus:ring-primary-500" />
                {t(`protect.perm_${key}`)}
              </label>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <button className="px-4 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium" onClick={() => { useTrial.getState().clearPendingTrial(); onClose() }}>
            {t('overlay.close')}
          </button>
          <button
            className="px-4 py-2 rounded-lg btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth disabled:opacity-50 disabled:hover:scale-100"
            disabled={!canRun}
            onClick={run}
          >
            {t('protect.run')}
          </button>
        </div>
        {!canRun && <p className="text-xs text-yellow-400 mt-2 text-right">{t('protect.need_password')}</p>}
      </div>
    </div>
  )
}
