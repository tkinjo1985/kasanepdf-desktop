import { create } from 'zustand'
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { auth, googleProvider } from '../utils/firebase'
import { useEntitlements, subscribeToEntitlements } from './entitlements'
import { useTrial } from './trial'

type AuthState = {
  user: User | null
  loading: boolean
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  _init: () => () => void
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,

  signIn: async () => {
    await signInWithPopup(auth, googleProvider)
  },

  signOut: async () => {
    await fbSignOut(auth)
  },

  _init: () => {
    let firstFire = true
    let unsubEntitlements: (() => void) | null = null

    return onAuthStateChanged(auth, (user) => {
      set({ user, loading: false })

      // Clean up previous entitlements subscription
      if (unsubEntitlements) {
        unsubEntitlements()
        unsubEntitlements = null
      }

      if (user) {
        // Subscribe to Firestore payments for entitlements
        unsubEntitlements = subscribeToEntitlements(user.uid)
        // Refresh trial data for this user
        useTrial.getState().refresh(user.uid)
      } else if (!firstFire) {
        // Reset entitlements on logout (skip initial null)
        useEntitlements.getState().apply({ plan: 'free', features: [], ver: 1 })
      }

      firstFire = false
    })
  },
}))
