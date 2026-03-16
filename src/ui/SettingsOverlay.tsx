import { useEffect, useState, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { verifyLicense } from '../utils/licenseVerify'
import { useEntitlements, devUnlockPro } from '../state/entitlements'
import { useToast } from '../state/toast'
import { useConfirm } from '../state/confirm'
import type { Entitlements } from '../utils/entitlements'

export function SettingsOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('common')
  const [raw, setRaw] = useState('')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const applyEnt = useEntitlements(s => s.apply)
  const ent = useEntitlements(s => s.entitlements)
  const [status, setStatus] = useState<'unverified'|'valid'|'invalid'|'dev_unlocked'>('unverified')
  const featureNames = useMemo(() => {
    const tags = ent.features || []
    if (!tags.length) return [] as string[]
    return tags.map(tag => {
      const key = ('pro.feature.' + tag) as any
      const translated = t(key, { defaultValue: '' }) as string
      return translated || tag
    })
  }, [ent.features, t])

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  // Initialize status based on current entitlements
  useEffect(() => {
    if (ent.plan === 'pro') {
      setStatus('valid')
    } else if (ent.plan === 'free') {
      setStatus('unverified')
    }
  }, [ent.plan])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('settings.title') as string}>
      <div className="card-modern border-2 border-primary-600/50 rounded-2xl p-6 w-[min(740px,95%)] text-slate-200 shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-4xl">⚙️</span>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-primary-400 via-accent-400 to-primary-500 bg-clip-text text-transparent">{t('settings.title')}</h2>
        </div>
        
        <section className="mb-5">
          <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-light p-4 rounded-xl border border-gray-600/50 hover:border-primary-500/50 transition-smooth">
              <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">{t('settings.license.current_plan')}</div>
              <div className="mt-2">
                <span className={`px-3 py-1.5 rounded-lg border text-sm font-semibold ${ent.plan==='pro' ? 'bg-gradient-to-r from-yellow-500/30 to-amber-600/30 border-yellow-500/50 text-yellow-100' : 'glass-light border-gray-600 text-slate-200'}`}>
                  {t(ent.plan === 'pro' ? 'plan.pro' : 'plan.free')}
                </span>
              </div>
            </div>
            <div className="glass-light p-4 rounded-xl border border-gray-600/50 hover:border-primary-500/50 transition-smooth">
              <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">{t('settings.license.status')}</div>
              <div className="mt-2 text-sm font-medium">
                {status === 'unverified' && <span className="flex items-center gap-2 text-slate-300"><span>⚪</span>{t('settings.license.status.unverified') as string}</span>}
                {status === 'valid' && <span className="flex items-center gap-2 text-green-400"><span>✓</span>{t('settings.license.status.valid') as string}</span>}
                {status === 'invalid' && <span className="flex items-center gap-2 text-red-400"><span>✗</span>{t('settings.license.status.invalid') as string}</span>}
                {status === 'dev_unlocked' && <span className="flex items-center gap-2 text-yellow-400"><span>🔓</span>{t('settings.license.status.dev_unlocked') as string}</span>}
              </div>
            </div>
          </div>
          
          <div className="glass-light p-4 rounded-xl mb-4 border border-gray-600/50">
            <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">{t('settings.license.features')}</div>
            {featureNames.length ? (
              <ul className="space-y-2">
                {featureNames.map((name, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-200">
                    <span className="text-green-400">✓</span>
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-slate-400 italic">{t('settings.license.none') as string}</div>
            )}
          </div>
          
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <span>🔑</span>
            <span>{t('settings.license.title')}</span>
          </h3>
          <p className="text-sm text-slate-300 mb-3 glass-light p-3 rounded-lg">{t('settings.license.soon')}</p>
          
          <textarea
            className="w-full min-h-24 p-3 rounded-lg glass-light border border-gray-600/50 focus:border-primary-500 transition-smooth text-sm font-mono"
            value={raw}
            onChange={(e)=>setRaw(e.target.value)}
            placeholder={t('settings.license.placeholder') as string}
          />
          {import.meta.env.DEV ? (
            <p className="text-xs text-slate-400 mt-2 glass-light p-2 rounded italic">{t('settings.license.dev_hint')}</p>
          ) : null}
          
          <div className="mt-4 flex items-center gap-3">
            <button
              className="px-4 py-2 rounded-lg btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth"
              onClick={() => {
                // Normalize pasted token: remove invisible/whitespace and full-width punctuation variants
                const text = raw
                  .trim()
                  .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width
                  .replace(/[\s\r\n\t]+/g, '') // any whitespace
                  .replace(/ＬＪＣ：/ig, 'LJC:')
                  .replace(/：/g, ':')
                  .replace(/．/g, '.')
                  .replace(/＿/g, '_')
                  .replace(/－/g, '-')
                  .replace(/／/g, '/')
                // Dev escape hatch: allow unlocking locally with a magic token in dev builds.
                // Accept variations: DEV, DEVPRO, DEV:PRO, full-width colon, spaces.
                const norm = text
                  .toLowerCase()
                  .replace(/\uFF1A/g, ':') // full-width colon → half-width
                  .replace(/\s+/g, '')
                if (import.meta.env.DEV && (norm === 'dev' || norm === 'devpro' || norm === 'dev:pro')) {
                  devUnlockPro()
                  setStatus('dev_unlocked')
                  useToast.getState().show('Pro unlocked (dev)')
                  return
                }
                // MVP path: show coming soon (verification not implemented yet)
                ;(async () => {
                  try {
                    const applied = await verifyLicense(text) as unknown as Entitlements
                    if (applied && (applied as any).plan) {
                      applyEnt(applied)
                      setStatus('valid')
                    } else {
                      setStatus('invalid')
                    }
                  } catch (e: any) {
                    const code = String((e && e.code) || 'LICENSE_RUNTIME')
                    setStatus('invalid')
                    try { console.error('[license] verify failed:', e) } catch {}
                    useToast.getState().error(String(t('settings.license.invalid_with_code', { code })))
                  }
                })()
              }}
            >{t('settings.license.import')}</button>
            <button
              className="px-4 py-2 rounded-lg glass-light hover:bg-red-600/30 transition-smooth text-sm font-medium border border-gray-600/50 hover:border-red-500/50"
              onClick={async () => {
                const ok = await useConfirm.getState().confirm(String(t('settings.license.reset_confirm')))
                if (!ok) return
                const e: Entitlements = { plan: 'free', features: [], ver: 1 }
                applyEnt(e)
                setStatus('unverified')
                setRaw('')
              }}
            >
              <span className="flex items-center gap-2">
                <span>🗑️</span>
                {t('settings.license.reset')}
              </span>
            </button>
          </div>
        </section>
        
        <div className="flex justify-end pt-4 border-t border-gray-700/50">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg glass-light hover:bg-gray-700/60 transition-smooth text-sm font-medium shadow" onClick={onClose}>
            {t('overlay.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
