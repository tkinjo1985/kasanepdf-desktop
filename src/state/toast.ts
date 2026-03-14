import { create } from 'zustand'

type ToastType = 'info' | 'error'

type ToastState = {
  message: string | null
  type: ToastType
  seq: number
  show: (message: string, type?: ToastType, ms?: number) => void
  error: (message: string, ms?: number) => void
  hide: () => void
}

export const useToast = create<ToastState>((set, get) => ({
  message: null,
  type: 'info',
  seq: 0,
  show: (message, type = 'info', ms = 4000) => {
    const id = get().seq + 1
    set({ message, type, seq: id })
    if (ms > 0) setTimeout(() => { if (get().seq === id) set({ message: null }) }, ms)
  },
  error: (message, ms = 5000) => get().show(message, 'error', ms),
  hide: () => set({ message: null })
}))

