import { PDFDocument, PDFName, PDFDict, PDFArray, degrees } from 'pdf-lib'
import type { PageItem } from '../state/store'

function refKey(ref: any) { return `${ref?.objectNumber || ref?.objNum || 'x'}:${ref?.generationNumber || ref?.gen || 0}` }

export async function sanitizeEmbedsBytes(bytes: Uint8Array): Promise<{ bytes: Uint8Array; summary: { removedAnnots: number; removedAF: number; removedCatalogAF: boolean; removedPortfolio: boolean; removedNamesEmbedded: boolean } }> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  const ctx: any = (doc as any).context
  let removedAnnots = 0
  let removedAF = 0
  let removedCatalogAF = false
  let removedPortfolio = false
  let removedNamesEmbedded = false
  try {
    const trailer = ctx.trailer
    const rootRef = trailer.get(PDFName.of('Root'))
    const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
    const namesRef = catalog.get(PDFName.of('Names')) as any
    if (namesRef) {
      const names = ctx.lookup(namesRef, PDFDict) as PDFDict
      if (names && names.get(PDFName.of('EmbeddedFiles'))) { names.delete(PDFName.of('EmbeddedFiles')); removedNamesEmbedded = true }
    }
    // Remove associated files (AF) and Collection (portfolio)
    if (catalog.get(PDFName.of('AF'))) { catalog.delete(PDFName.of('AF')); removedCatalogAF = true }
    if (catalog.get(PDFName.of('Collection'))) { catalog.delete(PDFName.of('Collection')); removedPortfolio = true }
  } catch {}
  try {
    // Remove FileAttachment / RichMedia annotations
    const pages = doc.getPages()
    const refToIndex = new Map<string, number>()
    pages.forEach((p, idx) => { const r: any = (p as any).ref; if (r) refToIndex.set(refKey(r), idx) })
    for (const p of pages) {
      const r: any = (p as any).ref
      if (!r) continue
      const pd = ctx.lookup(r, PDFDict) as PDFDict
      const annotsRef = pd.get(PDFName.of('Annots')) as any
      if (!annotsRef) continue
      const annots = ctx.lookup(annotsRef, PDFArray) as PDFArray
      if (!annots) continue
      const kept: any[] = []
      for (let i = 0; i < annots.size(); i++) {
        const aRef: any = annots.get(i)
        const aDict = ctx.lookup(aRef, PDFDict) as PDFDict
        if (!aDict) continue
        const subtype = aDict.get(PDFName.of('Subtype'))
        const removeTypes = [PDFName.of('FileAttachment'), PDFName.of('RichMedia'), PDFName.of('Movie'), PDFName.of('Sound'), PDFName.of('Screen'), PDFName.of('3D')]
        if (removeTypes.some(t => t === subtype)) { removedAnnots++; continue }
        kept.push(aRef)
      }
      const arr = ctx.obj(kept)
      pd.set(PDFName.of('Annots'), arr)
      // Remove page-level AF if any
      if (pd.get(PDFName.of('AF'))) { pd.delete(PDFName.of('AF')); removedAF++ }
    }
  } catch {}
  const out = await doc.save({ useObjectStreams: true })
  return { bytes: out, summary: { removedAnnots, removedAF, removedCatalogAF, removedPortfolio, removedNamesEmbedded } }
}

export async function stripJavaScriptBytes(bytes: Uint8Array): Promise<{ bytes: Uint8Array; summary: { removedOpenAction: boolean; removedCatalogAA: boolean; removedNamesJS: boolean; removedPageAA: number; removedAnnotActions: number; removedAcroAA: boolean; removedFieldActions: number; cleanedOutlines: boolean } }> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  const ctx: any = (doc as any).context
  function stripActionDict(d: PDFDict | null) {
    if (!d) return
    try {
      const A = d.get(PDFName.of('A')) as any
      if (A) {
        const act = ctx.lookup(A, PDFDict) as PDFDict
        const s = act?.get(PDFName.of('S'))
        const isJS = s === PDFName.of('JavaScript')
        if (isJS) d.delete(PDFName.of('A'))
        if (act?.get(PDFName.of('JS'))) act.delete(PDFName.of('JS'))
      }
      if (d.get(PDFName.of('JS'))) d.delete(PDFName.of('JS'))
      if (d.get(PDFName.of('AA'))) d.delete(PDFName.of('AA'))
    } catch {}
  }
  function stripNameTreeJavaScript(namesDict: PDFDict | null) {
    if (!namesDict) return
    try {
      // Delete /JavaScript name tree if present
      if (namesDict.get(PDFName.of('JavaScript'))) namesDict.delete(PDFName.of('JavaScript'))
    } catch {}
  }
  function stripOutlines() {
    try {
      const trailer = ctx.trailer
      const rootRef = trailer.get(PDFName.of('Root'))
      const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
      const outlinesRef = catalog.get(PDFName.of('Outlines')) as any
      if (!outlinesRef) return
      const outDict = ctx.lookup(outlinesRef, PDFDict) as PDFDict
      // Walk First/Next chain
      const visited = new Set<string>()
      function walk(itemRef: any) {
        if (!itemRef) return
        const d = ctx.lookup(itemRef, PDFDict) as PDFDict
        if (!d) return
        const key = String(itemRef)
        if (visited.has(key)) return
        visited.add(key)
        stripActionDict(d)
        const first = d.get(PDFName.of('First')) as any
        const next = d.get(PDFName.of('Next')) as any
        if (first) walk(first)
        if (next) walk(next)
      }
      const first = outDict.get(PDFName.of('First')) as any
      if (first) walk(first)
    } catch {}
  }
  let removedOpenAction = false
  let removedCatalogAA = false
  let removedNamesJS = false
  let removedPageAA = 0
  let removedAnnotActions = 0
  let removedAcroAA = false
  let removedFieldActions = 0
  let cleanedOutlines = false
  try {
    const trailer = ctx.trailer
    const rootRef = trailer.get(PDFName.of('Root'))
    const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
    if (catalog.get(PDFName.of('OpenAction'))) { catalog.delete(PDFName.of('OpenAction')); removedOpenAction = true }
    if (catalog.get(PDFName.of('AA'))) { catalog.delete(PDFName.of('AA')); removedCatalogAA = true }
    stripActionDict(catalog)
    const namesRef = catalog.get(PDFName.of('Names')) as any
    if (namesRef) {
      const names = ctx.lookup(namesRef, PDFDict) as PDFDict
      const had = !!names.get(PDFName.of('JavaScript'))
      stripNameTreeJavaScript(names)
      if (had) removedNamesJS = true
    }
  } catch {}
  try {
    const pages = doc.getPages()
    for (const p of pages) {
      const r: any = (p as any).ref
      if (!r) continue
      const pd = ctx.lookup(r, PDFDict) as PDFDict
      if (pd.get(PDFName.of('AA'))) { pd.delete(PDFName.of('AA')); removedPageAA++ }
      const annotsRef = pd.get(PDFName.of('Annots')) as any
      if (!annotsRef) continue
      const annots = ctx.lookup(annotsRef, PDFArray) as PDFArray
      if (!annots) continue
      for (let i = 0; i < annots.size(); i++) {
        const aRef: any = annots.get(i)
        const aDict = ctx.lookup(aRef, PDFDict) as PDFDict
        if (!aDict) continue
        const beforeA = aDict.get(PDFName.of('A')) || aDict.get(PDFName.of('AA')) || aDict.get(PDFName.of('JS'))
        stripActionDict(aDict)
        const afterA = aDict.get(PDFName.of('A')) || aDict.get(PDFName.of('AA')) || aDict.get(PDFName.of('JS'))
        if (beforeA && !afterA) removedAnnotActions++
      }
    }
  } catch {}
  // Strip JavaScript from AcroForm & fields
  try {
    const trailer = ctx.trailer
    const rootRef = trailer.get(PDFName.of('Root'))
    const catalog = ctx.lookup(rootRef, PDFDict) as PDFDict
    const acroRef = catalog.get(PDFName.of('AcroForm')) as any
    if (acroRef) {
      const acro = ctx.lookup(acroRef, PDFDict) as PDFDict
      if (acro) {
        if (acro.get(PDFName.of('AA'))) { acro.delete(PDFName.of('AA')); removedAcroAA = true }
        const fieldsRef = acro.get(PDFName.of('Fields')) as any
        if (fieldsRef) {
          const arr = ctx.lookup(fieldsRef, PDFArray) as PDFArray
          const stack: any[] = []
          for (let i = 0; i < (arr?.size?.() || 0); i++) stack.push(arr.get(i))
          while (stack.length) {
            const ref = stack.pop()
            const dict = ctx.lookup(ref, PDFDict) as PDFDict
            if (!dict) continue
            const before = dict.get(PDFName.of('A')) || dict.get(PDFName.of('AA')) || dict.get(PDFName.of('JS'))
            stripActionDict(dict)
            const after = dict.get(PDFName.of('A')) || dict.get(PDFName.of('AA')) || dict.get(PDFName.of('JS'))
            if (before && !after) removedFieldActions++
            const kids = dict.get(PDFName.of('Kids')) as any
            if (kids) {
              const karr = ctx.lookup(kids, PDFArray) as PDFArray
              for (let i = 0; i < (karr?.size?.() || 0); i++) stack.push(karr.get(i))
            }
          }
        }
      }
    }
  } catch {}
  // Strip JavaScript from outline items
  try { stripOutlines(); cleanedOutlines = true } catch {}
  const out = await doc.save({ useObjectStreams: true })
  return { bytes: out, summary: { removedOpenAction, removedCatalogAA, removedNamesJS, removedPageAA, removedAnnotActions, removedAcroAA, removedFieldActions, cleanedOutlines } }
}

export async function buildMergedBytesBasic(currentPages: PageItem[], files: Record<string, { id: string; name: string; data: Uint8Array }>): Promise<Uint8Array> {
  const out = await PDFDocument.create()
  const cache = new Map<string, PDFDocument>()
  const seqBySrc = new Map<string, number[]>()
  for (let i = 0; i < currentPages.length; i++) {
    const item = currentPages[i]
    const arr = seqBySrc.get(item.srcFileId) || []
    arr.push(item.pageIndex - 1)
    seqBySrc.set(item.srcFileId, arr)
  }
  const queues = new Map<string, import('pdf-lib').PDFPage[]>()
  for (const [fid, seq] of seqBySrc.entries()) {
    const f = files[fid]
    if (!f) { queues.set(fid, []); continue }
    let src = cache.get(fid)
    if (!src) { src = await PDFDocument.load(f.data, { updateMetadata: false }); cache.set(fid, src) }
    const copied = await out.copyPages(src, seq)
    queues.set(fid, copied)
  }
  for (let i = 0; i < currentPages.length; i++) {
    const item = currentPages[i]
    const q = queues.get(item.srcFileId) || []
    const copied = q.shift()
    if (!copied) continue
    if (item.rotate) copied.setRotation(degrees(item.rotate))
    out.addPage(copied)
  }
  return await out.save({ useObjectStreams: true })
}

// Flatten annotations/forms by rasterizing all pages in the current order.
// Note: This approach guarantees visual flattening, at the cost of vector loss.
export async function flattenPagesRaster(
  currentPages: PageItem[],
  files: Record<string, { id: string; name: string; data: Uint8Array; doc?: any }>,
  opts?: { longEdgePx?: number; quality?: number; clean?: boolean; onPage?: (d:number,t:number)=>void; shouldCancel?: ()=>boolean; meta?: { title?: string; author?: string; subject?: string; keywords?: string } }
): Promise<Uint8Array> {
  const { generateLightweightPdfBytes } = await import('./exporter')
  const bytes = await generateLightweightPdfBytes(currentPages, files, {
    longEdgePx: opts?.longEdgePx ?? 2048,
    quality: opts?.quality ?? 0.85,
    mode: 'raster_all',
    clean: opts?.clean,
    onPage: opts?.onPage,
    shouldCancel: opts?.shouldCancel,
    meta: opts?.meta,
  })
  return bytes
}
