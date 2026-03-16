import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock idbKv
vi.mock('../src/utils/idbKv', () => ({
  kvGet: vi.fn().mockResolvedValue(undefined),
  kvSet: vi.fn().mockResolvedValue(undefined),
}))

// Provide a minimal localStorage polyfill for Node
const storage = new Map<string, string>()
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value) },
  removeItem: (key: string) => { storage.delete(key) },
  clear: () => { storage.clear() },
}
vi.stubGlobal('localStorage', localStorageMock)

const KEY = 'entitlements@v1'

// We need to reset the module-level cache between tests, so use dynamic imports
// with vi.resetModules()
let getEntitlements: typeof import('../src/utils/entitlements').getEntitlements
let setEntitlements: typeof import('../src/utils/entitlements').setEntitlements
let hasFeature: typeof import('../src/utils/entitlements').hasFeature
let ensureEntitlementsMigrated: typeof import('../src/utils/entitlements').ensureEntitlementsMigrated
let kvGet: any
let kvSet: any

beforeEach(async () => {
  storage.clear()
  vi.clearAllMocks()
  vi.resetModules()
  const mod = await import('../src/utils/entitlements')
  getEntitlements = mod.getEntitlements
  setEntitlements = mod.setEntitlements
  hasFeature = mod.hasFeature
  ensureEntitlementsMigrated = mod.ensureEntitlementsMigrated
  const idbMod = await import('../src/utils/idbKv')
  kvGet = idbMod.kvGet
  kvSet = idbMod.kvSet
})

describe('getEntitlements', () => {
  it('returns free default when localStorage is empty', () => {
    const e = getEntitlements()
    expect(e).toEqual({ plan: 'free', features: [], ver: 1 })
  })

  it('reads and parses valid stored entitlements', () => {
    localStorage.setItem(KEY, JSON.stringify({ plan: 'pro', features: ['flatten'], ver: 1 }))
    const e = getEntitlements()
    expect(e.plan).toBe('pro')
    expect(e.features).toEqual(['flatten'])
  })

  it('handles malformed JSON gracefully', () => {
    localStorage.setItem(KEY, 'not-json{{{')
    const e = getEntitlements()
    expect(e).toEqual({ plan: 'free', features: [], ver: 1 })
  })

  it('returns free for non-object parsed value', () => {
    localStorage.setItem(KEY, '"just a string"')
    const e = getEntitlements()
    expect(e).toEqual({ plan: 'free', features: [], ver: 1 })
  })

  it('filters non-string features', () => {
    localStorage.setItem(KEY, JSON.stringify({ plan: 'pro', features: ['valid', 123, null, 'also_valid'], ver: 1 }))
    const e = getEntitlements()
    expect(e.features).toEqual(['valid', 'also_valid'])
  })

  it('defaults plan to free for unknown values', () => {
    localStorage.setItem(KEY, JSON.stringify({ plan: 'enterprise', features: [], ver: 1 }))
    const e = getEntitlements()
    expect(e.plan).toBe('free')
  })
})

describe('setEntitlements', () => {
  it('persists to localStorage and calls kvSet', () => {
    setEntitlements({ plan: 'pro', features: ['strip_js'], ver: 1 })
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plan).toBe('pro')
    expect(stored.features).toContain('strip_js')
    expect(kvSet).toHaveBeenCalledWith(KEY, { plan: 'pro', features: ['strip_js'], ver: 1 })
  })

  it('getEntitlements returns updated value after set', () => {
    setEntitlements({ plan: 'pro', features: ['flatten'], ver: 1 })
    const e = getEntitlements()
    expect(e.plan).toBe('pro')
    expect(e.features).toEqual(['flatten'])
  })
})

describe('hasFeature', () => {
  it('returns true when feature is present', () => {
    setEntitlements({ plan: 'pro', features: ['flatten', 'strip_js'], ver: 1 })
    expect(hasFeature('flatten')).toBe(true)
    expect(hasFeature('strip_js')).toBe(true)
  })

  it('returns false when feature is absent', () => {
    expect(hasFeature('flatten')).toBe(false)
  })
})

describe('ensureEntitlementsMigrated', () => {
  it('hydrates from IDB when IDB has data', async () => {
    vi.mocked(kvGet).mockResolvedValueOnce({ plan: 'pro', features: ['flatten'], ver: 1 })
    await ensureEntitlementsMigrated()
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plan).toBe('pro')
    expect(getEntitlements().plan).toBe('pro')
  })

  it('migrates from localStorage to IDB when IDB is empty', async () => {
    vi.mocked(kvGet).mockResolvedValueOnce(undefined)
    localStorage.setItem(KEY, JSON.stringify({ plan: 'pro', features: ['strip_js'], ver: 1 }))
    await ensureEntitlementsMigrated()
    expect(kvSet).toHaveBeenCalledWith(KEY, expect.objectContaining({ plan: 'pro', features: ['strip_js'] }))
  })

  it('does nothing when both IDB and localStorage are empty', async () => {
    vi.mocked(kvGet).mockResolvedValueOnce(undefined)
    await ensureEntitlementsMigrated()
    expect(kvSet).not.toHaveBeenCalled()
  })
})
