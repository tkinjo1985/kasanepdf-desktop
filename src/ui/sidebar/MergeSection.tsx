import { useMemo } from 'react'
import { Link as LinkIcon } from 'lucide-react'
import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { prepareSaveHandle } from '../../utils/saveFile'
import { useExport } from '../../state/export'
import { useToast } from '../../state/toast'
import { useConfirm } from '../../state/confirm'
import { useExportResult } from '../../state/exportResult'

type Meta = { title: string; author: string; subject: string; keywords: string }
type Props = { clean: boolean; meta: Meta; baseBytesAll: number }

function tsStamp(d: Date) {
  const p=(n:number,w=2)=>String(n).padStart(w,'0')
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function MergeSection({ clean, meta, baseBytesAll }: Props) {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const commitHistory = useStore(s => s.commitHistory)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)

  const fileOrder = useMemo(() => {
    const firstIndex: Record<string, number> = {}
    const counts: Record<string, number> = {}
    pages.forEach((p, idx) => {
      if (!(p.srcFileId in firstIndex)) firstIndex[p.srcFileId] = idx
      counts[p.srcFileId] = (counts[p.srcFileId] || 0) + 1
    })
    const ids = Object.keys(firstIndex).sort((a,b) => firstIndex[a] - firstIndex[b])
    return ids.map(id => ({ id, name: files[id]?.name || id, count: counts[id] || 0 }))
  }, [pages, files])

  const hasLabelInconsistency = useMemo(() => {
    if (fileOrder.length < 2) return false
    const firstId = fileOrder[0]?.id
    return fileOrder.some(f => f.id !== firstId && (files as any)[f.id]?.hasPageLabels)
  }, [fileOrder, files])

  const canMerge = fileOrder.length >= 2 && pages.length > 0

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.3s' }}>
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <LinkIcon size={20} strokeWidth={1.5} />
        {t('right.merge.title')}
      </h3>
      <div className="text-xs text-[#E8E0D4]/80 mb-2 font-medium">{t('right.merge.loaded', { count: fileOrder.length })}</div>
      <ul className="max-h-24 overflow-auto text-xs text-[#E8E0D4]/60 mb-3 list-disc pl-5 space-y-1">
        {fileOrder.map(f => (
          <li key={f.id}>{f.name}{t('right.merge.file_pages', { count: f.count })}</li>
        ))}
      </ul>
      <button disabled={!canMerge} className={`w-full px-3 py-2 rounded-lg font-medium transition-smooth ${canMerge ? 'btn-gradient text-white shadow-lg hover:scale-105' : 'glass-light opacity-50 cursor-not-allowed'}`} onClick={async () => {
        if (!canMerge) return
        const msg = hasLabelInconsistency
          ? (t('right.merge.confirm.inconsistent') as string)
          : (t('right.merge.confirm.default') as string)
        const ok = await useConfirm.getState().confirm(msg)
        if (!ok) return
        try { commitHistory('merge') } catch {}
        const suggested = `${(fileOrder[0]?.name || 'merged').replace(/\.pdf$/i,'')}-merged-${tsStamp(new Date())}.pdf`
        try {
          const handle = await prepareSaveHandle(suggested)
          exp.start(pages.length, t('right.merge.progress'))
          const { exportAllPages } = await import('../../pdf/exporter')
          const res = await exportAllPages(pages as any, files as any, {
            filename: suggested,
            handle,
            clean,
            meta,
            onPage: (done, total) => exp.onPage(done, total),
            shouldCancel: () => useExport.getState().cancel,
          })
          exp.finish()
          showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: baseBytesAll, attempted: res.attempted, added: res.added })
        } catch (e: any) {
          if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
          console.error(e)
          if (String((e as any)?.message) !== 'CANCELLED') {
            const isEncrypted = String(e?.message || '').toLowerCase().includes('encrypted')
            toast.error(t(isEncrypted ? 'error.pdf_encrypted_unsupported_export' : 'error.export_failed') as string)
          }
          exp.finish()
        }
      }}>{t('right.merge.run')}</button>
    </section>
  )
}
