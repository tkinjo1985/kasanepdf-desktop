import { describe, it, expect } from 'vitest'
import { parseRanges } from '../src/utils/rangeParser'

describe('parseRanges', () => {
  it('parses single pages and ranges', () => {
    const res = parseRanges('1,3-5,8', 10)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.pages).toEqual([1,3,4,5,8])
      expect(res.norm).toBe('1,3-5,8')
    }
  })
  it('normalizes zenkaku and spaces', () => {
    const res = parseRanges('１，３－５', 10)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.pages).toEqual([1,3,4,5])
      expect(res.norm).toBe('1,3-5')
    }
  })
  it('rejects invalid ranges', () => {
    const res = parseRanges('5-3', 10)
    expect(res.ok).toBe(false)
  })
})

