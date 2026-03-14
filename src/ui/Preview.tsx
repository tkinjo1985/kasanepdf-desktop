import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { useTranslation } from 'react-i18next'
import { loadPdf } from '../pdf/pdfLoader'
import { buildThumbCacheKey } from '../utils/thumbCacheKey'

export function Preview() {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const selection = useStore(s => s.selection)
  const files = useStore(s => s.files)
  const selectOnly = useStore(s => s.selectOnly)
  const addPages = useStore(s => s.addPages)
  const addFileRecord = useStore(s => s.addFileRecord)
  const allocateFileId = useStore(s => s.allocateFileId)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<any>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })
  const [fitZoom, setFitZoom] = useState(1)
  const autoZoomRef = useRef(true)
  const prevSrcRef = useRef<string | undefined>(undefined)
  const [zoom, setZoom] = useState(1)
  const current = pages.find(p => selection.includes(p.uid)) ?? pages[0]
  const currentFile = current ? files[current.srcFileId] : undefined
  const ids = pages.map(p => p.uid)
  const curUid = selection[selection.length - 1] || ids[0]
  const curIndex = Math.max(0, ids.indexOf(curUid))

  async function onFiles(files: FileList | null) {
    if (!files) return
    for (const file of Array.from(files)) {
      try {
        const buf = await file.arrayBuffer()
        const pdfjsData = buf.slice(0)
        const doc = await loadPdf(pdfjsData)
        const fileId = allocateFileId()
        const dataForPdfLib = new Uint8Array(buf)
        let hasPageLabels = false
        try {
          const labels = await (doc as any).getPageLabels?.()
          hasPageLabels = Array.isArray(labels) && labels.length === doc.numPages
        } catch {}
        const thumbCacheKey = await buildThumbCacheKey({ data: dataForPdfLib, fingerprint: (doc as any)?.fingerprint, fallbackId: fileId })
        addFileRecord({ id: fileId, name: file.name, data: dataForPdfLib, pageCount: doc.numPages, doc, hasPageLabels, thumbCacheKey })
        const newPages = Array.from({ length: doc.numPages }).map((_, i) => ({
          uid: `${fileId}:${i + 1}`,
          srcFileId: fileId,
          pageIndex: i + 1,
          rotate: 0 as 0 | 90 | 180 | 270,
        }))
        addPages(newPages)
        const hasSelection = useStore.getState().selection.length > 0
        if (!hasSelection && newPages.length > 0) selectOnly(newPages[0].uid)
      } catch (e: any) {
        if (e?.code === 'PDF_ENCRYPTED_UNSUPPORTED') {
          alert(t('error.encrypted_pdf_unsupported', { name: file.name }) as string)
        } else {
          console.error('PDF load error', e)
          alert(t('error.pdf_open_failed', { name: file.name }) as string)
        }
      }
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const updateSize = () => {
      const rect = el.getBoundingClientRect()
      setContainerSize({ width: rect.width, height: rect.height })
    }
    updateSize()
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateSize())
      ro.observe(el)
    } else {
      window.addEventListener('resize', updateSize)
    }
    return () => {
      if (ro) ro.disconnect()
      else window.removeEventListener('resize', updateSize)
    }
  }, [])

  useEffect(() => {
    if (!current) return
    if (prevSrcRef.current !== current.srcFileId) {
      autoZoomRef.current = true
      prevSrcRef.current = current.srcFileId
    }
  }, [current?.srcFileId])

  useEffect(() => {
    if (pages.length === 0) {
      autoZoomRef.current = true
      setZoom(1)
    }
  }, [pages.length])

  useEffect(() => {
    let cancelled = false
    async function computeFitZoom() {
      if (!current) return
      const container = sectionRef.current
      const { width: rawWidth, height: rawHeight } = containerSize
      if (!container || rawWidth <= 0 || rawHeight <= 0) return
      if (!currentFile?.doc) return
      const style = getComputedStyle(container)
      const paddingX = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0')
      const paddingY = parseFloat(style.paddingTop || '0') + parseFloat(style.paddingBottom || '0')
      const cardPadding = 48 // p-6 (24px) x2
      const scrollbarBuffer = 20 // スクロールバー用の余白
      const maxCardWidth = Math.max(0, (rawWidth - paddingX) * 0.9)
      const maxCardHeight = Math.max(0, rawHeight - paddingY)
      const availWidth = Math.max(0, maxCardWidth - cardPadding - scrollbarBuffer)
      const availHeight = Math.max(0, maxCardHeight - cardPadding - scrollbarBuffer)
      if (availWidth <= 0 || availHeight <= 0) return
      const page = await currentFile.doc.getPage(current.pageIndex)
      if (cancelled) return
      const baseViewport = page.getViewport({ scale: 1, rotation: current.rotate })
      const widthScale = availWidth / baseViewport.width
      const heightScale = availHeight / baseViewport.height
      const nextFit = Math.max(0.2, Math.min(widthScale, heightScale, 3))
      setFitZoom(nextFit)
      if (autoZoomRef.current) {
        setZoom(nextFit)
      }
    }
    computeFitZoom()
    return () => { cancelled = true }
  }, [current?.uid, current?.rotate, currentFile, containerSize])

  useEffect(() => {
    let cancelled = false
    // Cancel any previous render task
    try { renderTaskRef.current?.cancel() } catch {}
    renderTaskRef.current = null
    async function render() {
      const canvas = canvasRef.current
      if (!canvas || !current) return
      const doc = currentFile?.doc
      if (!doc) return
      const page = await doc.getPage(current.pageIndex)
      if (cancelled) return
      const viewport = page.getViewport({ scale: zoom, rotation: current.rotate })
      const ctx = canvas.getContext('2d')!
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      canvas.style.maxWidth = 'none'
      canvas.style.maxHeight = 'none'
      const task = page.render({ canvas, canvasContext: ctx as any, viewport })
      renderTaskRef.current = task
      try {
        await task.promise
      } catch {
        // pdf.js cancel throws RenderingCancelledException; ignore
      }
    }
    render()
    return () => { cancelled = true; try { renderTaskRef.current?.cancel() } catch {}; renderTaskRef.current = null }
  }, [current?.uid, current?.rotate, zoom, currentFile])

  // PageUp/PageDown で1ページ送り（連続スクロールではなく、選択ページを変更）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = (target?.tagName || '').toLowerCase()
      const isTyping = tag === 'input' || tag === 'textarea' || (target as any)?.isContentEditable
      if (isTyping) return
      if (!pages.length) return
      const move = (delta: number) => {
        const state = useStore.getState()
        const ids = state.pages.map(p => p.uid)
        const focusUid = state.selection[state.selection.length - 1] || ids[0]
        const idx = Math.max(0, ids.indexOf(focusUid))
        const next = Math.max(0, Math.min(ids.length - 1, idx + delta))
        if (next !== idx) selectOnly(ids[next])
      }
      if (e.key === 'PageDown') { e.preventDefault(); move(1) }
      else if (e.key === 'PageUp') { e.preventDefault(); move(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pages.length, selectOnly])

  const handleZoomIn = () => {
    autoZoomRef.current = false
    setZoom(z => Math.min(3, parseFloat((z + 0.1).toFixed(3))))
  }
  const handleZoomOut = () => {
    autoZoomRef.current = false
    setZoom(z => Math.max(0.2, parseFloat((z - 0.1).toFixed(3))))
  }
  const handleResetZoom = () => {
    autoZoomRef.current = true
    setZoom(fitZoom)
  }

  return (
    <section ref={sectionRef} className="relative flex-1 min-h-0 overflow-hidden p-8 bg-animated-gradient" role="region" aria-label="PDF Preview">
      <div className="h-full w-full flex items-center justify-center">
        <div className="card-modern rounded-2xl min-w-[320px] max-w-[90%] max-h-full flex flex-col items-center justify-center p-6 shadow-2xl animate-scale-in overflow-hidden">
          {current ? (
            <div className="w-full max-h-full overflow-auto flex items-center justify-center">
              <canvas ref={canvasRef} className="rounded-lg shadow-lg max-w-full h-auto" onDoubleClick={handleResetZoom} />
            </div>
          ) : (
            <>
              <input ref={inputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={e => onFiles(e.target.files)} />
              <div className="text-center space-y-4">
                <div className="text-6xl animate-float">📄</div>
                <p className="text-slate-300 text-lg font-medium">{t('ui.no_file_loaded')}</p>
                <button className="px-6 py-3 rounded-xl btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth" onClick={() => inputRef.current?.click()}>
                  {t('ui.add_file')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="absolute bottom-6 right-6 z-10 flex flex-col items-center gap-3">
        <div className="flex items-center gap-4 text-slate-200 glass px-4 py-2 rounded-full shadow-xl backdrop-blur-xl border border-gray-600/50">
          <button
            className={`p-2 rounded-full transition-smooth ${curIndex>0 ? 'hover:bg-gray-700 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
            aria-label={t('preview.prev_page') as string}
            disabled={curIndex===0}
            onClick={()=>{ if (curIndex>0) selectOnly(ids[curIndex-1]) }}
          >
            <span className="text-xl">⟨</span>
          </button>
          <span className="text-sm font-medium select-none min-w-[60px] text-center">{curIndex+1} / {pages.length}</span>
          <button
            className={`p-2 rounded-full transition-smooth ${curIndex<pages.length-1 ? 'hover:bg-gray-700 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
            aria-label={t('preview.next_page') as string}
            disabled={curIndex>=pages.length-1}
            onClick={()=>{ if (curIndex<pages.length-1) selectOnly(ids[curIndex+1]) }}
          >
            <span className="text-xl">⟩</span>
          </button>
        </div>
        <div className="flex items-center gap-4 text-slate-200 glass px-4 py-2 rounded-full shadow-xl backdrop-blur-xl border border-gray-600/50">
          <button className="p-2 rounded-full hover:bg-gray-700 hover:scale-110 transition-smooth" aria-label={t('preview.zoom_fit') as string} onClick={handleResetZoom}>
            <span className="text-lg font-bold">⤢</span>
          </button>
          <button className="p-2 rounded-full hover:bg-gray-700 hover:scale-110 transition-smooth" aria-label={t('preview.zoom_in') as string} onClick={handleZoomIn}>
            <span className="text-xl font-bold">＋</span>
          </button>
          <span className="text-sm font-medium w-16 text-center select-none">{Math.round(zoom * 100)}%</span>
          <button className="p-2 rounded-full hover:bg-gray-700 hover:scale-110 transition-smooth" aria-label={t('preview.zoom_out') as string} onClick={handleZoomOut}>
            <span className="text-xl font-bold">−</span>
          </button>
        </div>
      </div>
    </section>
  )
}
