import { PDFDocument, PDFName, PDFDict, PDFArray, PDFString, PDFNumber, PDFRef } from 'pdf-lib'

export const refKey = (ref: any) => `${ref?.objectNumber || ref?.objNum || 'x'}:${ref?.generationNumber || ref?.gen || 0}`

export function mergeNamedDestinations(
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

export function flattenNameTree(srcCtx: any, dictOrRef: any): Array<[string, any]> {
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

export function remapPageAnnotations(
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

export function remapDestValue(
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

export function mergeOutlines(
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

export function mergeAcroForm(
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
      const fieldRefK = refKey(fieldRef)
      // rename /T once per field
      if (!renamedFieldRefs.has(fieldRefK)) {
        const tAny = fieldDict.get(PDFName.of('T')) as any
        if (tAny) {
          let nameStr = ''
          if ((tAny as any).asString) nameStr = (tAny as any).asString()
          else if ((tAny as any).decodeText) nameStr = (tAny as any).decodeText()
          const prefix = `f${fileIndex[m.fid] || 0}.`
          fieldDict.set(PDFName.of('T'), PDFString.of(prefix + nameStr))
        }
        renamedFieldRefs.add(fieldRefK)
      }
      // collect top field refs
      topFieldRefs.set(fieldRefK, fieldRef)
    }
  }

  // Write Fields array
  const fieldsArray = ctx.obj([]) as any
  for (const [, ref] of topFieldRefs) {
    ;(fieldsArray as any).push?.(ref)
  }
  acroDict.set(PDFName.of('Fields'), fieldsArray)
}

export function mergeEmbeddedFiles(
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
