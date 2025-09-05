import { hasFeature } from './entitlements'
import { usePaywall } from '../state/paywall'

export function guard(feature: string, onOk: () => void) {
  if (hasFeature(feature)) return onOk()
  try {
    usePaywall.getState().openPaywall(feature)
  } catch {
    // Fallback: open without tag
    try { usePaywall.getState().openPaywall() } catch {}
  }
}

export function openPaywall(feature?: string) {
  try { usePaywall.getState().openPaywall(feature) } catch {}
}

