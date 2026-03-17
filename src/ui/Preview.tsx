import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { useTranslation } from 'react-i18next'
import { useFileLoader } from '../hooks/useFileLoader'

const features = [
  { key: 'rotate',   icon: '🔄', labelKey: 'empty.feature.rotate',   descKey: 'empty.feature.rotate_desc' },
  { key: 'delete',   icon: '🗑️', labelKey: 'empty.feature.delete',   descKey: 'empty.feature.delete_desc' },
  { key: 'metadata', icon: '📝', labelKey: 'empty.feature.metadata', descKey: 'empty.feature.metadata_desc' },
  { key: 'merge',    icon: '🔗', labelKey: 'empty.feature.merge',    descKey: 'empty.feature.merge_desc' },
  { key: 'export',   icon: '💾', labelKey: 'empty.feature.export',   descKey: 'empty.feature.export_desc' },
  { key: 'extract',  icon: '📑', labelKey: 'empty.feature.extract',  descKey: 'empty.feature.extract_desc' },
  { key: 'compress', icon: '📦', labelKey: 'empty.feature.compress', descKey: 'empty.feature.compress_desc' },
] as const

const proFeatures = [
  { key: 'flatten',          icon: '🎨', labelKey: 'pro.feature.flatten',          descKey: 'pro.feature.flatten_desc' },
  { key: 'sanitize_embeds',  icon: '🛡️', labelKey: 'pro.feature.sanitize_embeds',  descKey: 'pro.feature.sanitize_embeds_desc' },
  { key: 'strip_js',         icon: '🔒', labelKey: 'pro.feature.strip_js',         descKey: 'pro.feature.strip_js_desc' },
  { key: 'watermark',        icon: '💧', labelKey: 'pro.feature.watermark',        descKey: 'pro.feature.watermark_desc' },
  { key: 'password_protect', icon: '🔐', labelKey: 'pro.feature.password_protect', descKey: 'pro.feature.password_protect_desc' },
  { key: 'page_numbering',   icon: '#️⃣', labelKey: 'pro.feature.page_numbering',  descKey: 'pro.feature.page_numbering_desc' },
  { key: 'image_export',     icon: '📷', labelKey: 'pro.feature.image_export',     descKey: 'pro.feature.image_export_desc' },
] as const

export function Preview() {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const selection = useStore(s => s.selection)
  const files = useStore(s => s.files)
  const selectOnly = useStore(s => s.selectOnly)
  const { loadFiles } = useFileLoader()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<any>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })
  const [fitZoom, setFitZoom] = useState(1)
  const autoZoomRef = useRef(true)
  const prevSrcRef = useRef<string | undefined>(undefined)
  const [zoom, setZoom] = useState(1)
  const [isDragging, setIsDragging] = useState(false)
  const dragCountRef = useRef(0)
  const current = pages.find(p => selection.includes(p.uid)) ?? pages[0]
  const currentFile = current ? files[current.srcFileId] : undefined
  const ids = pages.map(p => p.uid)
  const curUid = selection[selection.length - 1] || ids[0]
  const curIndex = Math.max(0, ids.indexOf(curUid))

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

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    dragCountRef.current++
    setIsDragging(true)
  }
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    dragCountRef.current--
    if (dragCountRef.current <= 0) {
      dragCountRef.current = 0
      setIsDragging(false)
    }
  }
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    dragCountRef.current = 0
    setIsDragging(false)
    loadFiles(e.dataTransfer.files)
  }

  return (
    <section ref={sectionRef} className={`relative flex-1 min-h-0 overflow-hidden bg-animated-gradient ${current ? 'p-8' : 'p-2'}`} role="region" aria-label="PDF Preview">
      <div className="h-full w-full flex items-center justify-center overflow-y-auto">
        {current ? (
          <div className="card-modern rounded-2xl min-w-[320px] max-w-[90%] max-h-full flex flex-col items-center justify-center p-6 shadow-2xl animate-scale-in overflow-hidden">
            <div className="w-full max-h-full overflow-auto flex items-center justify-center">
              <canvas ref={canvasRef} className="rounded-lg shadow-lg max-w-full h-auto" onDoubleClick={handleResetZoom} />
            </div>
          </div>
        ) : (
          <div
            className={`w-full max-w-3xl text-center space-y-3 p-3 sm:p-4 border-2 border-dashed rounded-2xl transition-smooth animate-scale-in ${
              isDragging
                ? 'border-blue-400 bg-blue-500/10'
                : 'border-gray-600/50 hover:border-gray-500/70'
            }`}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input ref={inputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={async e => { await loadFiles(e.target.files); if (inputRef.current) inputRef.current.value = '' }} />
            <div className="space-y-2">
              <div className="text-4xl animate-float">📄</div>
              <p className="text-slate-200 text-lg font-semibold">{t('empty.headline')}</p>
              <p className="text-slate-400 text-sm">{t('empty.drop_hint')}</p>
              <button className="px-5 py-2 rounded-xl btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth" onClick={() => inputRef.current?.click()}>
                {t('ui.add_file')}
              </button>
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t('plan.free')}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {features.map(f => (
                  <div key={f.key} className="glass-light rounded-xl p-2 space-y-1">
                    <div className="text-2xl">{f.icon}</div>
                    <div className="text-sm font-medium text-slate-200">{t(f.labelKey)}</div>
                    <div className="text-xs text-slate-400">{t(f.descKey)}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-accent-400 uppercase tracking-wider flex items-center justify-center gap-1">
                <span>✨</span> {t('plan.pro')}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {proFeatures.map(f => (
                  <div key={f.key} className="glass-light rounded-xl p-2 space-y-1 border border-accent-600/30">
                    <div className="text-2xl">{f.icon}</div>
                    <div className="text-sm font-medium text-slate-200">{t(f.labelKey)}</div>
                    <div className="text-xs text-slate-400">{t(f.descKey)}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm text-slate-400">
              <span>🔒</span>
              <span>{t('empty.privacy_badge')}</span>
            </div>
          </div>
        )}
      </div>
      {pages.length > 0 && <div className="absolute bottom-6 right-6 z-10 flex flex-col items-center gap-3">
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
      </div>}
    </section>
  )
}
