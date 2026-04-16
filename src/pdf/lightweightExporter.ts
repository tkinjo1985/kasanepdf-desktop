import { PDFDocument, degrees } from 'pdf-lib'
import type { PageItem } from '../state/store'
import { saveBytes } from '../utils/saveFile'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { finalizeMetadata, hasXmpMetadata, adoptInfoFromSource } from './metadataHelpers'

export async function exportLightweightHybrid(
  currentPages: PageItem[],
  files: Record<string, { id: string; name: string; data: Uint8Array; doc?: any }>,
  opts: {
    filename?: string
    handle?: any
    clean?: boolean
    longEdgePx?: number
    quality?: number // 0.25..0.95
    mode?: 'hybrid' | 'raster_all'
    onPage?: (done: number, total: number) => void
    shouldCancel?: () => boolean
    meta?: { title?: string; author?: string; subject?: string; keywords?: string }
  }
) : Promise<{ outBytes: number; attempted: number; added: number; filename: string }> {
  const bytes = await generateLightweightPdfBytes(currentPages, files, opts)
  const fname = (opts.filename ?? 'document-edited.pdf').replace(/\.pdf$/i, '') + '.pdf'
  await saveBytes(bytes, fname, opts.handle)
  return { outBytes: bytes.byteLength, attempted: currentPages.length, added: currentPages.length, filename: fname }
}

export async function generateLightweightPdfBytes(
  currentPages: PageItem[],
  files: Record<string, { id: string; name: string; data: Uint8Array; doc?: any }>,
  opts: {
    clean?: boolean
    longEdgePx?: number
    quality?: number
    mode?: 'hybrid' | 'raster_all'
    onPage?: (done: number, total: number) => void
    shouldCancel?: () => boolean
    meta?: { title?: string; author?: string; subject?: string; keywords?: string }
  }
) {
  try { (pdfjs as any).GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs' } catch {}
  const out = await PDFDocument.create()
  out.setProducer('kasanepdf v1')
  const now = new Date()
  out.setModificationDate(now)
  // Adopt first source metadata when clean is OFF
  let firstSrc: PDFDocument | undefined
  let firstHasXmp = false
  try {
    const firstFid = currentPages[0]?.srcFileId
    if (firstFid && files[firstFid]) {
      firstSrc = await PDFDocument.load(files[firstFid].data, { updateMetadata: false })
      // @ts-ignore
      const cd = (firstSrc as any).getCreationDate?.()
      if (cd instanceof Date && !isNaN(cd.getTime())) out.setCreationDate(cd)
      firstHasXmp = hasXmpMetadata(firstSrc)
      if (!opts.clean) adoptInfoFromSource(out, firstSrc)
    }
  } catch {}
  const cache = new Map<string, PDFDocument>()
  const total = currentPages.length
  const longEdge = Math.max(120, Math.min(4096, opts.longEdgePx ?? 1600))
  const quality = Math.max(0.25, Math.min(0.95, opts.quality ?? 0.65))
  const mode = opts.mode ?? 'hybrid'
  const pdfjsDocs = new Map<string, any>()
  for (const fid of Object.keys(files)) { const f = files[fid]; if (f.doc) pdfjsDocs.set(fid, f.doc) }
  // 第1パス: ベクター/ラスタの分類と、ベクター対象のシーケンス収集
  const isVector: boolean[] = new Array(currentPages.length).fill(false)
  const seqBySrc = new Map<string, number[]>()
  for (let i = 0; i < currentPages.length; i++) {
    if (opts.shouldCancel?.()) throw new Error('CANCELLED')
    const item = currentPages[i]
    const file = files[item.srcFileId]; if (!file) continue
    let shouldRaster = mode === 'raster_all'
    if (!shouldRaster) {
      try {
        let doc = pdfjsDocs.get(item.srcFileId)
        if (!doc) { doc = await (pdfjs as any).getDocument({ data: file.data, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true }).promise; pdfjsDocs.set(item.srcFileId, doc) }
        const p = await doc.getPage(item.pageIndex)
        const opList = await p.getOperatorList(); const OPS = (pdfjs as any).OPS
        const fn = opList.fnArray as number[]
        let imgCount = 0
        for (let j = 0; j < fn.length; j++) { const code = fn[j]; if (code === OPS.paintImageXObject || code === OPS.paintInlineImageXObject) imgCount++ }
        shouldRaster = imgCount >= 5
      } catch { shouldRaster = false }
    }
    const vector = !shouldRaster
    isVector[i] = vector
    if (vector) {
      const arr = seqBySrc.get(item.srcFileId) || []
      arr.push(item.pageIndex - 1)
      seqBySrc.set(item.srcFileId, arr)
    }
  }
  // ソースごとに一括コピー（ベクターのみ）
  const queues = new Map<string, import('pdf-lib').PDFPage[]>()
  for (const [fid, seq] of seqBySrc.entries()) {
    const f = files[fid]
    if (!f) { queues.set(fid, []); continue }
    let src = cache.get(fid)
    if (!src) { src = await PDFDocument.load(f.data, { updateMetadata: false }); cache.set(fid, src) }
    const copied = await out.copyPages(src, seq)
    queues.set(fid, copied)
  }
  // 第2パス: 出力順に追加
  for (let i = 0; i < currentPages.length; i++) {
    if (opts.shouldCancel?.()) throw new Error('CANCELLED')
    const item = currentPages[i]
    const file = files[item.srcFileId]; if (!file) continue
    if (isVector[i]) {
      const q = queues.get(item.srcFileId) || []
      const copied = q.shift()
      if (!copied) continue
      if (item.rotate) copied.setRotation(degrees(item.rotate))
      out.addPage(copied)
      opts.onPage?.(i + 1, total)
      continue
    }
    // ラスタライズ経路
    try {
      let src = cache.get(item.srcFileId)
      if (!src) { src = await PDFDocument.load(file.data, { updateMetadata: false }); cache.set(item.srcFileId, src) }
      const srcPage = src.getPage(item.pageIndex - 1)
      const srcSize = srcPage.getSize()
      let doc = pdfjsDocs.get(item.srcFileId)
      if (!doc) { doc = await (pdfjs as any).getDocument({ data: file.data, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true }).promise; pdfjsDocs.set(item.srcFileId, doc) }
      const page = await doc.getPage(item.pageIndex)
      const v1 = page.getViewport({ scale: 1, rotation: item.rotate })
      const curLong = Math.max(v1.width, v1.height)
      const scale = Math.max(0.1, Math.min(1.0, longEdge / curLong))
      const viewport = page.getViewport({ scale, rotation: item.rotate })
      const wpx = Math.max(2, Math.round(viewport.width)) & ~1
      const hpx = Math.max(2, Math.round(viewport.height)) & ~1
      const tauriEnv = !!(window as any).__TAURI_INTERNALS__ || !!(window as any).__TAURI__
      const useOff = !tauriEnv && typeof (globalThis as any).OffscreenCanvas !== 'undefined'
      let blob: Blob
      if (useOff) {
        const canvas = new (globalThis as any).OffscreenCanvas(wpx, hpx)
        const ctx = canvas.getContext('2d')!
        try { (ctx as any).fillStyle = '#ffffff'; (ctx as any).fillRect(0, 0, wpx, hpx) } catch {}
        await page.render({ canvasContext: ctx as any, viewport }).promise
        blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
      } else {
        const canvas = (globalThis as any).document?.createElement?.('canvas')
        if (!canvas) throw new Error('CANVAS_ALLOCATION_FAIL')
        canvas.width = wpx; canvas.height = hpx
        const ctx = canvas.getContext('2d')!
        try { (ctx as any).fillStyle = '#ffffff'; (ctx as any).fillRect(0, 0, wpx, hpx) } catch {}
        await page.render({ canvasContext: ctx as any, viewport }).promise
        blob = await new Promise<Blob>((resolve) => { canvas.toBlob((b: Blob|null) => resolve(b || new Blob()), 'image/jpeg', quality) })
      }
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const img = await out.embedJpg(bytes)
      let outW = srcSize.width, outH = srcSize.height
      if (item.rotate === 90 || item.rotate === 270) { outW = srcSize.height; outH = srcSize.width }
      const pageOut = out.addPage([outW, outH])
      pageOut.drawImage(img, { x: 0, y: 0, width: outW, height: outH })
    } catch (e) {
      console.error('rasterize failed; fallback to vector', e)
      try {
        let src = cache.get(item.srcFileId)
        if (!src) { src = await PDFDocument.load(file.data, { updateMetadata: false }); cache.set(item.srcFileId, src) }
        const [copied] = await out.copyPages(src, [item.pageIndex - 1])
        if (item.rotate) copied.setRotation(degrees(item.rotate))
        out.addPage(copied)
      } catch {}
    }
    opts.onPage?.(i + 1, total)
  }
  // finalize metadata per spec policy before saving
  try { finalizeMetadata(out, { clean: !!opts.clean, overrides: opts.meta, srcFirst: firstSrc, srcHadXmp: firstHasXmp, now }) } catch {}
  // Use object streams to significantly reduce file size on save
  return await out.save({ useObjectStreams: true })
}

export async function exportLightweightWithTarget(
  currentPages: PageItem[],
  files: Record<string, { id: string; name: string; data: Uint8Array; doc?: any }>,
  opts: {
    filename: string
    handle?: any
    clean?: boolean
    preset: 'mail' | 'slack'
    onPage?: (done: number, total: number) => void
    shouldCancel?: () => boolean
  }
) {
  // initial params per preset
  let L = opts.preset === 'mail' ? 1600 : 2560
  let Q = opts.preset === 'mail' ? 0.65 : 0.75
  const target = opts.preset === 'mail' ? 2 * 1024 * 1024 : 10 * 1024 * 1024
  let attempts = 0
  const maxAttempts = opts.preset === 'mail' ? 4 : 3
  let bytes: Uint8Array | null = null
  while (attempts < maxAttempts) {
    bytes = await generateLightweightPdfBytes(currentPages, files, { clean: opts.clean, longEdgePx: L, quality: Q, mode: 'hybrid', onPage: opts.onPage, shouldCancel: opts.shouldCancel })
    if (bytes.byteLength <= target) break
    attempts++
    // adjust parameters
    if (opts.preset === 'mail') {
      if (Q > 0.35) Q = Math.max(0.35, Q - 0.05)
      else L = Math.max(1200, Math.floor(L * 0.9))
    } else {
      if (Q > 0.45) Q = Math.max(0.45, Q - 0.05)
      else break
    }
  }
  if (!bytes) throw new Error('EXPORT_FAIL')
  const fname = (opts.filename || 'document-edited.pdf').replace(/\.pdf$/i, '') + '.pdf'
  await saveBytes(bytes, fname, opts.handle)
}
