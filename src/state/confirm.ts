import { create } from 'zustand'

type ConfirmState = {
  open: boolean
  message: string
  resolve: ((v: boolean) => void) | null
  confirm: (message: string) => Promise<boolean>
  respond: (value: boolean) => void
}

export const useConfirm = create<ConfirmState>((set, get) => ({
  open: false,
  message: '',
  resolve: null,
  confirm: (message) => new Promise<boolean>(resolve => {
    set({ open: true, message, resolve })
  }),
  respond: (value) => {
    const { resolve } = get()
    resolve?.(value)
    set({ open: false, message: '', resolve: null })
  },
}))
