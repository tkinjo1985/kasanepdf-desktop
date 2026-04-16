import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { useTranslation } from 'react-i18next'
import { useFileLoader } from '../hooks/useFileLoader'
import { FileText, Lock, ChevronLeft, ChevronRight, ChevronDown, Maximize, Plus, Minus, RotateCw, Trash2, FileEdit, Link as LinkIcon, Save, Scissors, Package, Palette, Shield, Droplet, KeyRound, Hash, Camera, Sparkles, GripVertical, SlidersHorizontal } from 'lucide-react'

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
  const [controlsCollapsed, setControlsCollapsed] = useState(() => window.innerWidth < 640)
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
    const timer = setTimeout(render, 80)
    return () => { clearTimeout(timer); cancelled = true; try { renderTaskRef.current?.cancel() } catch {}; renderTaskRef.current = null }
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
            className={`w-full max-w-4xl text-center space-y-3 p-3 sm:p-4 border-2 border-dashed rounded-2xl transition-smooth animate-scale-in ${
              isDragging
                ? 'border-accent-400 bg-accent-500/10'
                : 'border-accent-700/30 hover:border-gray-500/70'
            }`}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input ref={inputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={async e => { await loadFiles(e.target.files); if (inputRef.current) inputRef.current.value = '' }} />
            <div className="space-y-2">
              <FileText size={48} strokeWidth={1.5} className="text-[#E8E0D4]/30 mx-auto" />
              <p className="text-[#E8E0D4] text-lg font-display font-semibold">{t('empty.headline')}</p>
              <p className="text-[#E8E0D4]/50 text-sm">{t('empty.drop_hint')}</p>
              <button className="px-5 py-2 rounded-xl btn-gradient text-white font-medium shadow-lg hover:scale-105 transition-smooth" onClick={() => inputRef.current?.click()}>
                {t('ui.add_file')}
              </button>
            </div>

            {/* FREE features */}
            <div className="w-full space-y-2 pt-2">
              <p className="text-[#E8E0D4]/50 text-xs font-semibold tracking-wider uppercase">{t('plan.free')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {([
                  { icon: GripVertical, name: 'empty.feature.reorder', desc: 'empty.feature.reorder_desc' },
                  { icon: RotateCw, name: 'empty.feature.rotate', desc: 'empty.feature.rotate_desc' },
                  { icon: Trash2, name: 'empty.feature.delete', desc: 'empty.feature.delete_desc' },
                  { icon: FileEdit, name: 'empty.feature.metadata', desc: 'empty.feature.metadata_desc' },
                  { icon: LinkIcon, name: 'empty.feature.merge', desc: 'empty.feature.merge_desc' },
                  { icon: Save, name: 'empty.feature.export', desc: 'empty.feature.export_desc' },
                  { icon: Scissors, name: 'empty.feature.extract', desc: 'empty.feature.extract_desc' },
                  { icon: Package, name: 'empty.feature.compress', desc: 'empty.feature.compress_desc' },
                ] as const).map(({ icon: Icon, name, desc }) => (
                  <div key={name} className="border border-accent-700/20 rounded-xl p-3 text-center space-y-1">
                    <Icon size={20} strokeWidth={1.5} className="text-[#E8E0D4]/60 mx-auto" />
                    <p className="text-[#E8E0D4] text-xs font-semibold">{t(name)}</p>
                    <p className="text-[#E8E0D4]/40 text-[10px] leading-tight">{t(desc)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Advanced features */}
            <div className="w-full space-y-2">
              <div className="flex items-center justify-center gap-1.5">
                <Sparkles size={14} strokeWidth={1.5} className="text-[#E8E0D4]/50" />
                <p className="text-[#E8E0D4]/50 text-xs font-semibold tracking-wider uppercase">{t('plan.pro')}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {([
                  { icon: Palette, name: 'pro.feature.flatten', desc: 'pro.feature.flatten_desc' },
                  { icon: Shield, name: 'pro.feature.sanitize_embeds', desc: 'pro.feature.sanitize_embeds_desc' },
                  { icon: Lock, name: 'pro.feature.strip_js', desc: 'pro.feature.strip_js_desc' },
                  { icon: Droplet, name: 'pro.feature.watermark', desc: 'pro.feature.watermark_desc' },
                  { icon: KeyRound, name: 'pro.feature.password_protect', desc: 'pro.feature.password_protect_desc' },
                  { icon: Hash, name: 'pro.feature.page_numbering', desc: 'pro.feature.page_numbering_desc' },
                  { icon: Camera, name: 'pro.feature.image_export', desc: 'pro.feature.image_export_desc' },
                ] as const).map(({ icon: Icon, name, desc }) => (
                  <div key={name} className="border border-accent-700/20 rounded-xl p-3 text-center space-y-1">
                    <Icon size={20} strokeWidth={1.5} className="text-[#E8E0D4]/50 mx-auto" />
                    <p className="text-[#E8E0D4] text-xs font-semibold">{t(name)}</p>
                    <p className="text-[#E8E0D4]/40 text-[10px] leading-tight">{t(desc)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 text-sm text-[#E8E0D4]/40">
              <Lock size={14} strokeWidth={1.5} />
              <span>{t('empty.privacy_badge')}</span>
            </div>
          </div>
        )}
      </div>
      {pages.length > 0 && <div className="absolute bottom-6 right-6 z-10 flex flex-col items-end gap-3">
        {controlsCollapsed ? (
          <button
            className="p-3 rounded-full glass shadow-xl backdrop-blur-xl border border-accent-700/20 text-[#E8E0D4] hover:bg-primary-600 hover:scale-110 transition-smooth"
            aria-label={t('preview.toggle_controls') as string}
            onClick={() => setControlsCollapsed(false)}
          >
            <SlidersHorizontal size={20} strokeWidth={1.5} />
          </button>
        ) : (
          <>
            <button
              className="p-1.5 rounded-full glass shadow-xl backdrop-blur-xl border border-accent-700/20 text-[#E8E0D4]/60 hover:text-[#E8E0D4] hover:bg-primary-600 transition-smooth"
              aria-label={t('preview.toggle_controls') as string}
              onClick={() => setControlsCollapsed(true)}
            >
              <ChevronDown size={16} strokeWidth={1.5} />
            </button>
            <div className="flex items-center gap-4 text-[#E8E0D4] glass px-4 py-2 rounded-full shadow-xl backdrop-blur-xl border border-accent-700/20">
              <button
                className={`p-2 rounded-full transition-smooth ${curIndex>0 ? 'hover:bg-primary-600 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                aria-label={t('preview.prev_page') as string}
                disabled={curIndex===0}
                onClick={()=>{ if (curIndex>0) selectOnly(ids[curIndex-1]) }}
              >
                <ChevronLeft size={20} strokeWidth={1.5} />
              </button>
              <span className="text-sm font-medium select-none min-w-[60px] text-center">{curIndex+1} / {pages.length}</span>
              <button
                className={`p-2 rounded-full transition-smooth ${curIndex<pages.length-1 ? 'hover:bg-primary-600 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                aria-label={t('preview.next_page') as string}
                disabled={curIndex>=pages.length-1}
                onClick={()=>{ if (curIndex<pages.length-1) selectOnly(ids[curIndex+1]) }}
              >
                <ChevronRight size={20} strokeWidth={1.5} />
              </button>
            </div>
            <div className="flex items-center gap-4 text-[#E8E0D4] glass px-4 py-2 rounded-full shadow-xl backdrop-blur-xl border border-accent-700/20">
              <button className="p-2 rounded-full hover:bg-primary-600 hover:scale-110 transition-smooth" aria-label={t('preview.zoom_fit') as string} onClick={handleResetZoom}>
                <Maximize size={18} strokeWidth={1.5} />
              </button>
              <button className="p-2 rounded-full hover:bg-primary-600 hover:scale-110 transition-smooth" aria-label={t('preview.zoom_in') as string} onClick={handleZoomIn}>
                <Plus size={20} strokeWidth={1.5} />
              </button>
              <span className="text-sm font-medium w-16 text-center select-none">{Math.round(zoom * 100)}%</span>
              <button className="p-2 rounded-full hover:bg-primary-600 hover:scale-110 transition-smooth" aria-label={t('preview.zoom_out') as string} onClick={handleZoomOut}>
                <Minus size={20} strokeWidth={1.5} />
              </button>
            </div>
          </>
        )}
      </div>}
    </section>
  )
}
