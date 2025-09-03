// Map UI slider (10..100) to JPEG quality (0.25..0.95)
export function sliderToJpegQ(v: number): number {
  const vv = Math.max(10, Math.min(100, v))
  const x = (vv - 10) / 90
  return Math.max(0.25, Math.min(0.95, 0.25 + 0.70 * Math.pow(x, 0.6)))
}

