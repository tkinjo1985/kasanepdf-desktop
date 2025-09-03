import { create } from 'zustand'

type ToastType = 'info' | 'error'

type ToastState = {
  message: string | null
  type: ToastType
  show: (message: string, type?: ToastType, ms?: number) => void
  error: (message: string, ms?: number) => void
  hide: () => void
}

export const useToast = create<ToastState>((set, get) => ({
  message: null,
  type: 'info',
  show: (message, type = 'info', ms = 4000) => {
    set({ message, type })
    if (ms > 0) setTimeout(() => { if (get().message === message) set({ message: null }) }, ms)
  },
  error: (message, ms = 5000) => get().show(message, 'error', ms),
  hide: () => set({ message: null })
}))

