export type Entitlements = {
  plan: 'free' | 'pro'
  features: string[]
  ver: 1
}

const KEY = 'entitlements@v1'
let cached: Entitlements | null = null

// Async IDB-backed helpers (dual-write with localStorage during MVP)
import { kvGet, kvSet } from './idbKv'

export function getEntitlements(): Entitlements {
  try {
    // Prefer in-memory cache, then localStorage. IDB is handled asynchronously.
    if (cached) return cached
    const raw = localStorage.getItem(KEY)
    if (!raw) return { plan: 'free', features: [], ver: 1 }
    const parsed = JSON.parse(raw)
    // minimal shape validation
    if (!parsed || typeof parsed !== 'object') return { plan: 'free', features: [], ver: 1 }
    const plan = parsed.plan === 'pro' ? 'pro' : 'free'
    const features = Array.isArray(parsed.features) ? parsed.features.filter((x: any) => typeof x === 'string') : []
    const e = { plan, features, ver: 1 } as Entitlements
    cached = e
    return e
  } catch {
    return { plan: 'free', features: [], ver: 1 }
  }
}

export function setEntitlements(e: Entitlements) {
  try { localStorage.setItem(KEY, JSON.stringify(e)); cached = e } catch {}
  // Best-effort async persist to IDB
  kvSet(KEY, e).catch(() => {})
}

export const hasFeature = (tag: string) => getEntitlements().features.includes(tag)

// Migration: copy from localStorage to IDB if absent; also hydrate cache from IDB if it exists.
export async function ensureEntitlementsMigrated(): Promise<void> {
  try {
    const idbVal = await kvGet<Entitlements>(KEY)
    if (idbVal && (idbVal.plan === 'free' || idbVal.plan === 'pro')) {
      // Hydrate cache and localStorage from IDB (source of truth in v1.1+)
      cached = idbVal
      try { localStorage.setItem(KEY, JSON.stringify(idbVal)) } catch {}
      return
    }
    // If IDB empty but localStorage has data, migrate
    const lsRaw = localStorage.getItem(KEY)
    if (lsRaw) {
      const parsed = JSON.parse(lsRaw)
      const plan = parsed?.plan === 'pro' ? 'pro' : 'free'
      const features = Array.isArray(parsed?.features) ? parsed.features.filter((x: any) => typeof x === 'string') : []
      const e: Entitlements = { plan, features, ver: 1 }
      await kvSet(KEY, e)
      cached = e
    }
  } catch {
    // ignore
  }
}
