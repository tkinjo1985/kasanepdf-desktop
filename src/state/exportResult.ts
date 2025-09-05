import { create } from 'zustand'

export type ExportOutcome = {
  filename: string
  outBytes: number
  baseBytes?: number
  attempted: number
  added: number
  notes?: string[]
}

type ExportResultState = {
  open: boolean
  outcome?: ExportOutcome
  show: (o: ExportOutcome) => void
  close: () => void
}

export const useExportResult = create<ExportResultState>((set) => ({
  open: false,
  outcome: undefined,
  show: (o) => set({ open: true, outcome: o }),
  close: () => set({ open: false, outcome: undefined }),
}))
