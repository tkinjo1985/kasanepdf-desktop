// Clear service worker caches and unregister SW on first visit to '/'
// Uses sessionStorage to avoid infinite reload loops.
export function maybeClearCacheOnTop(): boolean {
  try {
    // Only in production builds
    // Avoid dev HMR disruption
    // Vite exposes BASE_URL for sub-path deployments
    // e.g. '/app/'
    // Consider '/index.html' equivalent to top
    if (!(import.meta as any).env?.PROD) return false
    const base = ((import.meta as any).env?.BASE_URL ?? '/') as string
    const path = location.pathname
    const baseNoSlash = base.endsWith('/') ? base.slice(0, -1) : base
    const isTop = path === base || path === baseNoSlash || path === base + 'index.html'
    const alreadyCleared = sessionStorage.getItem('__CACHE_CLEARED_ONCE__') === '1'
    if (!isTop || alreadyCleared) return false

    sessionStorage.setItem('__CACHE_CLEARED_ONCE__', '1')

    ;(async () => {
      try {
        // Unregister any existing service workers
        if ('serviceWorker' in navigator) {
          try {
            const regs = await navigator.serviceWorker.getRegistrations()
            await Promise.all(regs.map(r => r.unregister()))
          } catch {}
        }
        // Clear Cache Storage (both runtime and app shell caches)
        if ('caches' in window) {
          try {
            const keys = await caches.keys()
            await Promise.all(keys.map(k => caches.delete(k)))
          } catch {}
        }
      } finally {
        // Reload to fetch fresh resources (now without SW caches)
        // Use replace() to avoid polluting history
        location.replace(location.href)
      }
    })()

    return true
  } catch {
    // Fail open if any error occurs
    return false
  }
}
