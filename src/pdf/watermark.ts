import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import { kvGet, kvSet } from '../utils/idbKv'

export type WatermarkConfig = {
  text: string
  fontSize: number
  color: { r: number; g: number; b: number }
  opacity: number
  angle: number
  pageIndices?: number[]
  fontBytes?: Uint8Array
  onPage?: (done: number, total: number) => void
  shouldCancel?: () => boolean
}

const CJK_RE = /[\u3000-\u9FFF\uF900-\uFAFF]/

export function needsJapaneseFont(text: string): boolean {
  return CJK_RE.test(text)
}

const FONT_CACHE_KEY = 'font:NotoSansJP'

export async function loadWatermarkFont(): Promise<Uint8Array> {
  const cached = await kvGet<number[]>(FONT_CACHE_KEY)
  if (cached) return new Uint8Array(cached)

  const res = await fetch('/fonts/NotoSansJP-Regular.ttf')
  if (!res.ok) throw new Error(`Font fetch failed: ${res.status}`)
  const buf = new Uint8Array(await res.arrayBuffer())

  // Cache as plain array (IDB structured clone)
  kvSet(FONT_CACHE_KEY, Array.from(buf)).catch(() => {})
  return buf
}

export async function addWatermarkBytes(
  bytes: Uint8Array,
  config: WatermarkConfig,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })

  if (config.fontBytes) {
    const fontkit = (await import('@pdf-lib/fontkit')).default
    doc.registerFontkit(fontkit)
  }
  const font = config.fontBytes
    ? await doc.embedFont(config.fontBytes)
    : await doc.embedFont(StandardFonts.Helvetica)

  const pages = doc.getPages()
  const targets = config.pageIndices ?? pages.map((_, i) => i)
  const total = targets.length

  for (let i = 0; i < targets.length; i++) {
    if (config.shouldCancel?.()) break

    const idx = targets[i]
    if (idx < 0 || idx >= pages.length) continue
    const page = pages[idx]

    const { width, height } = page.getSize()
    const textWidth = font.widthOfTextAtSize(config.text, config.fontSize)
    const textHeight = config.fontSize

    const angleRad = (config.angle * Math.PI) / 180
    const cx = width / 2
    const cy = height / 2

    // Position so text center aligns with page center
    const x = cx - (textWidth / 2) * Math.cos(angleRad) + (textHeight / 2) * Math.sin(angleRad)
    const y = cy - (textWidth / 2) * Math.sin(angleRad) - (textHeight / 2) * Math.cos(angleRad)

    page.drawText(config.text, {
      x,
      y,
      size: config.fontSize,
      font,
      color: rgb(config.color.r, config.color.g, config.color.b),
      opacity: config.opacity,
      rotate: degrees(config.angle),
    })

    config.onPage?.(i + 1, total)
  }

  return await doc.save({ useObjectStreams: true })
}
