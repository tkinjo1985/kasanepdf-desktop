import * as ed from '@noble/ed25519'
import { sha512 } from '@noble/hashes/sha512'
import { parseJws, jwsError, base64urlDecode } from './jws'
import type { Entitlements } from './entitlements'

// Hard-coded public keys by KID. Replace with production keys during release.
// Keys are 32-byte Ed25519 public keys, base64url encoded.
const PUBLIC_KEYS: Record<string, string> = {
  // DEV key (for local testing only). Replace or remove for production builds.
  // Private key corresponds to scripts/sign-license.mjs (SK_HEX). Do NOT use in production.
  dev: 'Z9O16vDAv2taYC01na7MhqenQFNJDsN64I5xNgWHyHA',
  // Production key
  prod: '-Kez4k04-zA-rMZYodna0INr64OUPjCokhMV_ab2z4s',
}

const AUDIENCE = (import.meta as any).env?.VITE_LICENSE_AUD || 'kasanepdf'

type LicensePayload = {
  aud?: string
  iss?: string
  sub?: string
  iat?: number
  nbf?: number
  exp?: number
  plan?: 'free' | 'pro'
  features?: string[]
  grants?: string[]
  ver?: number
}

const ALLOWED_FEATURES = new Set(['flatten', 'sanitize_embeds', 'strip_js'])

function normalizeFeatures(p: LicensePayload): string[] {
  const src = Array.isArray(p.features) ? p.features : Array.isArray(p.grants) ? p.grants : []
  const uniq = Array.from(new Set(src.filter((x) => typeof x === 'string')))
  return uniq.filter((x) => ALLOWED_FEATURES.has(x))
}

export async function verifyLicense(token: string): Promise<Entitlements> {
  // Ensure SHA-512 implementation is available for noble-ed25519
  try {
    const g: any = globalThis as any
    if (!ed.etc.sha512Sync) {
      // Prefer sync hash from @noble/hashes (works in browsers & Node)
      ed.etc.sha512Sync = (msg: Uint8Array) => sha512(msg)
    }
    // Fallback async via WebCrypto (not used by ed25519.verify, but harmless)
    if (!ed.etc.sha512Async && g?.crypto?.subtle?.digest) {
      ed.etc.sha512Async = async (msg: Uint8Array) => new Uint8Array(await g.crypto.subtle.digest('SHA-512', msg))
    }
  } catch {}
  const { header, payload, sig, signingInput } = parseJws(token)
  if (!header || header.alg !== 'EdDSA') throw jwsError('ALG', 'Unsupported alg')
  const kid = String(header.kid || '')
  if (!kid) throw jwsError('KID', 'kid missing')
  const pubB64 = PUBLIC_KEYS[kid]
  if (!pubB64) throw jwsError('KID', 'Unknown key id')
  const pub = base64urlDecode(pubB64)
  if (pub.length !== 32) throw jwsError('KEY', 'Invalid public key length')

  // Verify signature over ASCII("base64url(header).base64url(payload)")
  const ok = await ed.verify(sig, signingInput, pub)
  if (!ok) throw jwsError('SIGNATURE', 'Signature verification failed')

  // Validate payload semantics
  const p = payload as LicensePayload
  if (p.aud && p.aud !== AUDIENCE) throw jwsError('AUD', 'Audience mismatch')
  const nowSec = Math.floor(Date.now() / 1000)
  const leeway = 120 // seconds
  if (typeof p.nbf === 'number' && nowSec + leeway < p.nbf) throw jwsError('TIME', 'Not yet valid (nbf)')
  if (typeof p.exp === 'number' && nowSec - leeway > p.exp) throw jwsError('TIME', 'Expired (exp)')
  const plan: 'free' | 'pro' = p.plan === 'pro' ? 'pro' : 'free'
  const features = plan === 'pro' ? normalizeFeatures(p) : []
  const ent: Entitlements = { plan, features, ver: 1 }
  return ent
}
