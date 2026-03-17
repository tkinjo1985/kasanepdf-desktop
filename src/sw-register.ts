import { useSwUpdate } from './state/swUpdate'

// 開発時はSWを登録しない（予期せぬキャッシュ/Fetch干渉を回避）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  })
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) {
        useSwUpdate.getState().setWaiting(reg)
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing
        if (!installing) return
        installing.addEventListener('statechange', () => {
          if (reg.waiting && navigator.serviceWorker.controller) {
            useSwUpdate.getState().setWaiting(reg)
          }
        })
      })
    }).catch((err) => { console.warn('[SW] registration failed:', err) })
  })
}
