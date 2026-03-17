import { create } from 'zustand'

export type Overlay = 'help' | 'privacy' | 'terms' | 'tokushoho' | 'settings' | null

interface UiLayoutState {
  leftOpen: boolean
  rightOpen: boolean
  overlay: Overlay
  toggleLeft: () => void
  toggleRight: () => void
  closeAll: () => void
  openOverlay: (o: NonNullable<Overlay>) => void
  closeOverlay: () => void
}

export const useUiLayout = create<UiLayoutState>((set) => ({
  leftOpen: false,
  rightOpen: false,
  overlay: null,
  toggleLeft: () => set((s) => ({ leftOpen: !s.leftOpen, rightOpen: false })),
  toggleRight: () => set((s) => ({ rightOpen: !s.rightOpen, leftOpen: false })),
  closeAll: () => set({ leftOpen: false, rightOpen: false, overlay: null }),
  openOverlay: (o) => set({ overlay: o }),
  closeOverlay: () => set({ overlay: null }),
}))
