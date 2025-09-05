import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useExport } from '../state/export'
import { useExportResult } from '../state/exportResult'
import { prepareSaveHandle, saveBytes } from '../utils/saveFile'
import { sliderToJpegQ } from '../utils/quality'
import { flattenPagesRaster } from '../pdf/pro'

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
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const runBtnRef = useRef<HTMLButtonElement>(null)
  const [quality, setQuality] = useState(initialQuality)
  const [longEdge, setLongEdge] = useState(initialLongEdge)
  const exp = useExport()
  const showResult = useExportResult(s => s.show)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    // Focus primary action
    (runBtnRef.current || closeBtnRef.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('pro.flatten.dialog_title') as string}>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(560px,95%)] text-slate-200 shadow-lg">
        <h2 className="text-base font-semibold mb-3">{t('pro.flatten.dialog_title')}</h2>
        <div className="p-2 rounded bg-gray-700 mb-3">
          <div className="text-xs text-slate-300 mb-1">{t('pro.flatten.quality', { value: quality })}</div>
          <input type="range" min={10} max={100} value={quality} onChange={e=> setQuality(parseInt(e.target.value))} className="w-full" aria-label={t('pro.flatten.quality', { value: quality }) as string} />
          <div className="mt-2 text-xs text-slate-300">
            <label htmlFor="flat-long-edge">{t('pro.flatten.long_edge')}</label>
            <input id="flat-long-edge" className="ml-2 w-24 bg-gray-600 rounded px-1" type="number" min={512} max={4096} value={longEdge} onChange={e=> setLongEdge(parseInt(e.target.value||'0')||2560)} />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button ref={closeBtnRef} className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500 text-sm" onClick={onClose}>{t('overlay.close')}</button>
          <button ref={runBtnRef} className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-sm" onClick={async ()=>{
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
                onPage: (d,t)=>exp.onPage(d,t),
                shouldCancel: ()=>useExport.getState().cancel,
                meta,
              })
              await saveBytes(outBytes, suggested, handle)
              exp.finish()
              showResult({ filename: suggested, outBytes: outBytes.byteLength, baseBytes: undefined, attempted: pages.length, added: pages.length })
              onClose()
            }catch(e){ console.error(e); exp.finish() }
          }}>{t('pro.flatten.run')}</button>
        </div>
      </div>
    </div>
  )
}

