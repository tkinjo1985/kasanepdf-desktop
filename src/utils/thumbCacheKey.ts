const INVALID_FINGERPRINTS = new Set(['', 'null', 'undefined'])

async function computeSha256Hex(data: Uint8Array): Promise<string | null> {
  const subtle = (globalThis.crypto && 'subtle' in globalThis.crypto) ? globalThis.crypto.subtle : null
  if (!subtle) return null
  try {
    const hashBuffer = await subtle.digest('SHA-256', data as Uint8Array<ArrayBuffer>)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}

export async function buildThumbCacheKey(params: { data: Uint8Array; fingerprint?: string | null; fallbackId: string }): Promise<string> {
  const parts: string[] = []
  const fp = typeof params.fingerprint === 'string' ? params.fingerprint.trim() : ''
  if (fp && !INVALID_FINGERPRINTS.has(fp.toLowerCase())) {
    parts.push(`fp:${fp}`)
  }
  const digest = await computeSha256Hex(params.data)
  if (digest) {
    parts.push(`sha256:${digest}`)
  }
  if (parts.length === 0) {
    parts.push(`file:${params.fallbackId}`)
  }
  return parts.join('|')
}
