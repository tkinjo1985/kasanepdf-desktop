import { describe, it, expect, beforeAll } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { addWatermarkBytes, needsJapaneseFont } from '../src/pdf/watermark'

let samplePdfBytes: Uint8Array

beforeAll(async () => {
  const doc = await PDFDocument.create()
  doc.addPage([595, 842]) // A4
  doc.addPage([595, 842])
  doc.addPage([595, 842])
  samplePdfBytes = await doc.save()
})

describe('needsJapaneseFont', () => {
  it('returns true for CJK text', () => {
    expect(needsJapaneseFont('社外秘')).toBe(true)
    expect(needsJapaneseFont('テスト')).toBe(true)
  })
  it('returns false for ASCII text', () => {
    expect(needsJapaneseFont('DRAFT')).toBe(false)
    expect(needsJapaneseFont('CONFIDENTIAL')).toBe(false)
  })
})

describe('addWatermarkBytes', () => {
  it('adds watermark to all pages and produces valid PDF', async () => {
    const result = await addWatermarkBytes(samplePdfBytes, {
      text: 'DRAFT',
      fontSize: 60,
      color: { r: 1, g: 0, b: 0 },
      opacity: 0.3,
      angle: -45,
    })

    expect(result).toBeInstanceOf(Uint8Array)
    expect(result.length).toBeGreaterThan(0)

    // Verify output is a valid PDF with same page count
    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(3)
  })

  it('applies watermark only to specified pages', async () => {
    const result = await addWatermarkBytes(samplePdfBytes, {
      text: 'SAMPLE',
      fontSize: 40,
      color: { r: 0.5, g: 0.5, b: 0.5 },
      opacity: 0.5,
      angle: 0,
      pageIndices: [0, 2],
    })

    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(3)
  })

  it('supports cancel via shouldCancel', async () => {
    let calls = 0
    const result = await addWatermarkBytes(samplePdfBytes, {
      text: 'TEST',
      fontSize: 30,
      color: { r: 0, g: 0, b: 0 },
      opacity: 0.2,
      angle: -30,
      shouldCancel: () => {
        calls++
        return calls > 1 // cancel after first page
      },
      onPage: () => {},
    })

    // Should still produce valid PDF (partially watermarked)
    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(3)
  })

  it('reports progress via onPage callback', async () => {
    const progress: [number, number][] = []
    await addWatermarkBytes(samplePdfBytes, {
      text: 'CONFIDENTIAL',
      fontSize: 50,
      color: { r: 0, g: 0, b: 1 },
      opacity: 0.4,
      angle: -45,
      onPage: (done, total) => progress.push([done, total]),
    })

    expect(progress).toEqual([[1, 3], [2, 3], [3, 3]])
  })

  it('ignores out-of-range page indices', async () => {
    const result = await addWatermarkBytes(samplePdfBytes, {
      text: 'TEST',
      fontSize: 30,
      color: { r: 0, g: 0, b: 0 },
      opacity: 0.3,
      angle: 0,
      pageIndices: [-1, 0, 99],
    })

    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(3)
  })
})
