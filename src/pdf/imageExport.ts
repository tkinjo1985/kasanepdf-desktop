import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

export type ImageExportFormat = 'png' | 'jpeg'

export type ImageExportOpts = {
  pages: { uid: string; srcFileId: string; pageIndex: number; rotate: number }[]
  files: Record<string, { id: string; name: string; data: Uint8Array; doc?: any }>
  format: ImageExportFormat
  dpi: number
  jpegQuality: number
  pageIndices?: number[]  // 0-based indices into pages array; undefined = all
  onPage?: (done: number, total: number) => void
  shouldCancel?: () => boolean
}

export type ImageExportResult = { filename: string; blob: Blob }

const MAX_CANVAS_DIM = 16000

export async function exportPagesToImages(opts: ImageExportOpts): Promise<ImageExportResult[]> {
  const { pages, files, format, dpi, jpegQuality, pageIndices, onPage, shouldCancel } = opts
  const targets = pageIndices ? pageIndices.map(i => pages[i]) : pages
  const total = targets.length
  const ext = format === 'jpeg' ? 'jpg' : 'png'
  const padLen = String(total).length
  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png'

  const pdfjsDocs = new Map<string, any>()
  const results: ImageExportResult[] = []

  try {
    for (let i = 0; i < total; i++) {
      if (shouldCancel?.()) {
        const err: any = new Error('CANCELLED')
        err.code = 'CANCELLED'
        throw err
      }

      const item = targets[i]
      const file = files[item.srcFileId]
      if (!file) continue

      let doc = pdfjsDocs.get(item.srcFileId)
      if (!doc) {
        doc = await (pdfjs as any).getDocument({
          data: file.data,
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
        }).promise
        pdfjsDocs.set(item.srcFileId, doc)
      }

      const page = await doc.getPage(item.pageIndex)

      // Compute scale, capping to avoid exceeding canvas limits
      let scale = dpi / 72
      const v1 = page.getViewport({ scale, rotation: item.rotate })
      const maxDim = Math.max(v1.width, v1.height)
      if (maxDim > MAX_CANVAS_DIM) {
        scale = scale * (MAX_CANVAS_DIM / maxDim)
      }

      const viewport = page.getViewport({ scale, rotation: item.rotate })
      const wpx = Math.max(2, Math.round(viewport.width)) & ~1
      const hpx = Math.max(2, Math.round(viewport.height)) & ~1

      const useOff = typeof (globalThis as any).OffscreenCanvas !== 'undefined'
      let blob: Blob

      if (useOff) {
        const canvas = new (globalThis as any).OffscreenCanvas(wpx, hpx)
        const ctx = canvas.getContext('2d')!
        if (format === 'jpeg') {
          ;(ctx as any).fillStyle = '#ffffff'
          ;(ctx as any).fillRect(0, 0, wpx, hpx)
        }
        await page.render({ canvasContext: ctx as any, viewport }).promise
        blob = await canvas.convertToBlob({
          type: mimeType,
          ...(format === 'jpeg' ? { quality: jpegQuality } : {}),
        })
      } else {
        const canvas = document.createElement('canvas')
        canvas.width = wpx
        canvas.height = hpx
        const ctx = canvas.getContext('2d')!
        if (format === 'jpeg') {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, wpx, hpx)
        }
        await page.render({ canvasContext: ctx as any, viewport }).promise
        blob = await new Promise<Blob>((resolve) => {
          canvas.toBlob(
            (b: Blob | null) => resolve(b || new Blob()),
            mimeType,
            format === 'jpeg' ? jpegQuality : undefined,
          )
        })
      }

      const filename = `page-${String(i + 1).padStart(padLen, '0')}.${ext}`
      results.push({ filename, blob })

      onPage?.(i + 1, total)
    }
  } finally {
    for (const doc of pdfjsDocs.values()) {
      try { doc.destroy() } catch {}
    }
  }

  return results
}
