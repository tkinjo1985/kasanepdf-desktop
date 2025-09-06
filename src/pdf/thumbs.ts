import type { PDFDocumentProxy } from 'pdfjs-dist'
import { thumbsGet, thumbsPut } from '../utils/idb'

export async function renderThumbnail(opts: {
  doc: PDFDocumentProxy,
  pageIndex: number, // 1-based
  rotate: 0 | 90 | 180 | 270,
  longEdgePx?: number,
  cacheKeyPrefix?: string,
  signal?: AbortSignal,
}): Promise<string> {
  const { doc, pageIndex, rotate } = opts
  const dpr = Math.min(2, Math.max(1, (globalThis as any).devicePixelRatio || 1))
  const longEdgePx = opts.longEdgePx ?? Math.min(Math.round(120 * dpr * 1.25), 320)
  // Try IDB cache
  const fid = opts.cacheKeyPrefix || (doc as any).fingerprint || 'nofp'
  const key = `${fid}:${pageIndex}:${rotate}:${longEdgePx}`
  try {
    const cached = await thumbsGet(key)
    if (cached) return cached
  } catch {}
  if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  const page = await doc.getPage(pageIndex)
  const viewport1 = page.getViewport({ scale: 1, rotation: rotate })
  const longPts = Math.max(viewport1.width, viewport1.height)
  const scale = Math.max(0.1, Math.min(4, longEdgePx / longPts))
  const viewport = page.getViewport({ scale, rotation: rotate })

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const task = page.render({ canvas, canvasContext: ctx as any, viewport })
  let onAbort: (() => void) | undefined
  if (opts.signal) {
    onAbort = () => { try { task.cancel() } catch {} }
    if (opts.signal.aborted) onAbort()
    else opts.signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    await task.promise
  } catch (e: any) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    // pdf.js cancel throws; rethrow others
    throw e
  } finally {
    if (opts.signal && onAbort) opts.signal.removeEventListener('abort', onAbort)
  }
  const url = canvas.toDataURL('image/png')
  thumbsPut(key, url).catch(() => {})
  return url
}
