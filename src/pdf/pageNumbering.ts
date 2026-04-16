import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'

export type PageNumberPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'

export type PageNumberFormat =
  | 'number' | 'number_total' | 'page_number' | 'page_n_of_m' | 'dash_number'

export type PageNumberingConfig = {
  position: PageNumberPosition
  startNumber: number
  format: PageNumberFormat
  fontSize: number
  color: { r: number; g: number; b: number }
  pageIndices?: number[]
  margin?: number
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
  const rot = ((rotation % 360) + 360) % 360
  const isLandscape = rot === 90 || rot === 270

  const visW = isLandscape ? height : width
  const visH = isLandscape ? width : height

  const [vSide, hAlign] = position.split('-') as [string, string]

  let visLeft: number
  if (hAlign === 'left') visLeft = margin
  else if (hAlign === 'center') visLeft = (visW - textWidth) / 2
  else visLeft = visW - margin - textWidth

  let visBottom: number
  if (vSide === 'top') visBottom = visH - margin - fontSize
  else visBottom = margin

  let x: number, y: number

  switch (rot) {
    case 0:
      if (hAlign === 'left') x = margin
      else if (hAlign === 'center') x = (width - textWidth) / 2
      else x = width - margin - textWidth
      if (vSide === 'top') y = height - margin - fontSize
      else y = margin
      break
    case 90:
      if (vSide === 'top') x = margin + fontSize
      else x = width - margin
      if (hAlign === 'left') y = margin
      else if (hAlign === 'center') y = (height - textWidth) / 2
      else y = height - margin - textWidth
      break
    case 180:
      if (hAlign === 'left') x = width - margin
      else if (hAlign === 'center') x = (width + textWidth) / 2
      else x = margin + textWidth
      if (vSide === 'top') y = height - margin
      else y = margin + fontSize
      break
    case 270:
      if (vSide === 'top') x = width - margin - fontSize
      else x = margin
      if (hAlign === 'left') y = height - margin
      else if (hAlign === 'center') y = (height + textWidth) / 2
      else y = margin + textWidth
      break
    default:
      x = margin
      y = margin
  }

  return { x, y, rotateAngle: rot }
}

export async function addPageNumberingBytes(
  bytes: Uint8Array,
  config: PageNumberingConfig,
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
  const margin = config.margin ?? 15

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
