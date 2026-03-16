import { create } from 'zustand'

type PasswordPromptState = {
  open: boolean
  filename: string
  isRetry: boolean
  resolve: ((v: string | null) => void) | null
  prompt: (filename: string, isRetry: boolean) => Promise<string | null>
  respond: (password: string | null) => void
}

export const usePasswordPrompt = create<PasswordPromptState>((set, get) => ({
  open: false,
  filename: '',
  isRetry: false,
  resolve: null,
  prompt: (filename, isRetry) => new Promise<string | null>(resolve => {
    set({ open: true, filename, isRetry, resolve })
  }),
  respond: (password) => {
    const { resolve } = get()
    resolve?.(password)
    set({ open: false, filename: '', isRetry: false, resolve: null })
  },
}))
