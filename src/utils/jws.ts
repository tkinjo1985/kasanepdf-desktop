// Minimal JWS-like utilities for EdDSA (Ed25519)
// Token format: base64url(header).base64url(payload).base64url(signature)
// header: { alg: 'EdDSA', kid: 'k1', typ?: 'LJC' }

function toBase64(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (b64.length % 4)) % 4
  return b64 + '='.repeat(padLen)
}

export function base64urlDecode(input: string): Uint8Array {
  const b64 = toBase64(input)
  const str = typeof atob === 'function'
    ? atob(b64)
    : ((globalThis as any).Buffer ? (globalThis as any).Buffer.from(b64, 'base64').toString('binary') : '')
  const out = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i)
  return out
}

function base64urlToString(input: string): string {
  const b64 = toBase64(input)
  if (typeof atob === 'function') {
    try { return atob(b64) } catch {}
  }
  // Fallback via bytes + TextDecoder
  try { return new TextDecoder().decode(base64urlDecode(input)) } catch {}
  // Last resort: return binary string from Buffer-like path
  try {
    const G = (globalThis as any)
    if (G.Buffer) return G.Buffer.from(b64, 'base64').toString('utf8')
  } catch {}
  return ''
}

export function parseJws(token: string) {
  // Normalize invisible characters and full-width punctuation
  const cleaned = token
    .trim()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\s\r\n\t]+/g, '')
    .replace(/^ＬＪＣ：/i, 'LJC:')
    .replace(/^LJC:/i, '')
    .replace(/：/g, ':')
    .replace(/．/g, '.')
    .replace(/＿/g, '_')
    .replace(/－/g, '-')
    .replace(/／/g, '/')
  const parts = cleaned.split('.')
  if (parts.length !== 3) throw jwsError('FORMAT', 'Invalid token format')
  const [h, p, s] = parts
  let header: any
  let payload: any
  try {
    const hs = base64urlToString(h).replace(/^\uFEFF/, '')
    header = JSON.parse(hs)
  } catch {
    throw jwsError('HEADER', 'Invalid header')
  }
  try {
    const ps = base64urlToString(p).replace(/^\uFEFF/, '')
    payload = JSON.parse(ps)
  } catch {
    throw jwsError('PAYLOAD', 'Invalid payload')
  }
  const sig = base64urlDecode(s)
  return { header, payload, sig, signingInput: new TextEncoder().encode(`${h}.${p}`) }
}

export function jwsError(code: string, message: string) {
  const e: any = new Error(message)
  e.code = `LICENSE_${code}`
  return e
}
