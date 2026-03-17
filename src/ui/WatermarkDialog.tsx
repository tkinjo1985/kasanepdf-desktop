import { Droplet } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useExport } from '../state/export'
import { useExportResult } from '../state/exportResult'
import { useToast } from '../state/toast'
import { prepareSaveHandle, saveBytes } from '../utils/saveFile'
import { buildMergedBytesBasic } from '../pdf/pro'
import { addWatermarkBytes, loadWatermarkFont, needsJapaneseFont } from '../pdf/watermark'
import { useTrial } from '../state/trial'

type FilesMap = Record<string, { id: string; name: string; data: Uint8Array; pageCount?: number; doc?: any }>

const COLOR_PRESETS = [
  { label: 'Red', value: { r: 1, g: 0, b: 0 }, css: '#ff0000' },
  { label: 'Gray', value: { r: 0.5, g: 0.5, b: 0.5 }, css: '#808080' },
  { label: 'Blue', value: { r: 0, g: 0, b: 1 }, css: '#0000ff' },
  { label: 'Black', value: { r: 0, g: 0, b: 0 }, css: '#000000' },
]

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const n = parseInt(hex.replace('#', ''), 16)
  return { r: ((n >> 16) & 0xff) / 255, g: ((n >> 8) & 0xff) / 255, b: (n & 0xff) / 255 }
}

function rgbToHex(c: { r: number; g: number; b: number }): string {
  const to = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0')
  return `#${to(c.r)}${to(c.g)}${to(c.b)}`
}

export function WatermarkDialog({
  open,
  onClose,
  pages,
  files,
  clean,
  meta,
  selection,
}: {
  open: boolean
  onClose: () => void
  pages: any[]
  files: FilesMap
  clean: boolean
  meta: { title?: string; author?: string; subject?: string; keywords?: string }
  selection: string[]
}) {
  const { t } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const runBtnRef = useRef<HTMLButtonElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)

  const [text, setText] = useState('')
  const [fontSize, setFontSize] = useState(60)
  const [color, setColor] = useState<{ r: number; g: number; b: number }>({ r: 1, g: 0, b: 0 })
  const [opacity, setOpacity] = useState(30)
  const [angle, setAngle] = useState(-45)
  const [scope, setScope] = useState<'all' | 'selected'>('all')
  const [fontLoading, setFontLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ;(runBtnRef.current || closeBtnRef.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); useTrial.getState().clearPendingTrial(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  // Preview rendering
  const drawPreview = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || !open) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)

    // Draw page background
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#ffffff'
    const margin = 20
    ctx.fillRect(margin, margin, W - margin * 2, H - margin * 2)

    if (!text) return

    // Draw watermark preview
    const pageW = W - margin * 2
    const pageH = H - margin * 2
    const previewFontSize = fontSize * Math.min(pageW / 595, pageH / 842) // scale relative to A4
    const cx = W / 2
    const cy = H / 2

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((angle * Math.PI) / 180)
    ctx.globalAlpha = opacity / 100
    ctx.fillStyle = rgbToHex(color)
    ctx.font = `${previewFontSize}px "Noto Sans JP", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }, [text, fontSize, color, opacity, angle, open])

  useEffect(() => {
    const timer = setTimeout(drawPreview, 50)
    return () => clearTimeout(timer)
  }, [drawPreview])

  if (!open) return null

  function firstBaseName() {
    const fid = pages[0]?.srcFileId
    const name = (fid && files[fid]?.name) || 'document.pdf'
    return name.replace(/\.pdf$/i, '')
  }
  function tsStamp(d: Date) {
    const p = (n: number, w = 2) => String(n).padStart(w, '0')
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
  }

  const presets = [
    { key: 'confidential_ja', label: t('pro.watermark.preset.confidential_ja') },
    { key: 'draft', label: t('pro.watermark.preset.draft') },
    { key: 'confidential', label: t('pro.watermark.preset.confidential') },
    { key: 'sample', label: t('pro.watermark.preset.sample') },
  ]

  async function handleRun() {
    if (!pages.length || !text.trim()) {
      toast.error(t('pro.watermark.no_text') as string)
      return
    }
    try {
      const suggested = `${firstBaseName()}-watermarked-${tsStamp(new Date())}.pdf`
      const handle = await prepareSaveHandle(suggested)

      // Load Japanese font if needed
      let fontBytes: Uint8Array | undefined
      if (needsJapaneseFont(text)) {
        setFontLoading(true)
        try {
          fontBytes = await loadWatermarkFont()
        } catch {
          toast.error(t('pro.watermark.font_load_error') as string)
          setFontLoading(false)
          return
        }
        setFontLoading(false)
      }

      exp.start(pages.length, t('pro.progress.watermark') as string)

      const merged = await buildMergedBytesBasic(pages as any, files as any)

      const selectedIndices = scope === 'selected'
        ? pages.map((p: any, i: number) => selection.includes(p.uid) ? i : -1).filter((i: number) => i >= 0)
        : undefined

      const outBytes = await addWatermarkBytes(merged, {
        text: text.trim(),
        fontSize,
        color,
        opacity: opacity / 100,
        angle,
        pageIndices: selectedIndices,
        fontBytes,
        onPage: (done, total) => exp.onPage(done, total),
        shouldCancel: () => useExport.getState().cancel,
      })

      await saveBytes(outBytes, suggested, handle)
      exp.finish()
      showResult({
        filename: suggested,
        outBytes: outBytes.byteLength,
        attempted: pages.length,
        added: pages.length,
      })
      useTrial.getState().commitPendingTrial()
      onClose()
    } catch (e) {
      console.error(e)
      toast.error(t('error.export_failed') as string)
      exp.finish()
    }
  }

  const opacityPct = opacity
  const sliderBg = (value: number, max: number) =>
    `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(168, 85, 247) ${(value / max) * 100}%, rgb(55, 65, 81) ${(value / max) * 100}%, rgb(55, 65, 81) 100%)`

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('pro.watermark.dialog_title') as string}>
      <div className="card-modern border-2 border-accent-600/50 rounded-2xl p-6 w-[min(620px,95%)] max-h-[90vh] overflow-y-auto text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-5">
          <Droplet size={32} strokeWidth={1.5} />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-accent-400 to-accent-600 bg-clip-text text-transparent">{t('pro.watermark.dialog_title')}</h2>
        </div>

        {/* Presets */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-2 uppercase tracking-wide">{t('pro.watermark.presets')}</h3>
          <div className="flex flex-wrap gap-2">
            {presets.map(p => (
              <button
                key={p.key}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-smooth ${text === p.label ? 'btn-gradient text-white' : 'glass-light hover:bg-primary-600/60 border border-accent-700/20'}`}
                onClick={() => setText(p.label)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Settings */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-3 uppercase tracking-wide">{t('pro.watermark.text_label')}</h3>

          <input
            type="text"
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={t('pro.watermark.text_placeholder') as string}
            className="w-full px-3 py-2 mb-4 glass-light border border-accent-700/20 rounded-lg focus:border-primary-500 transition-smooth"
          />

          {/* Font size */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.watermark.font_size', { value: fontSize })}</label>
              <span className="text-lg font-bold text-primary-400">{fontSize}</span>
            </div>
            <input
              type="range" min={12} max={200} value={fontSize}
              onChange={e => setFontSize(parseInt(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-primary-600"
              style={{ background: sliderBg(fontSize, 200) }}
            />
          </div>

          {/* Color */}
          <div className="mb-4">
            <label className="text-sm text-[#E8E0D4]/80 font-medium block mb-2">{t('pro.watermark.color')}</label>
            <div className="flex items-center gap-2">
              {COLOR_PRESETS.map(cp => (
                <button
                  key={cp.css}
                  className={`w-8 h-8 rounded-full border-2 transition-smooth ${rgbToHex(color) === cp.css ? 'border-white scale-110' : 'border-accent-700/20 hover:border-[#E8E0D4]/60'}`}
                  style={{ backgroundColor: cp.css }}
                  onClick={() => setColor(cp.value)}
                  title={cp.label}
                />
              ))}
              <input
                type="color"
                value={rgbToHex(color)}
                onChange={e => setColor(hexToRgb(e.target.value))}
                className="w-8 h-8 rounded cursor-pointer border border-accent-700/20"
              />
            </div>
          </div>

          {/* Opacity */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.watermark.opacity', { value: opacityPct })}</label>
              <span className="text-lg font-bold text-primary-400">{opacityPct}%</span>
            </div>
            <input
              type="range" min={1} max={100} value={opacity}
              onChange={e => setOpacity(parseInt(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-primary-600"
              style={{ background: sliderBg(opacity, 100) }}
            />
          </div>

          {/* Angle */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.watermark.angle', { value: angle })}</label>
              <span className="text-lg font-bold text-primary-400">{angle}°</span>
            </div>
            <input
              type="range" min={-90} max={90} value={angle}
              onChange={e => setAngle(parseInt(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-primary-600"
              style={{ background: sliderBg(angle + 90, 180) }}
            />
          </div>

          {/* Scope */}
          <div>
            <label className="text-sm text-[#E8E0D4]/80 font-medium block mb-2">{t('pro.watermark.scope')}</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="radio" name="wm-scope" checked={scope === 'all'} onChange={() => setScope('all')} className="accent-primary-500" />
                {t('pro.watermark.scope_all')}
              </label>
              <label className={`flex items-center gap-2 text-sm cursor-pointer ${selection.length === 0 ? 'opacity-50' : ''}`}>
                <input type="radio" name="wm-scope" checked={scope === 'selected'} onChange={() => setScope('selected')} disabled={selection.length === 0} className="accent-primary-500" />
                {t('pro.watermark.scope_selected')} {selection.length > 0 && `(${selection.length})`}
              </label>
            </div>
          </div>
        </div>

        {/* Preview */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-2 uppercase tracking-wide">{t('pro.watermark.preview')}</h3>
          <div className="flex justify-center">
            <canvas ref={canvasRef} width={300} height={424} className="rounded-lg border border-accent-700/20" />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-center gap-3">
          <button ref={closeBtnRef} className="px-5 py-2 rounded-lg glass-light hover:bg-primary-600/60 transition-smooth text-sm font-medium" onClick={() => { useTrial.getState().clearPendingTrial(); onClose() }}>
            {t('overlay.close')}
          </button>
          <button
            ref={runBtnRef}
            className="px-5 py-2 rounded-lg btn-gradient text-white font-semibold shadow-lg hover:scale-105 transition-smooth disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            disabled={!text.trim() || !pages.length || fontLoading}
            onClick={handleRun}
          >
            <span className="flex items-center gap-2">
              <Droplet size={20} strokeWidth={1.5} />
              {fontLoading ? t('pro.watermark.loading_font') : t('pro.watermark.run')}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
