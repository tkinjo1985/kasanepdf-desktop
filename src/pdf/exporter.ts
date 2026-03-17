import { PDFDocument, degrees, PDFRef } from 'pdf-lib'
import type { PageItem } from '../state/store'
import { saveBytes } from '../utils/saveFile'
import { finalizeMetadata, hasXmpMetadata, adoptInfoFromSource, applyMetaOverrides, hasOverrides } from './metadataHelpers'
import { mergeNamedDestinations, remapPageAnnotations, mergeOutlines, mergeAcroForm, mergeEmbeddedFiles } from './mergeHelpers'

// Re-export public APIs from split modules so existing dynamic imports continue to work
export { applyMetaOverrides, hasOverrides, finalizeMetadata } from './metadataHelpers'
export { exportLightweightHybrid, generateLightweightPdfBytes, exportLightweightWithTarget } from './lightweightExporter'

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
