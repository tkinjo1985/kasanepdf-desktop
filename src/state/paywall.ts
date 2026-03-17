import { create } from 'zustand'

export type PaywallReason = 'not_logged_in' | 'trial_available' | 'trial_exhausted'

type PaywallState = {
  open: boolean
  featureTag?: string
  reason?: PaywallReason
  /** Callback to execute when user uses a trial */
  onTrialCallback?: () => void
  openPaywall: (featureTag?: string, onTrialCallback?: () => void, reason?: PaywallReason) => void
  closePaywall: () => void
}

export const usePaywall = create<PaywallState>((set) => ({
  open: false,
  featureTag: undefined,
  reason: undefined,
  onTrialCallback: undefined,
  openPaywall: (featureTag, onTrialCallback, reason) => set({ open: true, featureTag, onTrialCallback, reason }),
  closePaywall: () => set({ open: false, featureTag: undefined, onTrialCallback: undefined, reason: undefined }),
}))
