import { PDFDocument, degrees, PDFName, PDFDict, PDFArray, PDFString, PDFNumber, PDFRef, PDFHexString } from 'pdf-lib'
import type { PageItem } from '../state/store'
import { saveBytes } from '../utils/saveFile'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

export async function exportExtracted(
  currentPages: PageItem[],
  indices1based: number[],
  files: Record<string, { id: string; name: string; data: Uint8Array }>,
  opts?: { filename?: string, handle?: any, clean?: boolean, meta?: { title?: string; author?: string; subject?: string; keywords?: string }, onPage?: (done: number, total: number) => void, shouldCancel?: () => boolean }
) : Promise<{ outBytes: number; attempted: number; added: number; filename: string }> {
  const out = await PDFDocument.create()
  out.setProducer('kasanepdf v1')
  const now = new Date()
  out.setModificationDate(now)
  // try to preserve CreationDate from first source page and adopt Info/XMP policy later
  let firstSrc: PDFDocument | undefined
  let firstHasXmp = false
  try {
    const firstIdx = indices1based[0]
    if (firstIdx) {
      const fid = currentPages[firstIdx - 1]?.srcFileId
      const f = fid ? files[fid] : undefined
      if (f) {
        const src0 = await PDFDocument.load(f.data, { updateMetadata: false })
        firstSrc = src0
        // @ts-ignore
        const cd = (src0 as any).getCreationDate?.()
        if (cd instanceof Date && !isNaN(cd.getTime())) out.setCreationDate(cd)
        firstHasXmp = hasXmpMetadata(src0)
        if (!opts?.clean) adoptInfoFromSource(out, src0)
      }
    }
  } catch {}

  // finalize metadata per spec (clean ON/OFF, Info/XMP sync, UTC)
  try { finalizeMetadata(out, { clean: !!opts?.clean, overrides: opts?.meta, srcFirst: firstSrc, srcHadXmp: firstHasXmp, now }) } catch {}

  // cache src docs by fileId (pdf-lib docs)
  const cache = new Map<string, PDFDocument>()
  // ビルド: ソースごとのページシーケンス（出力順に並べる）
  const seqBySrc = new Map<string, number[]>() // 0-based indices in source
  const fidsInOrder: string[] = []
  const validIndices: number[] = []
  const within = (n: number, min: number, max: number) => n >= min && n <= max
  for (const idx of indices1based) {
    if (!within(idx, 1, currentPages.length)) continue
    const item = currentPages[idx - 1]
    if (!item) continue
    fidsInOrder.push(item.srcFileId)
    validIndices.push(idx)
    const arr = seqBySrc.get(item.srcFileId) || []
    arr.push(item.pageIndex - 1)
    seqBySrc.set(item.srcFileId, arr)
  }
  // ソースごとに一括コピーしてキュー化
  const queues = new Map<string, import('pdf-lib').PDFPage[]>()
  for (const [fid, seq] of seqBySrc.entries()) {
    const f = files[fid]
    if (!f) { queues.set(fid, []); continue }
    let src = cache.get(fid)
    if (!src) { src = await PDFDocument.load(f.data, { updateMetadata: false }); cache.set(fid, src) }
    const copied = await out.copyPages(src, seq)
    queues.set(fid, copied)
  }
  // 出力順にページ追加
  let added = 0
  const total = validIndices.length
  for (let i = 0; i < validIndices.length; i++) {
    if (opts?.shouldCancel?.()) throw new Error('CANCELLED')
    const idx1 = validIndices[i]
    const item = currentPages[idx1 - 1]
    if (!item) continue
    try {
      const q = queues.get(item.srcFileId) || []
      const copied = q.shift()
      if (!copied) continue
      if (item.rotate) copied.setRotation(degrees(item.rotate))
      out.addPage(copied)
      added++
      opts?.onPage?.(i + 1, total)
    } catch (e) {
      console.error('export: failed page', { idx: idx1, error: e })
    }
  }
  if (added === 0) throw new Error('No pages exported')
  // ページ追加後に改めてメタデータを整える（ページ側/Metadataの混入対策）
  try { finalizeMetadata(out, { clean: !!opts?.clean, overrides: opts?.meta, srcFirst: firstSrc, srcHadXmp: firstHasXmp, now }) } catch {}
  // Use object streams to significantly reduce file size on save
  const bytes = await out.save({ useObjectStreams: true })
  const fname = (opts?.filename ?? 'document-edited.pdf').replace(/\.pdf$/i, '') + '.pdf'
  await saveBytes(bytes, fname, opts?.handle)
  return { outBytes: bytes.byteLength, attempted: total, added, filename: fname }
}

export async function exportAllPages(
  currentPages: PageItem[],
  files: Record<string, { id: string; name: string; data: Uint8Array }>,
  opts?: { filename?: string, handle?: any, clean?: boolean, meta?: { title?: string; author?: string; subject?: string; keywords?: string }, onPage?: (done: number, total: number) => void, shouldCancel?: () => boolean }
) : Promise<{ outBytes: number; attempted: number; added: number; filename: string }> {
  const out = await PDFDocument.create()
  // Metadata (Producer and dates)
  out.setProducer('kasanepdf v1')
  const now = new Date()
  out.setModificationDate(now)
  // If we can read CreationDate from the first source, preserve it
  const firstFid = currentPages[0]?.srcFileId
  let firstSrcDoc: PDFDocument | undefined
  let firstHasXmp = false
  if (firstFid && files[firstFid]) {
    try {
      const firstDoc = await PDFDocument.load(files[firstFid].data, { updateMetadata: false })
      firstSrcDoc = firstDoc
      // @ts-ignore - getCreationDate may exist
      const cd = (firstDoc as any).getCreationDate?.()
      if (cd instanceof Date && !isNaN(cd.getTime())) out.setCreationDate(cd)
      firstHasXmp = hasXmpMetadata(firstDoc)
      if (!opts?.clean) adoptInfoFromSource(out, firstDoc)
    } catch {}
  }
  // finalize metadata per spec (clean ON/OFF, Info/XMP sync, UTC)
  try { finalizeMetadata(out, { clean: !!opts?.clean, overrides: opts?.meta, srcFirst: firstSrcDoc, srcHadXmp: firstHasXmp, now }) } catch {}

  const cache = new Map<string, PDFDocument>()
  const srcCache = cache
  const pageRefMap = new Map<string, PDFRef>()
  const outPageMeta: { fid: string; idx: number; ref: PDFRef }[] = []
  // ソースごとに出力順でのページシーケンスを構築
  const seqBySrc = new Map<string, number[]>()
  for (let i = 0; i < currentPages.length; i++) {
    const item = currentPages[i]
    const arr = seqBySrc.get(item.srcFileId) || []
    arr.push(item.pageIndex - 1)
    seqBySrc.set(item.srcFileId, arr)
  }
  // 一括コピーしてキュー化
  const queues = new Map<string, import('pdf-lib').PDFPage[]>()
  for (const [fid, seq] of seqBySrc.entries()) {
    const f = files[fid]
    if (!f) { queues.set(fid, []); continue }
    let src = cache.get(fid)
    if (!src) { src = await PDFDocument.load(f.data, { updateMetadata: false }); cache.set(fid, src) }
    const copied = await out.copyPages(src, seq)
    queues.set(fid, copied)
  }
  // 出力順に追加しつつマッピングを記録
  let added = 0
  const total = currentPages.length
  for (let i = 0; i < currentPages.length; i++) {
    if (opts?.shouldCancel?.()) throw new Error('CANCELLED')
    const item = currentPages[i]
    try {
      const q = queues.get(item.srcFileId) || []
      const copied = q.shift()
      if (!copied) continue
      if (item.rotate) copied.setRotation(degrees(item.rotate))
      out.addPage(copied)
      added++
      // record mapping for named destination remap later
      try {
        const ref: any = (copied as any).ref
        if (ref) {
          pageRefMap.set(`${item.srcFileId}:${item.pageIndex}`, ref)
          outPageMeta.push({ fid: item.srcFileId, idx: item.pageIndex, ref })
        }
        const src = cache.get(item.srcFileId)
        if (src) srcCache.set(item.srcFileId, src)
      } catch {}
      opts?.onPage?.(i + 1, total)
    } catch (e) {
      console.error('export-all: failed page', { uid: item.uid, error: e })
    }
  }
  if (added === 0) throw new Error('No pages exported')

  // Attempt to merge Named Destinations (simple /Names array only), with prefix f{index}:
  try {
    mergeNamedDestinations(out, srcCache, files, pageRefMap)
  } catch (e) {
    console.warn('named dest merge skipped:', (e as any)?.message)
  }

  // Remap link annotations (/A /S /GoTo) and /Dest arrays to new page refs and prefixed names
  try {
    remapPageAnnotations(out, outPageMeta, srcCache, files, pageRefMap)
  } catch (e) {
    console.warn('annotation remap skipped:', (e as any)?.message)
  }

  // Merge Outlines (bookmarks): group under each source filename
  try {
    mergeOutlines(out, srcCache, files, pageRefMap)
  } catch (e) {
    console.warn('outlines merge skipped:', (e as any)?.message)
  }

  // Merge AcroForm: NeedAppearances=true, field name prefix by file index, collect top fields
  try {
    mergeAcroForm(out, outPageMeta, files)
  } catch (e) {
    console.warn('acroform merge skipped:', (e as any)?.message)
  }

  // Merge EmbeddedFiles: keep names, rename duplicates with (2),(3)...
  try {
    mergeEmbeddedFiles(out, srcCache)
  } catch (e) {
    console.warn('embedded files merge skipped:', (e as any)?.message)
  }

  // ページや統合処理後にも最終的なメタデータ整形を実行（ページ側/Metadataの混入対策）
  try { finalizeMetadata(out, { clean: !!opts?.clean, overrides: opts?.meta, srcFirst: firstSrcDoc, srcHadXmp: firstHasXmp, now }) } catch {}

  // Use object streams to significantly reduce file size on save
  const bytes = await out.save({ useObjectStreams: true })
  const fname = (opts?.filename ?? 'document-edited.pdf').replace(/\.pdf$/i, '') + '.pdf'
  await saveBytes(bytes, fname, opts?.handle)
  return { outBytes: bytes.byteLength, attempted: total, added, filename: fname }
}

// Helpers for Named Destinations merge
const refKey = (ref: any) => `${ref?.objectNumber || ref?.objNum || 'x'}:${ref?.generationNumber || ref?.gen || 0}`

function mergeNamedDestinations(
  out: PDFDocument,
  srcDocs: Map<string, PDFDocument>,
  files: Record<string, { id: string; name: string; data: Uint8Array }>,
  pageRefMap: Map<string, PDFRef>,
) {
  const ctx = out.context
  const namesPairs: any[] = []
  // Determine file order index for prefix
  const fileIds = Array.from(new Set(Object.keys(files)))
  const fileIndex: Record<string, number> = {}
  fileIds.forEach((id, i) => { fileIndex[id] = i + 1 })

  for (const [fid, src] of srcDocs.entries()) {
    const srcCtx = src.context
  // @ts-ignore
    const rootRef = srcCtx.trailer.get(PDFName.of('Root')) as any
    if (!rootRef) continue
    const catalog = srcCtx.lookup(rootRef, PDFDict) as PDFDict
    if (!catalog) continue
    const namesRef = catalog.get(PDFName.of('Names')) as any
    if (!namesRef) continue
    const namesDict = srcCtx.lookup(namesRef, PDFDict) as PDFDict
    if (!namesDict) continue
    const destsRef = namesDict.get(PDFName.of('Dests')) as any
    if (!destsRef) continue
    const destsDict = srcCtx.lookup(destsRef, PDFDict) as PDFDict
    if (!destsDict) continue

    // Build ref->pageIndex map for this src
    const refToIndex = new Map<string, number>()
    src.getPages().forEach((p, idx) => {
      const r: any = (p as any).ref
      if (r) refToIndex.set(refKey(r), idx + 1)
    })

    // Flatten NameTree (supports Names and Kids)
    const flatPairs = flattenNameTree(srcCtx, destsDict)
    for (const [keyStr, valObj] of flatPairs) {
      const destArray = srcCtx.lookup(valObj, PDFArray) as PDFArray
      if (!destArray || destArray.size() < 1) continue
      const first = destArray.get(0) as any
      const firstRef = srcCtx.lookup(first) as any
      const idx = refToIndex.get(refKey(firstRef))
      if (!idx) continue
      const outPageRef = pageRefMap.get(`${fid}:${idx}`)
      if (!outPageRef) continue
      const tail = [] as any[]
      for (let j = 1; j < destArray.size(); j++) {
        const el: any = destArray.get(j)
        const looked = srcCtx.lookup(el)
        if ((looked as any).name) tail.push(PDFName.of((looked as any).name))
        else if ((looked as any).asNumber) tail.push(PDFNumber.of((looked as any).asNumber()))
        else if ((looked as any).decodeText) tail.push(PDFString.of((looked as any).decodeText()))
        else if (typeof looked === 'number') tail.push(PDFNumber.of(looked))
      }
      const destArrOut = ctx.obj([outPageRef, ...tail])
      const newName = `f${fileIndex[fid] || 0}:${keyStr}`
      namesPairs.push([PDFString.of(newName), destArrOut])
    }
  }

  if (namesPairs.length > 0) {
    // Flatten to alternating array
    const flat: any[] = []
    for (const [k, v] of namesPairs) { flat.push(k, v) }
    // Optionally sort by key string
    // Build Dests dict
    const destsOut = ctx.obj({ Names: ctx.obj(flat) }) as any
    // Ensure catalog.Names exists
  // @ts-ignore
    const outRoot = ctx.trailer.get(PDFName.of('Root')) as any
    const outCatalog = ctx.lookup(outRoot, PDFDict) as PDFDict
    let outNames = outCatalog.get(PDFName.of('Names')) as any
    if (!outNames) {
      outNames = ctx.obj({})
      outCatalog.set(PDFName.of('Names'), outNames)
    }
    const outNamesDict = ctx.lookup(outNames, PDFDict) as PDFDict
    outNamesDict.set(PDFName.of('Dests'), destsOut)
  }
}

function flattenNameTree(srcCtx: any, dictOrRef: any): Array<[string, any]> {
  const dict = dictOrRef instanceof PDFDict ? dictOrRef : srcCtx.lookup(dictOrRef, PDFDict)
  const out: Array<[string, any]> = []
  if (!dict) return out
  const namesRef = dict.get(PDFName.of('Names')) as any
  if (namesRef) {
    const arr = srcCtx.lookup(namesRef, PDFArray) as PDFArray
    if (arr) {
      for (let i = 0; i < arr.size(); i += 2) {
        const k: any = arr.get(i)
        const v: any = arr.get(i + 1)
        let keyStr = ''
        if (k?.asString) keyStr = k.asString()
        else if (k?.decodeText) keyStr = k.decodeText()
        if (keyStr) out.push([keyStr, v])
      }
    }
  }
  const kidsRef = dict.get(PDFName.of('Kids')) as any
  if (kidsRef) {
    const kids = srcCtx.lookup(kidsRef, PDFArray) as PDFArray
    if (kids) {
      for (let i = 0; i < kids.size(); i++) {
        const kid = kids.get(i)
        out.push(...flattenNameTree(srcCtx, kid))
      }
    }
  }
  return out
}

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
      const useOff = typeof (globalThis as any).OffscreenCanvas !== 'undefined'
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

export function applyMetaOverrides(out: PDFDocument, meta?: { title?: string; author?: string; subject?: string; keywords?: string }) {
  if (!meta) return
  const trim = (s?: string) => (s ?? '').trim()
  const title = trim(meta.title)
  const author = trim(meta.author)
  const subject = trim(meta.subject)
  const keywords = trim(meta.keywords)
  // Prefer explicit Info dictionary writes with UTF-16BE+BOM for non-ASCII
  try {
    const ctx: any = (out as any).context
    const trailer = ctx.trailer
    if (trailer) {
      let infoRef = trailer.get(PDFName.of('Info'))
      if (!infoRef) { const infoDict = ctx.obj({}); infoRef = (infoDict as any).ref; trailer.set(PDFName.of('Info'), infoRef) }
      const info = ctx.lookup(infoRef, PDFDict) as any
      const setField = (key: string, val: string) => {
        if (!val) return
        const ascii = /^[\x00-\x7F]*$/.test(val)
        const obj = ascii ? PDFString.of(val) : PDFHexString.fromText(val)
        info.set(PDFName.of(key), obj)
      }
      setField('Title', title)
      setField('Author', author)
      setField('Subject', subject)
      if (keywords) setField('Keywords', keywords)
      return
    }
  } catch {
    // fall through to pdf-lib helpers
  }
  if (title) (out as any).setTitle?.(title)
  if (author) (out as any).setAuthor?.(author)
  if (subject) (out as any).setSubject?.(subject)
  if (keywords) {
    const arr = keywords.split(',').map(s => s.trim()).filter(Boolean)
    ;(out as any).setKeywords?.(arr.length ? arr : [keywords])
  }
}

export function hasOverrides(meta?: { title?: string; author?: string; subject?: string; keywords?: string }): boolean {
  if (!meta) return false
  return Boolean((meta.title||'').trim() || (meta.author||'').trim() || (meta.subject||'').trim() || (meta.keywords||'').trim())
}

function formatPdfDateUTC(d: Date): string {
  const p=(n:number,w=2)=>String(n).padStart(w,'0')
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth()+1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}+00'00'`
}

function ensurePdfDateUtc(out: PDFDocument, create?: Date, modify?: Date) {
  const ctx = (out as any).context
  // @ts-ignore
  const trailer = ctx.trailer
  if (!trailer) return
  // @ts-ignore
  let infoRef = trailer.get(PDFName.of('Info')) as any
  if (!infoRef) {
    // Infoディクショナリが存在しない場合は作成
    const infoDict = ctx.obj({})
    infoRef = (infoDict as any).ref
    // @ts-ignore
    trailer.set(PDFName.of('Info'), infoRef)
  }
  const info = ctx.lookup(infoRef, PDFDict) as any
  if (create) info.set(PDFName.of('CreationDate'), PDFString.of(formatPdfDateUTC(create)))
  if (modify) info.set(PDFName.of('ModDate'), PDFString.of(formatPdfDateUTC(modify)))
}

function setMinimalXmp(out: PDFDocument, opts: { title: string; author: string; subject: string; keywords: string; producer: string; createDate: Date; modifyDate: Date }) {
  try {
    const ctx = (out as any).context
    const xmp = minimalXmpPacket({
      title: opts.title,
      author: opts.author,
      subject: opts.subject,
      keywords: opts.keywords,
      producer: opts.producer,
      createISO: opts.createDate.toISOString(),
      modifyISO: opts.modifyDate.toISOString(),
    })
    const bytes = new TextEncoder().encode(xmp)
    const stream = ctx.stream(bytes, { Type: PDFName.of('Metadata'), Subtype: PDFName.of('XML') })
    const streamRef = ctx.register(stream)
    // @ts-ignore
    const trailer = ctx.trailer
    if (!trailer) return
    // @ts-ignore
    const rootRef = trailer.get(PDFName.of('Root')) as any
    if (!rootRef) return
    const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
    if (!catalog) return
    catalog.set(PDFName.of('Metadata'), streamRef)
  } catch (e) {
    console.warn('setMinimalXmp failed:', e)
  }
}

function minimalXmpPacket(o: { title: string; author: string; subject: string; keywords: string; producer: string; createISO: string; modifyISO: string }): string {
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n`+
    `<x:xmpmeta xmlns:x="adobe:ns:meta/">\n`+
    ` <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">\n`+
    `  <rdf:Description rdf:about="">\n`+
    `   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(o.title)}</rdf:li></rdf:Alt></dc:title>\n`+
    `   <dc:creator><rdf:Seq>${o.author ? `<rdf:li>${escapeXml(o.author)}</rdf:li>` : ''}</rdf:Seq></dc:creator>\n`+
    `   <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(o.subject)}</rdf:li></rdf:Alt></dc:description>\n`+
    `   <pdf:Producer>${escapeXml(o.producer)}</pdf:Producer>\n`+
    `   <pdf:Keywords>${escapeXml(o.keywords)}</pdf:Keywords>\n`+
    `   <xmp:CreateDate>${o.createISO}</xmp:CreateDate>\n`+
    `   <xmp:ModifyDate>${o.modifyISO}</xmp:ModifyDate>\n`+
    `  </rdf:Description>\n`+
    ` </rdf:RDF>\n`+
    `</x:xmpmeta>\n`+
    `<?xpacket end="w"?>`
}

function escapeXml(s: string): string {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&apos;')
}

// --- Metadata helpers (spec policy) ---

function hasXmpMetadata(src: PDFDocument): boolean {
  try {
    const ctx: any = (src as any).context
    const rootRef = ctx.trailer.get(PDFName.of('Root'))
    if (!rootRef) return false
    const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
    if (!catalog) return false
    const mdRef = catalog.get(PDFName.of('Metadata'))
    return !!mdRef
  } catch {
    return false
  }
}

function removeXmp(out: PDFDocument) {
  try {
    const ctx: any = (out as any).context
    // カタログのXMPを削除
    const rootRef = ctx.trailer.get(PDFName.of('Root'))
    if (rootRef) {
      const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
      if (catalog && catalog.get(PDFName.of('Metadata'))) catalog.delete(PDFName.of('Metadata'))
    }
    // ページ辞書に付与されている/Metadataも削除（コピー時に持ち越されることがある）
    try {
      const pages = (out as any).getPages?.() || []
      for (const p of pages) {
        try {
          const pref: any = (p as any).ref
          if (!pref) continue
          const pdict = ctx.lookup(pref, PDFDict) as PDFDict
          if (pdict && pdict.get(PDFName.of('Metadata'))) pdict.delete(PDFName.of('Metadata'))
        } catch {}
      }
    } catch {}
  } catch {}
}

function adoptInfoFromSource(out: PDFDocument, src: PDFDocument) {
  try {
    const t = (src as any).getTitle?.(); if (t) (out as any).setTitle?.(t)
    const a = (src as any).getAuthor?.(); if (a) (out as any).setAuthor?.(a)
    const s = (src as any).getSubject?.(); if (s) (out as any).setSubject?.(s)
    const k = (src as any).getKeywords?.(); if (k) (out as any).setKeywords?.(k)
  } catch {}
}

export function finalizeMetadata(out: PDFDocument, p: { clean: boolean; overrides?: { title?: string; author?: string; subject?: string; keywords?: string }; srcFirst?: PDFDocument; srcHadXmp?: boolean; now: Date }) {
  const now = p.now
  // Enforce Producer and UTC ModDate
  ;(out as any).setProducer?.('kasanepdf v1')
  ensurePdfDateUtc(out, (out as any).getCreationDate?.() || undefined, now)

  const hasOv = hasOverrides(p.overrides)
  if (p.clean) {
    // Clean ON: clear Info text fields, remove XMP, then apply overrides
    try {
      const ctx: any = (out as any).context
      // @ts-ignore
      const trailer = ctx.trailer
      if (trailer) {
        let infoRef = trailer.get(PDFName.of('Info'))
        if (!infoRef) {
          // Infoディクショナリが存在しない場合は作成
          const infoDict = ctx.obj({})
          infoRef = (infoDict as any).ref
          trailer.set(PDFName.of('Info'), infoRef)
        }
        if (infoRef) {
          const info = ctx.lookup(infoRef, PDFDict) as any
          // 既存のメタデータを削除
          if (info.get(PDFName.of('Title'))) info.delete(PDFName.of('Title'))
          if (info.get(PDFName.of('Author'))) info.delete(PDFName.of('Author'))
          if (info.get(PDFName.of('Subject'))) info.delete(PDFName.of('Subject'))
          if (info.get(PDFName.of('Keywords'))) info.delete(PDFName.of('Keywords'))
        }
      }
    } catch {}
    // pdf-libの内部状態をクリアするためにsetTitle('')などを呼び出す
    ;(out as any).setTitle?.('')
    ;(out as any).setAuthor?.('')
    ;(out as any).setSubject?.('')
    ;(out as any).setKeywords?.([])
    removeXmp(out)
    if (hasOverrides(p.overrides)) {
      applyMetaOverrides(out, p.overrides)
    }
    ensurePdfDateUtc(out, undefined, now)
    return
  }

  // Clean OFF
  if (hasOv) {
    applyMetaOverrides(out, p.overrides)
    // Compatibility: always attach minimal XMP when user edited metadata
    setMinimalXmp(out, {
      title: (p.overrides?.title || (out as any).getTitle?.() || '') as any,
      author: (p.overrides?.author || (out as any).getAuthor?.() || '') as any,
      subject: (p.overrides?.subject || (out as any).getSubject?.() || '') as any,
      keywords: (p.overrides?.keywords || '') as any,
      producer: 'kasanepdf v1',
      createDate: (out as any).getCreationDate?.() || now,
      modifyDate: now,
    })
    ensurePdfDateUtc(out, undefined, now)
    return
  }

  // No overrides: adopt XMP only if source had XMP, otherwise do not create new
  if (p.srcFirst && p.srcHadXmp) {
    setMinimalXmp(out, {
      title: ((out as any).getTitle?.() || '') as any,
      author: ((out as any).getAuthor?.() || '') as any,
      subject: ((out as any).getSubject?.() || '') as any,
      keywords: '',
      producer: 'kasanepdf v1',
      createDate: (out as any).getCreationDate?.() || now,
      modifyDate: now,
    })
  } else {
    removeXmp(out)
  }
  ensurePdfDateUtc(out, undefined, now)
}

function remapPageAnnotations(
  out: PDFDocument,
  metas: { fid: string; idx: number; ref: PDFRef }[],
  srcDocs: Map<string, PDFDocument>,
  files: Record<string, { id: string; name: string; data: Uint8Array }>,
  pageRefMap: Map<string, PDFRef>,
) {
  const ctx = out.context
  const fileIds = Array.from(new Set(Object.keys(files)))
  const fileIndex: Record<string, number> = {}
  fileIds.forEach((id, i) => { fileIndex[id] = i + 1 })

  const refIndexCache = new Map<string, Map<string, number>>()
  function getRefToIndex(fid: string) {
    let m = refIndexCache.get(fid)
    if (m) return m
    const src = srcDocs.get(fid)
    m = new Map<string, number>()
    if (src) {
      src.getPages().forEach((p, idx) => {
        const r: any = (p as any).ref
        if (r) m!.set(refKey(r), idx + 1)
      })
    }
    refIndexCache.set(fid, m)
    return m
  }

  for (const meta of metas) {
    const pageDict = ctx.lookup(meta.ref, PDFDict) as PDFDict
    if (!pageDict) continue
    const annotsRef = pageDict.get(PDFName.of('Annots')) as any
    if (!annotsRef) continue
    const annots = ctx.lookup(annotsRef, PDFArray) as PDFArray
    if (!annots) continue
    for (let i = 0; i < annots.size(); i++) {
      const aRef: any = annots.get(i)
      const aDict = ctx.lookup(aRef, PDFDict) as PDFDict
      if (!aDict) continue
      const subtype = aDict.get(PDFName.of('Subtype')) as any
      const isLink = (subtype && (subtype as any).name === 'Link')
      if (!isLink) continue
      const actionRef = aDict.get(PDFName.of('A')) as any
      if (actionRef) {
        const act = ctx.lookup(actionRef, PDFDict) as PDFDict
        const s = act.get(PDFName.of('S')) as any
        if (s && (s as any).name === 'GoTo') {
          const dAny = act.get(PDFName.of('D')) as any
          const replaced = remapDestValue(dAny, ctx, srcDocs.get(meta.fid), meta.fid, fileIndex, pageRefMap, getRefToIndex(meta.fid))
          if (replaced) act.set(PDFName.of('D'), replaced)
        }
      }
      const destAny = aDict.get(PDFName.of('Dest')) as any
      if (destAny) {
        const replaced = remapDestValue(destAny, ctx, srcDocs.get(meta.fid), meta.fid, fileIndex, pageRefMap, getRefToIndex(meta.fid))
        if (replaced) aDict.set(PDFName.of('Dest'), replaced)
      }
    }
  }
}

function remapDestValue(
  dAny: any,
  ctx: any,
  src: PDFDocument | undefined,
  fid: string,
  fileIndex: Record<string, number>,
  pageRefMap: Map<string, PDFRef>,
  refToIndex: Map<string, number>,
) {
  if (!dAny) return undefined
  // Name or String: prefix with f{index}:
  if ((dAny as any).name) {
    const orig = (dAny as any).name
    return PDFName.of(`f${fileIndex[fid] || 0}:${orig}`)
  }
  if ((dAny as any).asString) {
    const orig = (dAny as any).asString()
    return PDFString.of(`f${fileIndex[fid] || 0}:${orig}`)
  }
  // Array form: replace first element page ref
  const arr = ctx.lookup(dAny, PDFArray) as PDFArray
  if (arr && arr.size && arr.size() > 0) {
    const first = arr.get(0) as any
    const looked = ctx.lookup(first) as any
    const idx = refToIndex.get(refKey(looked))
    if (idx) {
      const outRef = pageRefMap.get(`${fid}:${idx}`)
      if (outRef) {
        ;(arr as any).set?.(0, outRef)
        return arr
      }
    }
  }
  return undefined
}

function mergeOutlines(
  out: PDFDocument,
  srcDocs: Map<string, PDFDocument>,
  files: Record<string, { id: string; name: string; data: Uint8Array }>,
  pageRefMap: Map<string, PDFRef>,
) {
  const ctx = out.context
  // @ts-ignore
  const outRoot = ctx.trailer.get(PDFName.of('Root')) as any
  const outCatalog = ctx.lookup(outRoot, PDFDict) as PDFDict
  // Ensure /Outlines exists
  let outlines = outCatalog.get(PDFName.of('Outlines')) as any
  if (!outlines) {
    outlines = ctx.obj({})
    outCatalog.set(PDFName.of('Outlines'), outlines)
  }
  const outlinesDict = ctx.lookup(outlines, PDFDict) as PDFDict

  // Build groups per file (only if source has Outlines)
  const groups: { ref: any; dict: PDFDict; count: number }[] = []
  const fileIds = Array.from(srcDocs.keys())
  const fileIndex: Record<string, number> = {}
  fileIds.forEach((id, i) => { fileIndex[id] = i + 1 })

  for (const fid of fileIds) {
    const src = srcDocs.get(fid)!
    const srcCtx = src.context
    // @ts-ignore
    const rootRef = srcCtx.trailer.get(PDFName.of('Root')) as any
    if (!rootRef) continue
    const catalog = srcCtx.lookup(rootRef, PDFDict) as PDFDict
    if (!catalog) continue
    const outlinesRef = catalog.get(PDFName.of('Outlines')) as any
    if (!outlinesRef) continue
    const oDict = srcCtx.lookup(outlinesRef, PDFDict) as PDFDict
    if (!oDict) continue
    const firstRef = oDict.get(PDFName.of('First')) as any
    if (!firstRef) continue

    // Create group item for this file name
    const groupDict = ctx.obj({}) as PDFDict
    const groupRef: any = (groupDict as any).ref
    const displayName = (files[fid]?.name || fid).replace(/\.pdf$/i, '')
    groupDict.set(PDFName.of('Title'), PDFString.of(displayName))
    // children under group
    const { firstOut, lastOut, total } = copyOutlineChain({
      outCtx: ctx,
      srcCtx,
      srcFid: fid,
      firstItemRef: firstRef,
      parentRef: groupRef,
      fileIndex,
      pageRefMap,
    })
    if (total > 0 && firstOut && lastOut) {
      groupDict.set(PDFName.of('First'), firstOut)
      groupDict.set(PDFName.of('Last'), lastOut)
      groupDict.set(PDFName.of('Count'), PDFNumber.of(total))
    }
    groups.push({ ref: groupRef, dict: groupDict, count: total })
  }

  if (groups.length === 0) return

  // Link groups as siblings under Outlines root
  for (let i = 0; i < groups.length; i++) {
    const cur = groups[i]
    const prev = groups[i - 1]
    const next = groups[i + 1]
    if (prev) cur.dict.set(PDFName.of('Prev'), prev.ref)
    if (next) cur.dict.set(PDFName.of('Next'), next.ref)
    cur.dict.set(PDFName.of('Parent'), outlines)
  }
  outlinesDict.set(PDFName.of('First'), groups[0].ref)
  outlinesDict.set(PDFName.of('Last'), groups[groups.length - 1].ref)
  const totalCount = groups.reduce((a, g) => a + (g.count > 0 ? g.count : 0) + 1, 0)
  outlinesDict.set(PDFName.of('Count'), PDFNumber.of(totalCount))
}

function copyOutlineChain(args: {
  outCtx: any,
  srcCtx: any,
  srcFid: string,
  firstItemRef: any,
  parentRef: any,
  fileIndex: Record<string, number>,
  pageRefMap: Map<string, PDFRef>,
}): { firstOut?: any, lastOut?: any, total: number } {
  const { outCtx, srcCtx, srcFid, firstItemRef, parentRef, fileIndex, pageRefMap } = args
  let srcCurRef: any = firstItemRef
  let firstOut: any = undefined
  let lastOut: any = undefined
  let total = 0
  let prevOut: any = undefined
  // Build table for page ref -> index in src
  const refToIndex = new Map<string, number>()
  try {
    // This assumes pages in srcCtx can be enumerated; fallback best-effort
    // We cannot call src.getPages() here without a src doc; handled elsewhere if needed.
  } catch {}

  const localRefToIdx = (ref: any) => refToIndex.get(refKey(ref))

  while (srcCurRef) {
    const srcItem = srcCtx.lookup(srcCurRef, PDFDict) as PDFDict
    if (!srcItem) break
    const outItem = outCtx.obj({}) as PDFDict
    const outItemRef: any = (outItem as any).ref
    outItem.set(PDFName.of('Parent'), parentRef)
    // Title
    const t = srcItem.get(PDFName.of('Title')) as any
    if (t && (t as any).decodeText) outItem.set(PDFName.of('Title'), PDFString.of((t as any).decodeText()))

    // Dest or A
    const destAny = srcItem.get(PDFName.of('Dest')) as any
    const actRef = srcItem.get(PDFName.of('A')) as any
    if (destAny) {
      const replaced = remapDestValue(destAny, outCtx, undefined as any, srcFid, fileIndex, pageRefMap, new Map())
      if (replaced) outItem.set(PDFName.of('Dest'), replaced)
    } else if (actRef) {
      const act = srcCtx.lookup(actRef, PDFDict) as PDFDict
      const s = act.get(PDFName.of('S')) as any
      if (s && (s as any).name === 'GoTo') {
        const dAny = act.get(PDFName.of('D')) as any
        const replaced = remapDestValue(dAny, outCtx, undefined as any, srcFid, fileIndex, pageRefMap, new Map())
        if (replaced) {
          const newAct = outCtx.obj({}) as PDFDict
          newAct.set(PDFName.of('S'), PDFName.of('GoTo'))
          newAct.set(PDFName.of('D'), replaced)
          outItem.set(PDFName.of('A'), newAct)
        }
      }
    }

    // Children
    const firstChildRef = srcItem.get(PDFName.of('First')) as any
    if (firstChildRef) {
      const child = copyOutlineChain({ outCtx, srcCtx, srcFid, firstItemRef: firstChildRef, parentRef: outItemRef, fileIndex, pageRefMap })
      if (child.total > 0 && child.firstOut && child.lastOut) {
        outItem.set(PDFName.of('First'), child.firstOut)
        outItem.set(PDFName.of('Last'), child.lastOut)
        outItem.set(PDFName.of('Count'), PDFNumber.of(child.total))
        total += child.total
      }
    }

    // Link siblings
    if (!firstOut) firstOut = outItemRef
    if (prevOut) {
      const prevDict = outCtx.lookup(prevOut, PDFDict) as PDFDict
      prevDict.set(PDFName.of('Next'), outItemRef)
      outItem.set(PDFName.of('Prev'), prevOut)
    }
    prevOut = outItemRef
    lastOut = outItemRef
    total += 1

    // Next sibling in src
    const srcNext = srcItem.get(PDFName.of('Next')) as any
    if (srcNext) srcCurRef = srcNext
    else break
  }

  return { firstOut, lastOut, total }
}

function mergeAcroForm(
  out: PDFDocument,
  metas: { fid: string; idx: number; ref: PDFRef }[],
  files: Record<string, { id: string; name: string; data: Uint8Array }>,
) {
  const ctx = out.context
  // @ts-ignore
  const outRoot = ctx.trailer.get(PDFName.of('Root')) as any
  const outCatalog = ctx.lookup(outRoot, PDFDict) as PDFDict
  let acroRef = outCatalog.get(PDFName.of('AcroForm')) as any
  let acroDict = acroRef ? (ctx.lookup(acroRef, PDFDict) as PDFDict) : undefined
  if (!acroDict) {
    acroDict = ctx.obj({}) as PDFDict
    outCatalog.set(PDFName.of('AcroForm'), acroDict)
  }
  acroDict.set(PDFName.of('NeedAppearances'), PDFName.of('true'))

  // compute file index by first appearance order in metas
  const fileIndex: Record<string, number> = {}
  let counter = 1
  for (const m of metas) if (!(m.fid in fileIndex)) fileIndex[m.fid] = counter++

  const topFieldRefs = new Map<string, any>()
  const renamedFieldRefs = new Set<string>()

  for (const m of metas) {
    const pageDict = ctx.lookup(m.ref, PDFDict) as PDFDict
    if (!pageDict) continue
    const annotsRef = pageDict.get(PDFName.of('Annots')) as any
    if (!annotsRef) continue
    const annots = ctx.lookup(annotsRef, PDFArray) as PDFArray
    if (!annots) continue
    for (let i = 0; i < annots.size(); i++) {
      const aRef: any = annots.get(i)
      const aDict = ctx.lookup(aRef, PDFDict) as PDFDict
      if (!aDict) continue
      const subtype = aDict.get(PDFName.of('Subtype')) as any
      const isWidget = subtype && (subtype as any).name === 'Widget'
      if (!isWidget) continue
      // ascend to top field dict
      let fieldRef: any = aRef
      let fieldDict = aDict
      while (true) {
        const parentRef = fieldDict.get(PDFName.of('Parent')) as any
        if (!parentRef) break
        fieldRef = parentRef
        fieldDict = ctx.lookup(parentRef, PDFDict) as PDFDict
        if (!fieldDict) break
      }
      if (!fieldDict) continue
      const fieldRefKey = refKey(fieldRef)
      // rename /T once per field
      if (!renamedFieldRefs.has(fieldRefKey)) {
        const tAny = fieldDict.get(PDFName.of('T')) as any
        if (tAny) {
          let nameStr = ''
          if ((tAny as any).asString) nameStr = (tAny as any).asString()
          else if ((tAny as any).decodeText) nameStr = (tAny as any).decodeText()
          const prefix = `f${fileIndex[m.fid] || 0}.`
          fieldDict.set(PDFName.of('T'), PDFString.of(prefix + nameStr))
        }
        renamedFieldRefs.add(fieldRefKey)
      }
      // collect top field refs
      topFieldRefs.set(fieldRefKey, fieldRef)
    }
  }

  // Write Fields array
  const fieldsArray = ctx.obj([]) as any
  for (const [, ref] of topFieldRefs) {
    ;(fieldsArray as any).push?.(ref)
  }
  acroDict.set(PDFName.of('Fields'), fieldsArray)
}

function mergeEmbeddedFiles(
  out: PDFDocument,
  srcDocs: Map<string, PDFDocument>,
) {
  const ctx = out.context
  // Collect pairs [name, fileSpecRef]
  const pairs: any[] = []
  const nameCount = new Map<string, number>()

  function dedupe(name: string): string {
    const base = name
    const extMatch = base.match(/^(.*?)(\.[^.]*)?$/)
    const stem = extMatch?.[1] ?? base
    const ext = extMatch?.[2] ?? ''
    let n = (nameCount.get(base.toLowerCase()) || 0)
    n += 1
    nameCount.set(base.toLowerCase(), n)
    if (n === 1) return base
    return `${stem} (${n})${ext}`
  }

  for (const [, src] of srcDocs.entries()) {
    const sctx = src.context
    // @ts-ignore
    const rootRef = sctx.trailer.get(PDFName.of('Root')) as any
    if (!rootRef) continue
    const catalog = sctx.lookup(rootRef, PDFDict) as PDFDict
    if (!catalog) continue
    const namesRef = catalog.get(PDFName.of('Names')) as any
    if (!namesRef) continue
    const namesDict = sctx.lookup(namesRef, PDFDict) as PDFDict
    if (!namesDict) continue
    const embRef = namesDict.get(PDFName.of('EmbeddedFiles')) as any
    if (!embRef) continue
    const embDict = sctx.lookup(embRef, PDFDict) as PDFDict
    if (!embDict) continue

    const flat = flattenNameTree(sctx, embDict)
    for (const [keyName, valObj] of flat) {
      const fileSpec = sctx.lookup(valObj, PDFDict) as PDFDict
      if (!fileSpec) continue
      let fsName = ''
      const fStr: any = fileSpec.get(PDFName.of('F'))
      if (fStr?.asString) fsName = fStr.asString()
      else if (fStr?.decodeText) fsName = fStr.decodeText()
      let name = fsName || keyName || 'attachment'

      const efRef = fileSpec.get(PDFName.of('EF')) as any
      if (!efRef) continue
      const efDict = sctx.lookup(efRef, PDFDict) as PDFDict
      if (!efDict) continue
      const fStreamRef = efDict.get(PDFName.of('F')) as any
      if (!fStreamRef) continue
      const fStream: any = sctx.lookup(fStreamRef)
      const bytes: Uint8Array | undefined = (fStream && (fStream.contents || fStream.getContents?.()))
      if (!bytes || !(bytes instanceof Uint8Array)) continue

      const newStream = ctx.stream(bytes, {})
      const newStreamRef: any = (newStream as any).ref
      name = dedupe(name)
      const outFileSpec = ctx.obj({ Type: PDFName.of('Filespec'), F: PDFString.of(name), UF: PDFString.of(name), EF: ctx.obj({ F: newStreamRef }) }) as any
      const outFileSpecRef: any = (outFileSpec as any).ref
      pairs.push(PDFString.of(name), outFileSpecRef)
    }
  }

  if (pairs.length === 0) return

  // @ts-ignore
  const outRoot = ctx.trailer.get(PDFName.of('Root')) as any
  const outCatalog = ctx.lookup(outRoot, PDFDict) as PDFDict
  let namesRef = outCatalog.get(PDFName.of('Names')) as any
  if (!namesRef) {
    namesRef = ctx.obj({})
    outCatalog.set(PDFName.of('Names'), namesRef)
  }
  const namesDict = ctx.lookup(namesRef, PDFDict) as PDFDict
  const embeddedDict = ctx.obj({ Names: ctx.obj(pairs) }) as any
  namesDict.set(PDFName.of('EmbeddedFiles'), embeddedDict)
}
