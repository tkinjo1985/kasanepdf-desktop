import { create } from 'zustand'

const STORAGE_KEY = 'kasanepdf_trial'
const DAILY_LIMIT = 1

type TrialData = {
  date: string // YYYY-MM-DD
  used: number
}

type TrialState = {
  remaining: number
  /** Check if a trial use is available today */
  canUseTrial: () => boolean
  /** Consume one trial use. Returns true if successful. */
  useTrial: () => boolean
  /** Refresh remaining count from storage (call on mount) */
  refresh: () => void
}

function getTodayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function loadTrialData(): TrialData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const data = JSON.parse(raw) as TrialData
      // If it's a new day, reset
      if (data.date !== getTodayKey()) {
        return { date: getTodayKey(), used: 0 }
      }
      return data
    }
  } catch {
    // ignore
  }
  return { date: getTodayKey(), used: 0 }
}

function saveTrialData(data: TrialData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // ignore
  }
}

export const useTrial = create<TrialState>((set, get) => ({
  remaining: DAILY_LIMIT - loadTrialData().used,

  canUseTrial: () => {
    const data = loadTrialData()
    return data.used < DAILY_LIMIT
  },

  useTrial: () => {
    const data = loadTrialData()
    if (data.used >= DAILY_LIMIT) {
      return false
    }
    const newData = { date: getTodayKey(), used: data.used + 1 }
    saveTrialData(newData)
    set({ remaining: DAILY_LIMIT - newData.used })
    return true
  },

  refresh: () => {
    const data = loadTrialData()
    set({ remaining: DAILY_LIMIT - data.used })
  },
}))
