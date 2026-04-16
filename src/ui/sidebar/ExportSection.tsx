import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { prepareSaveHandle } from '../../utils/saveFile'
import { useExport } from '../../state/export'
import { useToast } from '../../state/toast'
import { useExportResult } from '../../state/exportResult'
import { Save } from 'lucide-react'

type Meta = { title: string; author: string; subject: string; keywords: string }
type Props = { clean: boolean; setClean: (v: boolean) => void; meta: Meta; baseBytesAll: number }

function firstBaseName(files: any, pages: any) {
  const fid = pages[0]?.srcFileId
  const name = (fid && files[fid]?.name) || 'document.pdf'
  return name.replace(/\.pdf$/i, '')
}

function tsStamp(d: Date) {
  const p=(n:number,w=2)=>String(n).padStart(w,'0')
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function ExportSection({ clean, setClean, meta, baseBytesAll }: Props) {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.4s' }}>
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <Save size={20} strokeWidth={1.5} />
        {t('right.export.title')}
      </h3>
      <label className="flex items-center gap-2 text-sm mb-3 cursor-pointer">
        <input type="checkbox" checked={clean} onChange={e => setClean(e.target.checked)} className="w-4 h-4 rounded" />
        <span className="font-medium">{t('right.export.clean')}</span>
      </label>
      <button className="w-full px-3 py-2 btn-gradient text-white rounded-lg font-medium shadow-lg hover:scale-105 transition-smooth" onClick={async () => {
        if (!pages.length) return
        const suggested = `${firstBaseName(files, pages)}-edited-${tsStamp(new Date())}.pdf`
        try {
          const handle = await prepareSaveHandle(suggested)
          exp.start(pages.length, t('right.export.all') as string)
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
          if (String(e?.message) !== 'CANCELLED') {
            const isEncrypted = String(e?.message || '').toLowerCase().includes('encrypted')
            toast.error(t(isEncrypted ? 'error.pdf_encrypted_unsupported_export' : 'error.export_failed') as string)
          }
          exp.finish()
        }
      }}>{t('right.export.all')}</button>
    </section>
  )
}
