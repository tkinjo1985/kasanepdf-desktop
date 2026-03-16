import { describe, it, expect, vi, beforeAll } from 'vitest'
import { PDFDocument } from 'pdf-lib'

// Mock saveBytes to prevent file system writes
vi.mock('../src/utils/saveFile', () => ({
  saveBytes: vi.fn(),
}))

// Mock pdfjs-dist (only used by lightweight export paths, not needed here)
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  getDocument: vi.fn(),
  GlobalWorkerOptions: {},
}))

import { exportExtracted, exportAllPages } from '../src/pdf/exporter'
import type { PageItem } from '../src/state/store'

let samplePdfBytes: Uint8Array
let sampleFileId: string

beforeAll(async () => {
  sampleFileId = 'f1'
  const doc = await PDFDocument.create()
  doc.addPage([200, 200])
  doc.addPage([200, 200])
  doc.addPage([200, 200])
  samplePdfBytes = await doc.save()
})

function makePages(count: number, fileId = 'f1'): PageItem[] {
  return Array.from({ length: count }, (_, i) => ({
    uid: `p${i + 1}`,
    srcFileId: fileId,
    pageIndex: i + 1,
    rotate: 0 as const,
  }))
}

function makeFiles(fileId = 'f1') {
  return {
    [fileId]: { id: fileId, name: 'test.pdf', data: new Uint8Array(samplePdfBytes) },
  }
}

describe('exportAllPages', () => {
  it('exports all pages with correct page count', async () => {
    const pages = makePages(3)
    const result = await exportAllPages(pages, makeFiles())
    expect(result.added).toBe(3)
    expect(result.attempted).toBe(3)
    expect(result.outBytes).toBeGreaterThan(0)
  })

  it('exports with rotation applied', async () => {
    const pages = makePages(2)
    pages[0].rotate = 90
    const result = await exportAllPages(pages, makeFiles())
    expect(result.added).toBe(2)
    // Verify output PDF has rotation set
    const { saveBytes } = await import('../src/utils/saveFile')
    const lastCall = (saveBytes as any).mock.lastCall
    const outDoc = await PDFDocument.load(lastCall[0])
    expect(outDoc.getPage(0).getRotation().angle).toBe(90)
    expect(outDoc.getPage(1).getRotation().angle).toBe(0)
  })

  it('throws CANCELLED when shouldCancel returns true', async () => {
    const pages = makePages(3)
    await expect(
      exportAllPages(pages, makeFiles(), { shouldCancel: () => true })
    ).rejects.toThrow('CANCELLED')
  })

  it('calls onPage callback with progress', async () => {
    const pages = makePages(3)
    const onPage = vi.fn()
    await exportAllPages(pages, makeFiles(), { onPage })
    expect(onPage).toHaveBeenCalledTimes(3)
    expect(onPage).toHaveBeenCalledWith(1, 3)
    expect(onPage).toHaveBeenCalledWith(2, 3)
    expect(onPage).toHaveBeenCalledWith(3, 3)
  })

  it('uses provided filename', async () => {
    const pages = makePages(1)
    const result = await exportAllPages(pages, makeFiles(), { filename: 'output' })
    expect(result.filename).toBe('output.pdf')
  })
})

describe('exportExtracted', () => {
  it('extracts subset of pages', async () => {
    const pages = makePages(3)
    const result = await exportExtracted(pages, [1, 3], makeFiles())
    expect(result.added).toBe(2)
    expect(result.attempted).toBe(2)
  })

  it('skips out-of-range indices', async () => {
    const pages = makePages(3)
    const result = await exportExtracted(pages, [1, 99], makeFiles())
    expect(result.added).toBe(1)
  })
})
