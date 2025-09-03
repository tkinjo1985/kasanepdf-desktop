import type { PDFDocumentProxy } from 'pdfjs-dist'
import { thumbsGet, thumbsPut } from '../utils/idb'

export async function renderThumbnail(opts: {
  doc: PDFDocumentProxy,
  pageIndex: number, // 1-based
  rotate: 0 | 90 | 180 | 270,
  longEdgePx?: number,
  cacheKeyPrefix?: string,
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
  const page = await doc.getPage(pageIndex)
  const viewport1 = page.getViewport({ scale: 1, rotation: rotate })
  const longPts = Math.max(viewport1.width, viewport1.height)
  const scale = Math.max(0.1, Math.min(4, longEdgePx / longPts))
  const viewport = page.getViewport({ scale, rotation: rotate })

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  await page.render({ canvasContext: ctx as any, viewport }).promise
  const url = canvas.toDataURL('image/png')
  thumbsPut(key, url).catch(() => {})
  return url
}
