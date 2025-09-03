export type ParseOk = { ok: true; pages: number[]; norm: string }
export type ParseErr = { ok: false; code: 'INPUT_INVALID_RANGE' | 'INPUT_TOO_LONG' | 'INPUT_EMPTY' | 'INPUT_SYNTAX'; message: string }

const ZEN_TO_HAN: Record<string, string> = {
  '０':'0','１':'1','２':'2','３':'3','４':'4','５':'5','６':'6','７':'7','８':'8','９':'9',
  '，':',','、':',',
  '－':'-','ー':'-','―':'-','〜':'-','～':'-','–':'-','—':'-','‑':'-',
  '　':' '
}

function normalize(s: string): string {
  let out = ''
  for (const ch of s) out += ZEN_TO_HAN[ch] ?? ch
  out = out.replace(/\s+/g, '')
  return out
}

export function parseRanges(input: string, totalPages: number): ParseOk | ParseErr {
  if (!input || input.trim().length === 0) return { ok: false, code: 'INPUT_EMPTY', message: '空入力' }
  if (input.length > 200) return { ok: false, code: 'INPUT_TOO_LONG', message: '入力が長すぎます' }
  const s = normalize(input)
  const tokens = s.split(',').filter(Boolean)
  const result: number[] = []
  const seen = new Set<number>()
  try {
    for (const t of tokens) {
      if (/^\d+$/.test(t)) {
        const n = parseInt(t, 10)
        if (n <= 0 || n > totalPages) throw new Error('range')
        if (!seen.has(n)) { seen.add(n); result.push(n) }
      } else if (/^\d+-\d+$/.test(t)) {
        const [aStr, bStr] = t.split('-')
        const a = parseInt(aStr, 10)
        const b = parseInt(bStr, 10)
        if (a <= 0 || b <= 0 || a > totalPages || b > totalPages) throw new Error('range')
        if (a > b) return { ok: false, code: 'INPUT_INVALID_RANGE', message: '逆順範囲' }
        for (let n = a; n <= b; n++) if (!seen.has(n)) { seen.add(n); result.push(n) }
      } else {
        return { ok: false, code: 'INPUT_SYNTAX', message: '文法エラー' }
      }
    }
  } catch {
    return { ok: false, code: 'INPUT_INVALID_RANGE', message: '不正な範囲/存在しないページ' }
  }
  // build normalized string like 1-3,5
  let norm = ''
  if (result.length) {
    let start = result[0]
    let prev = result[0]
    for (let i = 1; i <= result.length; i++) {
      const cur = result[i]
      if (cur !== prev + 1) {
        norm += (norm ? ',' : '') + (start === prev ? `${start}` : `${start}-${prev}`)
        start = cur
      }
      prev = cur
    }
  }
  return { ok: true, pages: result, norm }
}
