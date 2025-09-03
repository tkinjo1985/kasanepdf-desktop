import { describe, it, expect } from 'vitest'
// @ts-ignore - import internal helper via relative path
import * as saveMod from '../src/utils/saveFile'

describe('sanitize file name', () => {
  it('ensures .pdf extension and basic cleanup', () => {
    // Access internal via any (white-box test)
    const sanitize = (saveMod as any).sanitizeBaseName as (s: string)=>string
    const ensurePdfExt = (saveMod as any).ensurePdfExt as (s: string)=>string
    expect(typeof sanitize).toBe('function')
    expect(typeof ensurePdfExt).toBe('function')
    const base = sanitize('..My:Doc* <test>  ')
    const out = ensurePdfExt(base)
    expect(out.toLowerCase()).toMatch(/my-doc- -test\.pdf$/)
  })
})

