import { collection, addDoc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'

const PRICE_ID = import.meta.env.VITE_STRIPE_PRICE_ID || ''

export async function createCheckoutSession(uid: string): Promise<void> {
  const docRef = await addDoc(
    collection(db, 'customers', uid, 'checkout_sessions'),
    {
      price: PRICE_ID,
      success_url: window.location.origin,
      cancel_url: window.location.href,
      mode: 'payment',
    },
  )

  return new Promise((resolve, reject) => {
    const unsub = onSnapshot(docRef, (snap) => {
      const data = snap.data()
      if (data?.error) {
        unsub()
        reject(new Error(data.error.message))
      }
      if (data?.url) {
        unsub()
        window.location.assign(data.url)
        resolve()
      }
    })
    setTimeout(() => { unsub(); reject(new Error('Checkout session timeout')) }, 30000)
  })
}

export async function getCustomerPortalUrl(uid: string): Promise<string> {
  const { getFunctions, httpsCallable } = await import('firebase/functions')
  const functions = getFunctions(undefined, 'asia-northeast1')
  const createPortalLink = httpsCallable(functions, 'ext-firestore-stripe-payments-createPortalLink')
  const { data } = await createPortalLink({ returnUrl: window.location.origin })
  return (data as { url: string }).url
}
