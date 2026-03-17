import { doc, getDoc, setDoc, arrayUnion, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'

function getTodayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function fetchTrialFromFirestore(uid: string): Promise<string[]> {
  const snap = await getDoc(doc(db, 'customers', uid, 'trial', getTodayKey()))
  if (!snap.exists()) return []
  return (snap.data().usedFeatures as string[]) ?? []
}

export async function commitTrialToFirestore(uid: string, feature: string): Promise<void> {
  await setDoc(
    doc(db, 'customers', uid, 'trial', getTodayKey()),
    { usedFeatures: arrayUnion(feature), updatedAt: serverTimestamp() },
    { merge: true },
  )
}
