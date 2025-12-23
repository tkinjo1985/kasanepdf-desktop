import { create } from 'zustand'

type PaywallState = {
  open: boolean
  featureTag?: string
  /** Callback to execute when user uses a trial */
  onTrialCallback?: () => void
  openPaywall: (featureTag?: string, onTrialCallback?: () => void) => void
  closePaywall: () => void
}

export const usePaywall = create<PaywallState>((set) => ({
  open: false,
  featureTag: undefined,
  onTrialCallback: undefined,
  openPaywall: (featureTag, onTrialCallback) => set({ open: true, featureTag, onTrialCallback }),
  closePaywall: () => set({ open: false, featureTag: undefined, onTrialCallback: undefined }),
}))

