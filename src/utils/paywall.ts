import { hasFeature } from './entitlements'
import { usePaywall } from '../state/paywall'
import { useTrial } from '../state/trial'
import { useAuth } from '../state/auth'

export function guard(feature: string, onOk: () => void) {
  if (hasFeature(feature) || useTrial.getState().hasPendingTrial(feature)) return onOk()

  const user = useAuth.getState().user
  if (!user) {
    // Not logged in — prompt login
    usePaywall.getState().openPaywall(feature, onOk, 'not_logged_in')
    return
  }

  const canTrial = useTrial.getState().canUseTrial(feature, user.uid)
  if (canTrial) {
    usePaywall.getState().openPaywall(feature, onOk, 'trial_available')
  } else {
    usePaywall.getState().openPaywall(feature, onOk, 'trial_exhausted')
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
  const uid = useAuth.getState().user?.uid
  const trial = useTrial.getState()
  if (trial.useTrial(feature, uid)) {
    onOk()
    return true
  }
  return false
}

/**
 * Check if a trial is available for a specific feature (without consuming it)
 */
export function canUseTrial(feature: string): boolean {
  const uid = useAuth.getState().user?.uid
  return useTrial.getState().canUseTrial(feature, uid)
}

export function openPaywall(feature?: string, onTrialCallback?: () => void) {
  try { usePaywall.getState().openPaywall(feature, onTrialCallback) } catch {}
}
