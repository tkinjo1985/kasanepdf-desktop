import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import * as pdfjs from 'pdfjs-dist/build/pdf.mjs'
import { useTranslation } from 'react-i18next'

export function Preview() {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const selection = useStore(s => s.selection)
  const files = useStore(s => s.files)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState(1)
  const current = pages.find(p => selection.includes(p.uid)) ?? pages[0]

  useEffect(() => {
    let cancelled = false
    async function render() {
      const canvas = canvasRef.current
      if (!canvas || !current) return
      const file = files[current.srcFileId]
      const doc = file?.doc
      if (!doc) return
      const page = await doc.getPage(current.pageIndex)
      const viewport = page.getViewport({ scale: zoom, rotation: current.rotate })
      const ctx = canvas.getContext('2d')!
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      const task = page.render({ canvasContext: ctx as any, viewport })
      await task.promise
      if (cancelled) return
    }
    render()
    return () => { cancelled = true }
  }, [current?.uid, current?.rotate, zoom, files])

  return (
    <section className="flex-1 min-h-0 overflow-hidden p-6 bg-gray-900" role="main" aria-label="PDF Preview">
      <div className="h-full w-full flex items-center justify-center">
        <div className="bg-gray-800 rounded-lg min-w-[320px] max-w-[90%] max-h-full flex flex-col items-center justify-center border border-gray-700 p-3">
          {current ? <canvas ref={canvasRef} /> : <p className="text-slate-400">{t('preview.load_prompt')}</p>}
          <div className="mt-3 flex items-center gap-3 text-slate-400">
            <button className="p-2 rounded-full hover:bg-gray-700" aria-label={t('preview.zoom_in') as string} onClick={() => setZoom(z => Math.min(3, z + 0.1))}>＋</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button className="p-2 rounded-full hover:bg-gray-700" aria-label={t('preview.zoom_out') as string} onClick={() => setZoom(z => Math.max(0.2, z - 0.1))}>−</button>
          </div>
        </div>
      </div>
    </section>
  )
}
