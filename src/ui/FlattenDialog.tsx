import { Palette } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '../state/toast'
import { useExport } from '../state/export'
import { useExportResult } from '../state/exportResult'
import { prepareSaveHandle, saveBytes } from '../utils/saveFile'
import { sliderToJpegQ } from '../utils/quality'
import { flattenPagesRaster } from '../pdf/pro'
import { useTrial } from '../state/trial'

type FilesMap = Record<string, { id: string; name: string; data: Uint8Array; pageCount?: number; doc?: any }>

export function FlattenDialog({
  open,
  onClose,
  pages,
  files,
  clean,
  meta,
  initialQuality = 90,
  initialLongEdge = 2560,
  onPersistSettings,
}: {
  open: boolean
  onClose: () => void
  pages: any[]
  files: FilesMap
  clean: boolean
  meta: { title?: string; author?: string; subject?: string; keywords?: string }
  initialQuality?: number
  initialLongEdge?: number
  onPersistSettings?: (q: number, L: number) => void
}) {
  const { t } = useTranslation('common')
  const toast = useToast()
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const runBtnRef = useRef<HTMLButtonElement>(null)
  const [quality, setQuality] = useState(initialQuality)
  const [longEdge, setLongEdge] = useState(initialLongEdge)
  const exp = useExport()
  const showResult = useExportResult(s => s.show)
  const handleClose = () => { useTrial.getState().clearPendingTrial(); onClose() }

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    // Focus primary action
    (runBtnRef.current || closeBtnRef.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); handleClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  if (!open) return null

  function firstBaseName(files: FilesMap, pages: any[]) {
    const fid = pages[0]?.srcFileId
    const name = (fid && files[fid]?.name) || 'document.pdf'
    return name.replace(/\.pdf$/i, '')
  }
  function tsStamp(d: Date) { const p=(n:number,w=2)=>String(n).padStart(w,'0'); return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}` }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('pro.flatten.dialog_title') as string}>
      <div className="card-modern border-2 border-accent-600/50 rounded-2xl p-6 w-[min(580px,95%)] text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-5">
          <Palette size={32} strokeWidth={1.5} />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-accent-400 to-accent-600 bg-clip-text text-transparent">{t('pro.flatten.dialog_title')}</h2>
        </div>
        
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-3 uppercase tracking-wide">{t('pro.flatten.settings')}</h3>
          
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.flatten.quality', { value: quality })}</label>
              <span className="text-lg font-bold text-primary-400">{quality}</span>
            </div>
            <input 
              type="range" 
              min={10} 
              max={100} 
              value={quality} 
              onChange={e=> setQuality(parseInt(e.target.value))} 
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-primary-600"
              style={{
                background: `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(168, 85, 247) ${quality}%, rgb(55, 65, 81) ${quality}%, rgb(55, 65, 81) 100%)`
              }}
              aria-label={t('pro.flatten.quality', { value: quality }) as string} 
            />
          </div>
          
          <div className="flex items-center gap-3">
            <label htmlFor="flat-long-edge" className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.flatten.long_edge')}</label>
            <input 
              id="flat-long-edge"
              className="flex-1 px-3 py-2 glass-light border border-accent-700/20 rounded-lg text-center font-mono focus:border-primary-500 transition-smooth" 
              type="number" 
              min={512} 
              max={4096} 
              value={longEdge} 
              onChange={e=> setLongEdge(parseInt(e.target.value||'0')||2560)} 
            />
            <span className="text-xs text-[#E8E0D4]/60">px</span>
          </div>
        </div>
        
        <div className="flex justify-end gap-3">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium" onClick={handleClose}>
            {t('overlay.close')}
          </button>
          <button ref={runBtnRef} className="px-5 py-2 rounded-lg btn-gradient text-white font-semibold shadow-lg hover:scale-105 transition-smooth" onClick={async ()=>{
            if (!pages.length) return
            try{
              onPersistSettings?.(quality, longEdge)
              const suggested = `${firstBaseName(files, pages)}-flattened-${tsStamp(new Date())}.pdf`
              const handle = await prepareSaveHandle(suggested)
              exp.start(pages.length, t('pro.progress.flatten') as string)
              const outBytes = await flattenPagesRaster(pages as any, files as any, {
                longEdgePx: Math.max(512, Math.min(4096, longEdge)),
                quality: sliderToJpegQ(quality),
                clean,
                onPage: (done,total)=>exp.onPage(done,total),
                shouldCancel: ()=>useExport.getState().cancel,
                meta,
              })
              await saveBytes(outBytes, suggested, handle)
              showResult({ filename: suggested, outBytes: outBytes.byteLength, baseBytes: undefined, attempted: pages.length, added: pages.length })
              useTrial.getState().commitPendingTrial()
              onClose()
            }catch(e){ console.error(e); toast.error(t('error.export_failed') as string) } finally { exp.finish() }
          }}>
            <span className="flex items-center gap-2">
              <Palette size={20} strokeWidth={1.5} />
              {t('pro.flatten.run')}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

