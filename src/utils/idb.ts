// Minimal IndexedDB helpers for thumbnail LRU cache

const DB_NAME = 'kasanepdf@v1'
const STORE = 'thumbs'
const DB_VERSION = 2
const MAX_ENTRIES = 400

type ThumbEntry = { key: string; dataURL: string; ts: number }

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('IDB_UNAVAILABLE'))
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        const os = db.createObjectStore(STORE, { keyPath: 'key' })
        os.createIndex('ts', 'ts')
      }
      // Ensure generic KV store exists for app settings (e.g., entitlements)
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv', { keyPath: 'key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('IDB_OPEN_FAIL'))
  })
}

export async function thumbsGet(key: string): Promise<string | null> {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const store = tx.objectStore(STORE)
      const getReq = store.get(key)
      getReq.onsuccess = () => {
        const val = getReq.result as ThumbEntry | undefined
        resolve(val?.dataURL || null)
      }
      getReq.onerror = () => reject(getReq.error)
    })
  } catch {
    return null
  }
}

export async function thumbsPut(key: string, dataURL: string): Promise<void> {
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      store.put({ key, dataURL, ts: Date.now() } as ThumbEntry)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    // prune async
    prune(db).catch(() => {})
  } catch {
    // ignore
  }
}

async function prune(db: IDBDatabase) {
  // If entries exceed MAX_ENTRIES, delete oldest by ts
  const count = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const req = store.count()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  if (count <= MAX_ENTRIES) return
  const needDelete = count - MAX_ENTRIES
  const oldestKeys: string[] = await new Promise((resolve, reject) => {
    const keys: string[] = []
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const idx = store.index('ts')
    const cursorReq = idx.openCursor()
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result
      if (cursor && keys.length < needDelete) {
        keys.push((cursor.value as ThumbEntry).key)
        cursor.continue()
      } else {
        resolve(keys)
      }
    }
    cursorReq.onerror = () => reject(cursorReq.error)
  })
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    oldestKeys.forEach(k => store.delete(k))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
