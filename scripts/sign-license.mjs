#!/usr/bin/env node
// Ed25519 JWS-like license signer for kasanepdf (DEV ONLY)
// Usage examples:
//  node scripts/sign-license.mjs --plan pro --features flatten,sanitize_embeds --days 30 --sub user@example.com
//  node scripts/sign-license.mjs --free
//  node scripts/sign-license.mjs --plan pro --features flatten,strip_js --no-exp   # perpetual

import * as ed from '@noble/ed25519'
import { createHash } from 'node:crypto'

// noble-ed25519 requires sha512 in Node
ed.etc.sha512Sync = (m) => createHash('sha512').update(Buffer.from(m)).digest()

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/)
  if (m) return [m[1], m[2] ?? 'true']
  return [a, true]
}))

const base64url = (u8) => Buffer.from(u8).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const enc = (obj) => base64url(Buffer.from(JSON.stringify(obj)))

// DEV secret key (hex). Matches PUBLIC_KEYS.dev in src/utils/licenseVerify.ts
const SK_HEX = process.env.KASANEPDF_DEV_SK_HEX || '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'
const KID = args.kid || 'dev'
const AUD = args.aud || process.env.VITE_LICENSE_AUD || 'kasanepdf'

const now = Math.floor(Date.now() / 1000)
const iat = now
const nbf = now - 5
const noExp = (args['no-exp'] !== undefined) || (args.noexp !== undefined) || (args.perpetual !== undefined)
let exp = undefined
if (!noExp) {
  const dRaw = Number.parseInt(args.days ?? '')
  const d = Number.isFinite(dRaw) && dRaw > 0 ? dRaw : 30
  exp = now + d * 24 * 60 * 60
}

// Plan & features
const free = !!args.free
const plan = free ? 'free' : (args.plan || 'pro')
const features = free ? [] : String(args.features || 'flatten,sanitize_embeds,strip_js,batch_process').split(',').map(s=>s.trim()).filter(Boolean)

const payload = {
  aud: AUD,
  iat,
  nbf,
  plan,
  features,
  ver: 1,
}
if (exp) payload.exp = exp
if (args.sub) payload.sub = String(args.sub)
if (args.iss) payload.iss = String(args.iss)

const header = { alg: 'EdDSA', kid: KID, typ: 'LJC' }
const h = enc(header)
const p = enc(payload)
const signingInput = Buffer.from(`${h}.${p}`)

const sk = Buffer.from(SK_HEX, 'hex')
const sig = await ed.sign(signingInput, sk)
const s = base64url(sig)
const token = `LJC:${h}.${p}.${s}`
console.log(token)
