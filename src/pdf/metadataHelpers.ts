import { PDFDocument, PDFName, PDFDict, PDFString, PDFHexString } from 'pdf-lib'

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

export function ensurePdfDateUtc(out: PDFDocument, create?: Date, modify?: Date) {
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

export function hasXmpMetadata(src: PDFDocument): boolean {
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

export function removeXmp(out: PDFDocument) {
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

export function adoptInfoFromSource(out: PDFDocument, src: PDFDocument) {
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
