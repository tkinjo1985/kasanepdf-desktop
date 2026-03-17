import { create } from 'zustand'
import { kvGet, kvSet } from '../utils/idbKv'
import { fetchTrialFromFirestore, commitTrialToFirestore } from '../utils/firestoreTrial'

type TrialData = {
  date: string // YYYY-MM-DD
  usedFeatures: string[]
}

type TrialState = {
  usedFeatures: string[]
  pendingFeature: string | null
  pendingUid: string | null
  /** Check if a trial use is available for a specific feature today (login required) */
  canUseTrial: (feature: string, uid?: string | null) => boolean
  /** Consume one trial use for a feature. Returns true if successful. */
  useTrial: (feature: string, uid?: string | null) => boolean
  /** Grant a pending trial (does not consume yet) */
  grantTrial: (feature: string, uid: string) => void
  /** Commit the pending trial (actually consume it) */
  commitPendingTrial: () => void
  /** Clear pending trial without consuming */
  clearPendingTrial: () => void
  /** Check if a feature has a pending trial grant */
  hasPendingTrial: (feature: string) => boolean
  /** Refresh state from storage (call on mount or auth change) */
  refresh: (uid?: string | null) => void
}

function getTodayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getStorageKey(uid: string): string {
  return `kasanepdf_trial_${uid}`
}

function loadTrialData(uid?: string | null): TrialData {
  if (!uid) return { date: getTodayKey(), usedFeatures: [] }
  try {
    const raw = localStorage.getItem(getStorageKey(uid))
    if (raw) {
      const data = JSON.parse(raw) as TrialData
      if (data.date !== getTodayKey()) {
        return { date: getTodayKey(), usedFeatures: [] }
      }
      return {
        date: data.date,
        usedFeatures: Array.isArray(data.usedFeatures) ? data.usedFeatures : [],
      }
    }
  } catch {
    // ignore
  }
  return { date: getTodayKey(), usedFeatures: [] }
}

function getIdbKey(uid: string): string {
  return `trial_${uid}`
}

function saveTrialData(uid: string | null | undefined, data: TrialData): void {
  if (!uid) return
  try {
    localStorage.setItem(getStorageKey(uid), JSON.stringify(data))
  } catch {
    // ignore
  }
  // Best-effort async persist to IDB
  kvSet(getIdbKey(uid), data).catch(() => {})
}

async function loadTrialDataAsync(uid: string): Promise<TrialData> {
  const today = getTodayKey()
  const ls = loadTrialData(uid)
  const idb = await kvGet<TrialData>(getIdbKey(uid))

  if (!idb || idb.date !== today) return ls

  // usedFeaturesが多い方を採用（改ざんで減らされた場合を検出）
  if (idb.usedFeatures.length >= ls.usedFeatures.length) {
    try { localStorage.setItem(getStorageKey(uid), JSON.stringify(idb)) } catch {}
    return idb
  }
  return ls
}

export const useTrial = create<TrialState>((set, get) => ({
  usedFeatures: [],
  pendingFeature: null,
  pendingUid: null,

  canUseTrial: (feature: string, uid?: string | null) => {
    if (!uid) return false
    const data = loadTrialData(uid)
    return !data.usedFeatures.includes(feature)
  },

  useTrial: (feature: string, uid?: string | null) => {
    if (!uid) return false
    const data = loadTrialData(uid)
    if (data.usedFeatures.includes(feature)) return false
    const newData: TrialData = {
      date: getTodayKey(),
      usedFeatures: [...data.usedFeatures, feature],
    }
    saveTrialData(uid, newData)
    set({ usedFeatures: newData.usedFeatures })
    return true
  },

  grantTrial: (feature: string, uid: string) => {
    set({ pendingFeature: feature, pendingUid: uid })
  },

  commitPendingTrial: () => {
    const { pendingFeature, pendingUid } = get()
    if (pendingFeature && pendingUid) {
      get().useTrial(pendingFeature, pendingUid)
      // Firestore に消費記録を非同期書き込み
      commitTrialToFirestore(pendingUid, pendingFeature).catch((err) => {
        console.warn('Trial Firestore commit failed:', err)
      })
    }
    set({ pendingFeature: null, pendingUid: null })
  },

  clearPendingTrial: () => {
    set({ pendingFeature: null, pendingUid: null })
  },

  hasPendingTrial: (feature: string) => {
    return get().pendingFeature === feature
  },

  refresh: (uid?: string | null) => {
    const data = loadTrialData(uid)
    set({ usedFeatures: data.usedFeatures })

    // 非同期でIDB照合し、localStorageが改ざんされていれば復元
    if (uid) {
      loadTrialDataAsync(uid).then(idbData => {
        if (idbData.usedFeatures.length > data.usedFeatures.length) {
          set({ usedFeatures: idbData.usedFeatures })
        }
      })

      // Firestore から消費記録を取得しローカルとマージ
      fetchTrialFromFirestore(uid).then(remoteFeatures => {
        const current = loadTrialData(uid)
        const merged = [...new Set([...current.usedFeatures, ...remoteFeatures])]
        if (merged.length > current.usedFeatures.length) {
          const newData: TrialData = { date: getTodayKey(), usedFeatures: merged }
          saveTrialData(uid, newData)
          set({ usedFeatures: merged })
        }
      }).catch(() => { /* オフライン時は無視 */ })
    }
  },
}))
