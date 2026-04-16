import { useMemo, useState } from 'react'
import { Package } from 'lucide-react'
import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { prepareSaveHandle } from '../../utils/saveFile'
import { useExport } from '../../state/export'
import { useToast } from '../../state/toast'
import { useConfirm } from '../../state/confirm'
import { useExportResult } from '../../state/exportResult'
import { sliderToJpegQ } from '../../utils/quality'

type Meta = { title: string; author: string; subject: string; keywords: string }
type Props = { clean: boolean; meta: Meta; baseBytesAll: number }

function firstBaseName(files: any, pages: any) {
  const fid = pages[0]?.srcFileId
  const name = (fid && files[fid]?.name) || 'document.pdf'
  return name.replace(/\.pdf$/i, '')
}

function tsStamp(d: Date) {
  const p=(n:number,w=2)=>String(n).padStart(w,'0')
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function LightweightSection({ clean, meta, baseBytesAll }: Props) {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)

  const [lwQuality, setLwQuality] = useState(75)
  const [lwLongEdge, setLwLongEdge] = useState(1600)
  const [lwMode, setLwMode] = useState<'hybrid'|'raster_all'>('hybrid')

  const inferPreset = (L:number,Q:number,mode:typeof lwMode) => {
    if (mode !== 'hybrid') return 'custom'
    if (L===4096 && Q===85) return 'quality'
    if (L===2048 && Q===70) return 'size'
    return 'custom'
  }

  const applyPreset = (p: 'quality'|'size') => {
    if (p === 'quality') { setLwLongEdge(4096); setLwQuality(85); setLwMode('hybrid') }
    else if (p === 'size') { setLwLongEdge(2048); setLwQuality(70); setLwMode('hybrid') }
  }

  const displayPreset = useMemo(() => inferPreset(lwLongEdge, lwQuality, lwMode), [lwLongEdge, lwQuality, lwMode])

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.6s' }}>
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <Package size={20} strokeWidth={1.5} />
        {t('right.lw.title')}
      </h3>
      <div className="flex flex-wrap gap-2 mb-3 text-xs">
        <button className="px-3 py-1.5 rounded-lg glass-light hover:bg-primary-600/30 hover:scale-105 transition-smooth font-medium" onClick={()=>{ applyPreset('quality') }}>{t('right.lw.preset.quality')}</button>
        <button className="px-3 py-1.5 rounded-lg glass-light hover:bg-primary-600/30 hover:scale-105 transition-smooth font-medium" onClick={()=>{ applyPreset('size') }}>{t('right.lw.preset.size')}</button>
      </div>
      <div className="text-xs text-[#E8E0D4]/60 mb-2">{t('right.lw.current', { name: displayPreset === 'quality' ? t('right.lw.preset_name.quality') : displayPreset === 'size' ? t('right.lw.preset_name.size') : t('right.lw.preset_name.custom') })}</div>
      <div className="text-xs text-[#E8E0D4]/80 mb-1">{t('right.lw.quality', { value: lwQuality, preset: displayPreset })}</div>
      <input type="range" min={10} max={100} value={lwQuality} onChange={e=>{ setLwQuality(parseInt(e.target.value)) }} className="w-full" aria-label={t('right.lw.quality_label')} />
      <div className="flex items-center gap-2 mt-2 text-sm">
        <label className="flex items-center gap-1"><input type="radio" checked={lwMode==='hybrid'} onChange={()=>setLwMode('hybrid')} /> {t('right.lw.mode.hybrid')}</label>
        <label className="flex items-center gap-1"><input type="radio" checked={lwMode==='raster_all'} onChange={()=>setLwMode('raster_all')} /> {t('right.lw.mode.raster_all')}</label>
      </div>
      <div className="mt-2 text-xs text-[#E8E0D4]/80">
        <label htmlFor="lw-long-edge">{t('right.lw.long_edge')}</label>
        <input id="lw-long-edge" className="ml-2 w-24 bg-primary-600 rounded px-1" type="number" min={512} max={4096} value={lwLongEdge} onChange={e=>{ setLwLongEdge(parseInt(e.target.value||'0')||2048) }} />
      </div>
      <button className="mt-3 w-full px-3 py-2 btn-gradient text-white rounded-lg font-medium shadow-lg hover:scale-105 transition-smooth" onClick={async ()=>{
        if (!pages.length) return
        const suggested = `${firstBaseName(files, pages)}-compressed-${tsStamp(new Date())}.pdf`
        try{
          const ok = await useConfirm.getState().confirm(t('right.lw.warn_maybe_no_gain') as string)
          if (!ok) return
          const handle = await prepareSaveHandle(suggested)
          exp.start(pages.length, t('right.lw.run') as string)
          const q = sliderToJpegQ(lwQuality)
          const { exportLightweightHybrid } = await import('../../pdf/exporter')
          const res = await exportLightweightHybrid(pages as any, files as any, {
            filename: suggested,
            handle,
            clean,
            longEdgePx: lwLongEdge,
            quality: q,
            mode: lwMode,
            meta,
            onPage: (done,total)=>exp.onPage(done,total),
            shouldCancel: ()=>useExport.getState().cancel
          })
          exp.finish()
          showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: baseBytesAll, attempted: res.attempted, added: res.added })
        }catch(e: any){
          if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
          console.error(e)
          if (String((e as any)?.message) !== 'CANCELLED') {
            const isEncrypted = String(e?.message || '').toLowerCase().includes('encrypted')
            toast.error(t(isEncrypted ? 'error.pdf_encrypted_unsupported_export' : 'error.export_failed') as string)
          }
          exp.finish()
        }
      }}>{t('right.lw.run')}</button>
    </section>
  )
}
