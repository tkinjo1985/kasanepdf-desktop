import { create } from 'zustand'

type PaywallState = {
  open: boolean
  featureTag?: string
  openPaywall: (featureTag?: string) => void
  closePaywall: () => void
}

export const usePaywall = create<PaywallState>((set) => ({
  open: false,
  featureTag: undefined,
  openPaywall: (featureTag) => set({ open: true, featureTag }),
  closePaywall: () => set({ open: false, featureTag: undefined }),
}))

