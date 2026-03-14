import { create } from 'zustand'
import { useExport } from './export'

type SWState = {
  updateAvailable: boolean
  registration: ServiceWorkerRegistration | null
  setWaiting: (reg: ServiceWorkerRegistration) => void
  dismiss: () => void
  applyNow: () => void
}

let dismissTimerId: ReturnType<typeof setTimeout> | null = null

export const useSwUpdate = create<SWState>((set, get) => ({
  updateAvailable: false,
  registration: null,
  setWaiting: (registration) => set({ updateAvailable: true, registration }),
  dismiss: () => {
    set({ updateAvailable: false })
    if (dismissTimerId) { clearTimeout(dismissTimerId); dismissTimerId = null }
    // Re-prompt after ~30s of idle (no export in progress)
    const schedule = () => {
      dismissTimerId = setTimeout(() => {
        dismissTimerId = null
        const busy = useExport.getState().exporting
        const visible = document.visibilityState === 'visible'
        const reg = get().registration
        const waiting = reg?.waiting
        if (waiting && !busy && visible) {
          set({ updateAvailable: true })
        } else if (waiting) {
          // try again later
          schedule()
        }
      }, 30000)
    }
    schedule()
  },
  applyNow: () => {
    const reg = get().registration
    const waiting = reg?.waiting
    if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' })
    // reload will be handled on controllerchange in sw-register
    set({ updateAvailable: false })
  },
}))
