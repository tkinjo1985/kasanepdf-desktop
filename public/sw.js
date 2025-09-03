const APP_SHELL_CACHE = 'app-shell-v1'
const RUNTIME_CACHE = 'runtime-v1'

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/locales/en/common.json',
  '/locales/ja/common.json',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_SHELL_CACHE)
    try { await cache.addAll(APP_SHELL_URLS) } catch {}
    // stay in waiting until clients trigger SKIP_WAITING
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// Placeholder: runtime caching can be added later per spec
// Block cross-origin requests; allow same-origin only
self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  const sameOrigin = url.origin === self.location.origin
  if (!sameOrigin) {
    event.respondWith(new Response('Blocked by Service Worker', { status: 403, statusText: 'Forbidden' }))
    return
  }

  // App Shell for navigations
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(APP_SHELL_CACHE)
      const cached = await cache.match('/index.html')
      const fetchPromise = fetch(req).then(async (res) => {
        // update shell if index.html
        try { if (url.pathname === '/' || url.pathname.endsWith('index.html')) await cache.put('/index.html', res.clone()) } catch {}
        return res
      }).catch(() => cached)
      return cached || fetchPromise
    })())
    return
  }

  // Static/runtime cache for assets (same-origin)
  if (req.method === 'GET') {
    const pathname = url.pathname
    const cacheable = pathname.startsWith('/assets/') || pathname.startsWith('/pdfjs/') || pathname.startsWith('/locales/') || pathname.endsWith('.webmanifest')
    if (cacheable) {
      event.respondWith((async () => {
        const cache = await caches.open(RUNTIME_CACHE)
        const hit = await cache.match(req)
        if (hit) return hit
        try {
          const res = await fetch(req)
          if (res && res.ok) { try { await cache.put(req, res.clone()) } catch {} }
          return res
        } catch (e) {
          return new Response('Offline', { status: 503, statusText: 'Offline' })
        }
      })())
      return
    }
  }

  // pass-through
  event.respondWith(fetch(req))
})
// Allow page to trigger immediate activation
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})
