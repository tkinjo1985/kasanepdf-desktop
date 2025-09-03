import { create } from 'zustand'

type ExportState = {
  exporting: boolean
  total: number
  done: number
  message?: string
  cancel: boolean
  start: (total: number, message?: string) => void
  onPage: (done: number, total: number) => void
  requestCancel: () => void
  finish: () => void
}

export const useExport = create<ExportState>((set) => ({
  exporting: false,
  total: 0,
  done: 0,
  message: undefined,
  cancel: false,
  start: (total, message) => set({ exporting: true, total, done: 0, message, cancel: false }),
  onPage: (done, total) => set({ done, total }),
  requestCancel: () => set({ cancel: true }),
  finish: () => set({ exporting: false, total: 0, done: 0, message: undefined, cancel: false }),
}))

