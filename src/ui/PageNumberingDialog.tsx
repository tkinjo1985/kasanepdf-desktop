import { Hash } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useExport } from '../state/export'
import { useExportResult } from '../state/exportResult'
import { useToast } from '../state/toast'
import { prepareSaveHandle, saveBytes } from '../utils/saveFile'
import { buildMergedBytesBasic } from '../pdf/pro'
import { parseRanges } from '../utils/rangeParser'
import { useTrial } from '../state/trial'
import {
  addPageNumberingBytes,
  formatPageNumber,
  type PageNumberFormat,
  type PageNumberPosition,
} from '../pdf/pageNumbering'

type FilesMap = Record<string, { id: string; name: string; data: Uint8Array; pageCount?: number; doc?: any }>

const COLOR_PRESETS = [
  { label: 'Black', value: { r: 0, g: 0, b: 0 }, css: '#000000' },
  { label: 'Gray', value: { r: 0.5, g: 0.5, b: 0.5 }, css: '#808080' },
  { label: 'Red', value: { r: 1, g: 0, b: 0 }, css: '#ff0000' },
  { label: 'Blue', value: { r: 0, g: 0, b: 1 }, css: '#0000ff' },
]

const POSITIONS: PageNumberPosition[] = [
  'top-left', 'top-center', 'top-right',
  'bottom-left', 'bottom-center', 'bottom-right',
]

const FORMATS: PageNumberFormat[] = [
  'number', 'number_total', 'page_number', 'page_n_of_m', 'dash_number',
]

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const n = parseInt(hex.replace('#', ''), 16)
  return { r: ((n >> 16) & 0xff) / 255, g: ((n >> 8) & 0xff) / 255, b: (n & 0xff) / 255 }
}

function rgbToHex(c: { r: number; g: number; b: number }): string {
  const to = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0')
  return `#${to(c.r)}${to(c.g)}${to(c.b)}`
}

export function PageNumberingDialog({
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

  const [position, setPosition] = useState<PageNumberPosition>('bottom-center')
  const [startNumber, setStartNumber] = useState(1)
  const [format, setFormat] = useState<PageNumberFormat>('number')
  const [fontSize, setFontSize] = useState(12)
  const [color, setColor] = useState<{ r: number; g: number; b: number }>({ r: 0, g: 0, b: 0 })
  const [scope, setScope] = useState<'all' | 'selected' | 'skip_first' | 'custom'>('all')
  const [customRange, setCustomRange] = useState('')

  const parsedRange = useMemo(() => {
    if (scope !== 'custom' || !customRange.trim()) return null
    return parseRanges(customRange, pages.length)
  }, [scope, customRange, pages.length])

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ;(runBtnRef.current || closeBtnRef.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); useTrial.getState().clearPendingTrial(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  const previewText = useMemo(() =>
    formatPageNumber(format, startNumber, pages.length || 5),
    [format, startNumber, pages.length],
  )

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !open) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)

    // Page background
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#ffffff'
    const m = 20
    ctx.fillRect(m, m, W - m * 2, H - m * 2)

    // Draw page number at selected position
    const pageW = W - m * 2
    const pageH = H - m * 2
    const previewFontSize = Math.max(8, fontSize * Math.min(pageW / 595, pageH / 842))

    ctx.fillStyle = rgbToHex(color)
    ctx.font = `${previewFontSize}px Helvetica, Arial, sans-serif`

    const textW = ctx.measureText(previewText).width
    const [vSide, hAlign] = position.split('-') as [string, string]

    let x: number
    if (hAlign === 'left') x = m + 10
    else if (hAlign === 'center') x = m + (pageW - textW) / 2
    else x = m + pageW - 10 - textW

    let y: number
    if (vSide === 'top') y = m + 10 + previewFontSize
    else y = m + pageH - 10

    ctx.fillText(previewText, x, y)
  }, [position, format, startNumber, fontSize, color, open, previewText])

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

  async function handleRun() {
    if (!pages.length) {
      toast.error(t('pro.page_numbering.no_pages') as string)
      return
    }
    if (scope === 'custom' && (!parsedRange || !parsedRange.ok)) {
      toast.error(t('right.extract.error', { message: parsedRange && !parsedRange.ok ? (parsedRange as { message: string }).message : '' }) as string)
      return
    }

    try {
      const suggested = `${firstBaseName()}-numbered-${tsStamp(new Date())}.pdf`
      const handle = await prepareSaveHandle(suggested)

      exp.start(pages.length, t('pro.progress.page_numbering') as string)

      const merged = await buildMergedBytesBasic(pages as any, files as any)

      let pageIndices: number[] | undefined
      if (scope === 'selected') {
        pageIndices = pages
          .map((p: any, i: number) => selection.includes(p.uid) ? i : -1)
          .filter((i: number) => i >= 0)
      } else if (scope === 'skip_first') {
        pageIndices = pages.map((_: any, i: number) => i).slice(1)
      } else if (scope === 'custom' && parsedRange && parsedRange.ok) {
        pageIndices = parsedRange.pages.map(n => n - 1)
      }

      const outBytes = await addPageNumberingBytes(merged, {
        position,
        startNumber,
        format,
        fontSize,
        color,
        pageIndices,
        onPage: (done, total) => exp.onPage(done, total),
        shouldCancel: () => useExport.getState().cancel,
      })

      await saveBytes(outBytes, suggested, handle)
      exp.finish()
      showResult({
        filename: suggested,
        outBytes: outBytes.byteLength,
        attempted: pages.length,
        added: pageIndices?.length ?? pages.length,
      })
      useTrial.getState().commitPendingTrial()
      onClose()
    } catch (e) {
      console.error(e)
      toast.error(t('error.export_failed') as string)
      exp.finish()
    }
  }

  const sliderBg = (value: number, min: number, max: number) =>
    `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(168, 85, 247) ${((value - min) / (max - min)) * 100}%, rgb(55, 65, 81) ${((value - min) / (max - min)) * 100}%, rgb(55, 65, 81) 100%)`

  const canRun = pages.length > 0 && (scope !== 'custom' || (parsedRange && parsedRange.ok))

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('pro.page_numbering.dialog_title') as string}>
      <div className="card-modern border-2 border-accent-600/50 rounded-2xl p-6 w-[min(620px,95%)] max-h-[90vh] overflow-y-auto text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-5">
          <Hash size={32} strokeWidth={1.5} />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-accent-400 to-accent-600 bg-clip-text text-transparent">{t('pro.page_numbering.dialog_title')}</h2>
        </div>

        {/* Position */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-3 uppercase tracking-wide">{t('pro.page_numbering.position')}</h3>
          <div className="grid grid-cols-3 gap-2">
            {POSITIONS.map(pos => (
              <button
                key={pos}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-smooth ${position === pos ? 'btn-gradient text-white' : 'glass-light hover:bg-primary-600/60 border border-accent-700/20'}`}
                onClick={() => setPosition(pos)}
              >
                {t(`pro.page_numbering.position.${pos.replace('-', '_')}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Format & Start Number */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-3 uppercase tracking-wide">{t('pro.page_numbering.format')}</h3>

          <select
            value={format}
            onChange={e => setFormat(e.target.value as PageNumberFormat)}
            className="w-full px-3 py-2 mb-3 glass-light border border-accent-700/20 rounded-lg focus:border-primary-500 transition-smooth bg-transparent text-[#E8E0D4]"
          >
            {FORMATS.map(f => (
              <option key={f} value={f} className="bg-primary-700">{t(`pro.page_numbering.format.${f}`)}</option>
            ))}
          </select>

          <div className="text-xs text-[#E8E0D4]/60 mb-4">
            {t('pro.page_numbering.preview')}: <span className="text-primary-400 font-mono">{previewText}</span>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.page_numbering.start_number')}</label>
            <input
              type="number"
              min={1}
              value={startNumber}
              onChange={e => setStartNumber(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-20 px-3 py-1.5 glass-light border border-accent-700/20 rounded-lg focus:border-primary-500 transition-smooth text-center"
            />
          </div>
        </div>

        {/* Font Size & Color */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          {/* Font size */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.page_numbering.font_size', { value: fontSize })}</label>
              <span className="text-lg font-bold text-primary-400">{fontSize}</span>
            </div>
            <input
              type="range" min={6} max={36} value={fontSize}
              onChange={e => setFontSize(parseInt(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-primary-600"
              style={{ background: sliderBg(fontSize, 6, 36) }}
            />
          </div>

          {/* Color */}
          <div>
            <label className="text-sm text-[#E8E0D4]/80 font-medium block mb-2">{t('pro.page_numbering.color')}</label>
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
        </div>

        {/* Scope */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <label className="text-sm font-semibold text-[#E8E0D4]/80 block mb-3 uppercase tracking-wide">{t('pro.page_numbering.scope')}</label>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="pn-scope" checked={scope === 'all'} onChange={() => setScope('all')} className="accent-primary-500" />
              {t('pro.page_numbering.scope_all')}
            </label>
            <label className={`flex items-center gap-2 text-sm cursor-pointer ${selection.length === 0 ? 'opacity-50' : ''}`}>
              <input type="radio" name="pn-scope" checked={scope === 'selected'} onChange={() => setScope('selected')} disabled={selection.length === 0} className="accent-primary-500" />
              {t('pro.page_numbering.scope_selected')} {selection.length > 0 && `(${selection.length})`}
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="pn-scope" checked={scope === 'skip_first'} onChange={() => setScope('skip_first')} className="accent-primary-500" />
              {t('pro.page_numbering.scope_skip_first')}
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="pn-scope" checked={scope === 'custom'} onChange={() => setScope('custom')} className="accent-primary-500" />
              {t('pro.page_numbering.scope_custom')}
            </label>
          </div>
          {scope === 'custom' && (
            <div className="mt-3">
              <input
                type="text"
                value={customRange}
                onChange={e => setCustomRange(e.target.value)}
                placeholder={t('pro.page_numbering.custom_range_placeholder') as string}
                className="w-full px-3 py-2 glass-light border border-accent-700/20 rounded-lg focus:border-primary-500 transition-smooth"
              />
              {parsedRange && !parsedRange.ok && (
                <div className="text-xs text-red-400 mt-1">{t('right.extract.error', { message: (parsedRange as { message: string }).message })}</div>
              )}
              {parsedRange && parsedRange.ok && (
                <div className="text-xs text-green-400 mt-1">{t('right.extract.target', { count: parsedRange.pages.length, norm: parsedRange.norm })}</div>
              )}
            </div>
          )}
        </div>

        {/* Preview */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-2 uppercase tracking-wide">{t('pro.page_numbering.preview')}</h3>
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
            disabled={!canRun}
            onClick={handleRun}
          >
            <span className="flex items-center gap-2">
              <Hash size={20} strokeWidth={1.5} />
              {t('pro.page_numbering.run')}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
