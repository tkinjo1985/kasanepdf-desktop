import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'

export type PageNumberPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'

export type PageNumberFormat =
  | 'number'        // "1"
  | 'number_total'  // "1/5"
  | 'page_number'   // "Page 1"
  | 'page_n_of_m'   // "Page 1 of 5"
  | 'dash_number'   // "- 1 -"

export type PageNumberingConfig = {
  position: PageNumberPosition
  startNumber: number
  format: PageNumberFormat
  fontSize: number
  color: { r: number; g: number; b: number }
  margin?: number
  pageIndices?: number[]
  fontBytes?: Uint8Array
  onPage?: (done: number, total: number) => void
  shouldCancel?: () => boolean
}

export function formatPageNumber(
  format: PageNumberFormat,
  pageNum: number,
  totalPages: number,
): string {
  switch (format) {
    case 'number':       return `${pageNum}`
    case 'number_total': return `${pageNum}/${totalPages}`
    case 'page_number':  return `Page ${pageNum}`
    case 'page_n_of_m':  return `Page ${pageNum} of ${totalPages}`
    case 'dash_number':  return `- ${pageNum} -`
  }
}

export function computePosition(
  position: PageNumberPosition,
  width: number,
  height: number,
  rotation: number,
  textWidth: number,
  fontSize: number,
  margin: number,
): { x: number; y: number; rotateAngle: number } {
  const isLandscape = rotation === 90 || rotation === 270
  const vw = isLandscape ? height : width
  const vh = isLandscape ? width : height

  const [vSide, hAlign] = position.split('-') as [string, string]

  let vx: number
  if (hAlign === 'left') vx = margin
  else if (hAlign === 'center') vx = (vw - textWidth) / 2
  else vx = vw - margin - textWidth

  let vy: number
  if (vSide === 'top') vy = vh - margin - fontSize
  else vy = margin

  let x: number, y: number
  const rot = ((rotation % 360) + 360) % 360

  switch (rot) {
    case 0:
      x = vx
      y = vy
      break
    case 90:
      x = vy
      y = vw - vx - textWidth
      break
    case 180:
      x = vw - vx - textWidth
      y = vh - vy - fontSize
      break
    case 270:
      x = vh - vy - fontSize
      y = vx
      break
    default:
      x = vx
      y = vy
  }

  return { x, y, rotateAngle: rot }
}

export async function addPageNumberingBytes(
  bytes: Uint8Array,
  config: PageNumberingConfig,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })

  const font = config.fontBytes
    ? await doc.embedFont(config.fontBytes)
    : await doc.embedFont(StandardFonts.Helvetica)

  const pages = doc.getPages()
  const targets = config.pageIndices ?? pages.map((_, i) => i)
  const total = targets.length
  const margin = config.margin ?? 30

  for (let i = 0; i < targets.length; i++) {
    if (config.shouldCancel?.()) break

    const idx = targets[i]
    if (idx < 0 || idx >= pages.length) continue
    const page = pages[idx]

    const pageNum = config.startNumber + i
    const text = formatPageNumber(config.format, pageNum, total + config.startNumber - 1)

    const textWidth = font.widthOfTextAtSize(text, config.fontSize)
    const { width, height } = page.getSize()
    const rotation = page.getRotation().angle

    const pos = computePosition(
      config.position,
      width,
      height,
      rotation,
      textWidth,
      config.fontSize,
      margin,
    )

    page.drawText(text, {
      x: pos.x,
      y: pos.y,
      size: config.fontSize,
      font,
      color: rgb(config.color.r, config.color.g, config.color.b),
      rotate: degrees(pos.rotateAngle),
    })

    config.onPage?.(i + 1, total)
  }

  return await doc.save({ useObjectStreams: true })
}
