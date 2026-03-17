import { create } from 'zustand'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db } from '../utils/firebase'
import type { Entitlements } from '../utils/entitlements'
import { getEntitlements, setEntitlements as persistEntitlements } from '../utils/entitlements'

export const ALL_PRO_FEATURES = [
  'flatten', 'sanitize_embeds', 'strip_js', 'batch_process',
  'watermark', 'password_protect', 'page_numbering', 'image_export',
]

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
export function devUnlockPro(features: string[] = ALL_PRO_FEATURES) {
  const isDev = import.meta.env?.DEV
  if (!isDev) return
  const e: Entitlements = { plan: 'pro', features, ver: 1 }
  useEntitlements.getState().apply(e)
}

/**
 * Subscribe to Firestore payments to determine Pro status.
 * Returns an unsubscribe function.
 */
export function subscribeToEntitlements(uid: string): () => void {
  const paymentsRef = collection(db, 'customers', uid, 'payments')
  const q = query(paymentsRef, where('status', '==', 'succeeded'))

  return onSnapshot(q, (snapshot) => {
    if (!snapshot.empty) {
      const e: Entitlements = { plan: 'pro', features: [...ALL_PRO_FEATURES], ver: 1 }
      useEntitlements.getState().apply(e)
    } else {
      // No successful payments — check if currently pro from cache (don't downgrade on empty snapshot during initial load)
      const current = useEntitlements.getState().entitlements
      if (current.plan === 'pro') {
        useEntitlements.getState().apply({ plan: 'free', features: [], ver: 1 })
      }
    }
  }, () => {
    // On error, fall back to cached entitlements (offline support)
  })
}

