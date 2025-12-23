import { hasFeature } from './entitlements'
import { usePaywall } from '../state/paywall'
import { useTrial } from '../state/trial'

export function guard(feature: string, onOk: () => void) {
  if (hasFeature(feature)) return onOk()
  try {
    // Pass onOk as the trial callback so user can use trial from paywall
    usePaywall.getState().openPaywall(feature, onOk)
  } catch {
    // Fallback: open without tag
    try { usePaywall.getState().openPaywall() } catch {}
  }
}

/**
 * Try to use a trial for a Pro feature.
 * Returns true if the trial was used (or user has the feature), false if no trial available.
 */
export function tryUseTrial(feature: string, onOk: () => void): boolean {
  if (hasFeature(feature)) {
    onOk()
    return true
  }
  const trial = useTrial.getState()
  if (trial.useTrial()) {
    onOk()
    return true
  }
  return false
}

/**
 * Check if a trial is available (without consuming it)
 */
export function canUseTrial(): boolean {
  return useTrial.getState().canUseTrial()
}

export function openPaywall(feature?: string, onTrialCallback?: () => void) {
  try { usePaywall.getState().openPaywall(feature, onTrialCallback) } catch {}
}

