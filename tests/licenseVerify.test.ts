import { describe, it, expect } from 'vitest'
import { verifyLicense } from '../src/utils/licenseVerify'
import * as ed from '@noble/ed25519'
import { sha512 } from '@noble/hashes/sha512'

function b64url(u8: Uint8Array) {
  return Buffer.from(u8).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/,'')
}

describe('verifyLicense (dev key)', () => {
  it('accepts a valid dev-signed token', async () => {
    // Ensure hash for noble
    // @ts-ignore
    ed.etc.sha512Sync = (m: Uint8Array) => sha512(m)
    const header = { alg: 'EdDSA', kid: 'dev', typ: 'LJC' }
    const now = Math.floor(Date.now()/1000)
    const payload: any = {
      aud: 'kasanepdf', iat: now, nbf: now - 5, exp: now + 3600,
      plan: 'pro', features: ['flatten','strip_js'], ver: 1,
    }
    const h = b64url(new TextEncoder().encode(JSON.stringify(header)))
    const p = b64url(new TextEncoder().encode(JSON.stringify(payload)))
    const msg = new TextEncoder().encode(`${h}.${p}`)
    // dev secret key from scripts/sign-license.mjs
    const sk = Buffer.from('9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08','hex')
    const sig = await ed.sign(msg, sk)
    const s = b64url(sig)
    const token = `LJC:${h}.${p}.${s}`
    const ent = await verifyLicense(token)
    expect(ent.plan).toBe('pro')
    expect(ent.features).toContain('flatten')
  })
})

