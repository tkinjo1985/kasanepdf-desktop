import { useMemo, useState } from 'react'
import { Scissors } from 'lucide-react'
import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { parseRanges } from '../../utils/rangeParser'
import { prepareSaveHandle } from '../../utils/saveFile'
import { useExport } from '../../state/export'
import { useToast } from '../../state/toast'
import { useExportResult } from '../../state/exportResult'

type Meta = { title: string; author: string; subject: string; keywords: string }
type Props = { clean: boolean; meta: Meta }

function firstBaseName(files: any, pages: any) {
  const fid = pages[0]?.srcFileId
  const name = (fid && files[fid]?.name) || 'document.pdf'
  return name.replace(/\.pdf$/i, '')
}

export function ExtractSection({ clean, meta }: Props) {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)
  const [ranges, setRanges] = useState('')

  const parsed = useMemo(() => {
    const hasInput = ranges.trim().length > 0
    return hasInput && pages.length ? parseRanges(ranges, pages.length) : null
  }, [ranges, pages.length])

  const canExport = !!(parsed && parsed.ok && parsed.pages.length > 0)

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.5s' }}>
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <Scissors size={20} strokeWidth={1.5} />
        {t('right.extract.title')}
      </h3>
      <label className="block text-sm text-[#E8E0D4]/80 mb-2 font-medium" htmlFor="extract-input">{t('right.extract.label')}</label>
      <input id="extract-input" value={ranges} onChange={e => setRanges(e.target.value)} className="w-full px-3 py-2 rounded-lg glass-light border border-accent-700/20 focus:border-primary-500 transition-smooth" placeholder={t('right.extract.placeholder', { pages: pages.length }) as string} aria-describedby="extract-help" />
      <div id="extract-help" className="mt-1 text-xs" aria-live="polite">
        {parsed == null ? null : parsed.ok ? (
          <span className="text-[#E8E0D4]/80">{t('right.extract.target', { count: parsed.pages.length, norm: parsed.norm || '—' })}</span>
        ) : (
          <span className="text-red-300">{t('right.extract.error', { message: (parsed as any).message })}</span>
        )}
      </div>
      <button disabled={!canExport} className={`mt-3 w-full px-3 py-2 rounded-lg font-medium transition-smooth ${canExport ? 'btn-gradient text-white shadow-lg hover:scale-105' : 'glass-light opacity-50 cursor-not-allowed'}`} onClick={async () => {
        if (!parsed || !parsed.ok) return
        const suggested = `${firstBaseName(files, pages)}-p${parsed.norm}.pdf`
        try {
          const handle = await prepareSaveHandle(suggested)
          exp.start(parsed.pages.length, t('right.extract.run') as string)
          const { exportExtracted } = await import('../../pdf/exporter')
          const res = await exportExtracted(pages as any, parsed.pages, files as any, {
            filename: suggested,
            handle,
            clean,
            meta,
            onPage: (done, total) => exp.onPage(done, total),
            shouldCancel: () => useExport.getState().cancel,
          })
          exp.finish()
          const seen = new Set<string>()
          let sum = 0
          for (const idx of (parsed.pages || [])) {
            const item = pages[idx - 1]
            if (!item) continue
            const fid = item.srcFileId
            if (!seen.has(fid)) { seen.add(fid); const f = files[fid]; if (f) sum += f.data.byteLength }
          }
          showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: sum, attempted: res.attempted, added: res.added })
        } catch (e: any) {
          if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
          console.error(e)
          if (String(e?.message) !== 'CANCELLED') {
            const isEncrypted = String(e?.message || '').toLowerCase().includes('encrypted')
            toast.error(t(isEncrypted ? 'error.pdf_encrypted_unsupported_export' : 'error.export_failed') as string)
          }
          exp.finish()
        }
      }}>{t('right.extract.run')}</button>
    </section>
  )
}
