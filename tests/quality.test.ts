import { describe, it, expect } from 'vitest'
import { sliderToJpegQ } from '../src/utils/quality'

describe('sliderToJpegQ', () => {
  it('clamps input and outputs within 0.25..0.95', () => {
    expect(sliderToJpegQ(0)).toBeGreaterThanOrEqual(0.25)
    expect(sliderToJpegQ(200)).toBeLessThanOrEqual(0.95)
  })
  it('is monotonic increasing', () => {
    const a = sliderToJpegQ(10)
    const b = sliderToJpegQ(50)
    const c = sliderToJpegQ(100)
    expect(a).toBeLessThan(b)
    expect(b).toBeLessThan(c)
  })
})

