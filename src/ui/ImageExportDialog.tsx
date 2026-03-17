import { Camera } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useExport } from '../state/export'
import { useExportResult } from '../state/exportResult'
import { useToast } from '../state/toast'
import { saveBlob } from '../utils/saveFile'
import { parseRanges } from '../utils/rangeParser'
import { exportPagesToImages, type ImageExportFormat } from '../pdf/imageExport'
import { useTrial } from '../state/trial'
import { zipSync } from 'fflate'

type FilesMap = Record<string, { id: string; name: string; data: Uint8Array; pageCount?: number; doc?: any }>

const DPI_PRESETS = [72, 150, 300] as const

export function ImageExportDialog({
  open,
  onClose,
  pages,
  files,
  selection,
}: {
  open: boolean
  onClose: () => void
  pages: any[]
  files: FilesMap
  selection: string[]
}) {
  const { t } = useTranslation('common')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const runBtnRef = useRef<HTMLButtonElement>(null)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)

  const [format, setFormat] = useState<ImageExportFormat>('png')
  const [jpegQuality, setJpegQuality] = useState(90)
  const [dpi, setDpi] = useState(150)
  const [customDpi, setCustomDpi] = useState(150)
  const [isCustomDpi, setIsCustomDpi] = useState(false)
  const [scope, setScope] = useState<'all' | 'selected' | 'custom'>('all')
  const [customRange, setCustomRange] = useState('')

  const activeDpi = isCustomDpi ? customDpi : dpi

  const parsedRange = useMemo(() => {
    if (scope !== 'custom' || !customRange.trim()) return null
    return parseRanges(customRange, pages.length)
  }, [scope, customRange, pages.length])

  // Estimate pixel dimensions for the first page
  const estimatedSize = useMemo(() => {
    if (!pages.length) return null
    // A4 default: 595 x 842 points
    const w = Math.round(595 * activeDpi / 72)
    const h = Math.round(842 * activeDpi / 72)
    return { width: w, height: h }
  }, [activeDpi, pages.length])

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ;(runBtnRef.current || closeBtnRef.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); useTrial.getState().clearPendingTrial(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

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

  function getTargetPageIndices(): number[] | undefined {
    if (scope === 'selected') {
      return pages
        .map((p: any, i: number) => selection.includes(p.uid) ? i : -1)
        .filter((i: number) => i >= 0)
    }
    if (scope === 'custom' && parsedRange && parsedRange.ok) {
      return parsedRange.pages.map(n => n - 1)
    }
    return undefined // all pages
  }

  function getTargetCount(): number {
    const indices = getTargetPageIndices()
    return indices ? indices.length : pages.length
  }

  async function handleRun() {
    if (!pages.length) {
      toast.error(t('pro.image_export.no_pages') as string)
      return
    }
    if (scope === 'custom' && (!parsedRange || !parsedRange.ok)) {
      toast.error(t('right.extract.error', { message: parsedRange && !parsedRange.ok ? (parsedRange as { message: string }).message : '' }) as string)
      return
    }

    const pageIndices = getTargetPageIndices()
    const targetCount = pageIndices ? pageIndices.length : pages.length

    try {
      exp.start(targetCount, t('pro.progress.image_export') as string)

      const results = await exportPagesToImages({
        pages: pages as any,
        files: files as any,
        format,
        dpi: activeDpi,
        jpegQuality: jpegQuality / 100,
        pageIndices,
        onPage: (done, total) => exp.onPage(done, total),
        shouldCancel: () => useExport.getState().cancel,
      })

      if (results.length === 0) {
        exp.finish()
        toast.error(t('pro.image_export.no_pages') as string)
        return
      }

      const baseName = firstBaseName()
      const stamp = tsStamp(new Date())

      if (results.length === 1) {
        const { filename, blob } = results[0]
        const ext = format === 'jpeg' ? 'jpg' : 'png'
        const saveName = `${baseName}-${stamp}.${ext}`
        const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png'
        await saveBlob(blob, saveName, { [mimeType]: [`.${ext}`] })
        exp.finish()
        showResult({
          filename: saveName,
          outBytes: blob.size,
          attempted: targetCount,
          added: results.length,
        })
      } else {
        // ZIP multiple images
        const zipData: Record<string, Uint8Array> = {}
        for (const r of results) {
          zipData[r.filename] = new Uint8Array(await r.blob.arrayBuffer())
        }
        const zipped = zipSync(zipData)
        const zipBlob = new Blob([zipped as Uint8Array<ArrayBuffer>], { type: 'application/zip' })
        const zipName = `${baseName}-images-${stamp}.zip`
        await saveBlob(zipBlob, zipName, { 'application/zip': ['.zip'] })
        exp.finish()
        showResult({
          filename: zipName,
          outBytes: zipBlob.size,
          attempted: targetCount,
          added: results.length,
        })
      }

      useTrial.getState().commitPendingTrial()
      onClose()
    } catch (e: any) {
      if (e?.code === 'USER_CANCELLED' || e?.code === 'CANCELLED') {
        exp.finish()
        return
      }
      console.error(e)
      toast.error(t('error.export_failed') as string)
      exp.finish()
    }
  }

  const sliderBg = (value: number, min: number, max: number) =>
    `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(168, 85, 247) ${((value - min) / (max - min)) * 100}%, rgb(55, 65, 81) ${((value - min) / (max - min)) * 100}%, rgb(55, 65, 81) 100%)`

  const canRun = pages.length > 0 && (scope !== 'custom' || (parsedRange && parsedRange.ok))

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" role="dialog" aria-modal="true" aria-label={t('pro.image_export.dialog_title') as string}>
      <div className="card-modern border-2 border-accent-600/50 rounded-2xl p-6 w-[min(580px,95%)] max-h-[90vh] overflow-y-auto text-[#E8E0D4] shadow-2xl animate-scale-in">
        <div className="flex items-center gap-3 mb-5">
          <Camera size={32} strokeWidth={1.5} />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-accent-400 to-accent-600 bg-clip-text text-transparent">{t('pro.image_export.dialog_title')}</h2>
        </div>

        {/* Format */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-3 uppercase tracking-wide">{t('pro.image_export.format')}</h3>
          <div className="flex gap-3">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="img-format" checked={format === 'png'} onChange={() => setFormat('png')} className="accent-primary-500" />
              {t('pro.image_export.format_png')}
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="img-format" checked={format === 'jpeg'} onChange={() => setFormat('jpeg')} className="accent-primary-500" />
              {t('pro.image_export.format_jpeg')}
            </label>
          </div>

          {format === 'jpeg' && (
            <div className="mt-4">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm text-[#E8E0D4]/80 font-medium">{t('pro.image_export.quality', { value: jpegQuality })}</label>
                <span className="text-lg font-bold text-primary-400">{jpegQuality}</span>
              </div>
              <input
                type="range" min={10} max={100} value={jpegQuality}
                onChange={e => setJpegQuality(parseInt(e.target.value))}
                className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-primary-600"
                style={{ background: sliderBg(jpegQuality, 10, 100) }}
              />
            </div>
          )}
        </div>

        {/* Resolution */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <h3 className="text-sm font-semibold text-[#E8E0D4]/80 mb-3 uppercase tracking-wide">{t('pro.image_export.resolution')}</h3>
          <div className="grid grid-cols-2 gap-2 mb-3">
            {DPI_PRESETS.map(d => (
              <button
                key={d}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-smooth ${!isCustomDpi && dpi === d ? 'btn-gradient text-white' : 'glass-light hover:bg-primary-600/60 border border-accent-700/20'}`}
                onClick={() => { setDpi(d); setIsCustomDpi(false) }}
              >
                {t(`pro.image_export.resolution_${d === 72 ? 'screen' : d === 150 ? 'standard' : 'print'}`)}
              </button>
            ))}
            <button
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-smooth ${isCustomDpi ? 'btn-gradient text-white' : 'glass-light hover:bg-primary-600/60 border border-accent-700/20'}`}
              onClick={() => setIsCustomDpi(true)}
            >
              {t('pro.image_export.resolution_custom')}
            </button>
          </div>
          {isCustomDpi && (
            <div className="flex items-center gap-3">
              <label className="text-sm text-[#E8E0D4]/80 font-medium">DPI:</label>
              <input
                type="number"
                min={36}
                max={600}
                value={customDpi}
                onChange={e => setCustomDpi(Math.max(36, Math.min(600, parseInt(e.target.value) || 36)))}
                className="w-24 px-3 py-1.5 glass-light border border-accent-700/20 rounded-lg focus:border-primary-500 transition-smooth text-center"
              />
            </div>
          )}
          {estimatedSize && (
            <div className="text-xs text-[#E8E0D4]/60 mt-2">
              {t('pro.image_export.estimated_size', { width: estimatedSize.width, height: estimatedSize.height })}
            </div>
          )}
        </div>

        {/* Scope */}
        <div className="glass-light p-4 rounded-xl mb-4 border border-accent-700/20">
          <label className="text-sm font-semibold text-[#E8E0D4]/80 block mb-3 uppercase tracking-wide">{t('pro.image_export.scope')}</label>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="img-scope" checked={scope === 'all'} onChange={() => setScope('all')} className="accent-primary-500" />
              {t('pro.image_export.scope_all')} ({pages.length})
            </label>
            <label className={`flex items-center gap-2 text-sm cursor-pointer ${selection.length === 0 ? 'opacity-50' : ''}`}>
              <input type="radio" name="img-scope" checked={scope === 'selected'} onChange={() => setScope('selected')} disabled={selection.length === 0} className="accent-primary-500" />
              {t('pro.image_export.scope_selected')} {selection.length > 0 && `(${selection.length})`}
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" name="img-scope" checked={scope === 'custom'} onChange={() => setScope('custom')} className="accent-primary-500" />
              {t('pro.image_export.scope_custom')}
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

        {/* Info */}
        <div className="text-xs text-[#E8E0D4]/60 mb-4 text-center">
          {getTargetCount() > 1
            ? t('pro.image_export.zip_hint', { count: getTargetCount() })
            : t('pro.image_export.single_hint')}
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
              <Camera size={20} strokeWidth={1.5} />
              {t('pro.image_export.run')}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
