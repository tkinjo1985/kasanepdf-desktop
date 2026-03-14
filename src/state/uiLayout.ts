import { create } from 'zustand'

interface UiLayoutState {
  leftOpen: boolean
  rightOpen: boolean
  toggleLeft: () => void
  toggleRight: () => void
  closeAll: () => void
}

export const useUiLayout = create<UiLayoutState>((set) => ({
  leftOpen: false,
  rightOpen: false,
  toggleLeft: () => set((s) => ({ leftOpen: !s.leftOpen, rightOpen: false })),
  toggleRight: () => set((s) => ({ rightOpen: !s.rightOpen, leftOpen: false })),
  closeAll: () => set({ leftOpen: false, rightOpen: false }),
}))
