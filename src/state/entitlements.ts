import { create } from 'zustand'
import type { Entitlements } from '../utils/entitlements'
import { getEntitlements, setEntitlements as persistEntitlements } from '../utils/entitlements'

// BroadcastChannel for cross-tab entitlements updates (v1.1 behavior)
let chan: BroadcastChannel | null = null
try {
  // Use a stable channel name with version suffix
  chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('entitlements@v1') : null
} catch {
  chan = null
}

type EntitlementsState = {
  entitlements: Entitlements
  load: () => void
  apply: (e: Entitlements) => void
}

export const useEntitlements = create<EntitlementsState>((set, get) => {
  // Initialize from storage at module load time
  const initial = getEntitlements()

  // Listen for external updates
  try {
    chan?.addEventListener('message', (ev) => {
      const data = ev.data as any
      if (data && typeof data === 'object' && (data.plan === 'free' || data.plan === 'pro')) {
        set({ entitlements: data as Entitlements })
      }
    })
  } catch {}

  return {
    entitlements: initial,
    load: () => {
      try { set({ entitlements: getEntitlements() }) } catch {}
    },
    apply: (e) => {
      try { persistEntitlements(e) } catch {}
      set({ entitlements: e })
      try { chan?.postMessage(e) } catch {}
    },
  }
})

// Dev helper (no-op in builds): allow unlocking in dev only.
export function devUnlockPro(features: string[] = ['flatten','sanitize_embeds','strip_js','batch_process','watermark','password_protect','page_numbering','image_export']) {
  const isDev = import.meta.env?.DEV
  if (!isDev) return
  const e: Entitlements = { plan: 'pro', features, ver: 1 }
  useEntitlements.getState().apply(e)
}

