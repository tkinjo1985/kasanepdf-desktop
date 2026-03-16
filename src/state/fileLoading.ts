import { create } from 'zustand'

type FileLoadingState = {
  loading: boolean
  total: number
  done: number
  currentName?: string
  cancel: boolean
  start: (total: number) => void
  onFile: (done: number, name: string) => void
  requestCancel: () => void
  finish: () => void
}

export const useFileLoading = create<FileLoadingState>((set) => ({
  loading: false,
  total: 0,
  done: 0,
  currentName: undefined,
  cancel: false,
  start: (total) => set({ loading: true, total, done: 0, currentName: undefined, cancel: false }),
  onFile: (done, name) => set({ done, currentName: name }),
  requestCancel: () => set({ cancel: true }),
  finish: () => set({ loading: false, total: 0, done: 0, currentName: undefined, cancel: false }),
}))
