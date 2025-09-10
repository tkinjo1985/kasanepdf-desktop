/**
 * Google Analytics (gtag) loader – disabled by default.
 * Enable by setting VITE_ENABLE_ANALYTICS=true and VITE_GA_ID in env.
 * Note: To actually send data, you must also relax CSP to allow
 * - script-src https://www.googletagmanager.com
 * - connect-src https://www.google-analytics.com https://region1.google-analytics.com
 */

declare global {
  interface Window {
    dataLayer: any[]
    gtag?: (...args: any[]) => void
  }
}

const ENABLED = String(import.meta.env.VITE_ENABLE_ANALYTICS || '').toLowerCase() === 'true'
const DEBUG = String(import.meta.env.VITE_GA_DEBUG || '').toLowerCase() === 'true'
const GA_ID = (import.meta.env.VITE_GA_ID as string) || ''

export function initAnalytics() {
  if (!ENABLED) {
    // eslint-disable-next-line no-console
    console.debug('[analytics] disabled (set VITE_ENABLE_ANALYTICS=true to enable)')
    return
  }
  if (!GA_ID) {
    // eslint-disable-next-line no-console
    console.warn('[analytics] GA measurement ID missing (set VITE_GA_ID=G-XXXXXXXXXX)')
    return
  }

  // Avoid double-initialization
  if (window.gtag) return

  // Inject the gtag script tag into <head>
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
  document.head.appendChild(s)

  // Define gtag and initial config
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag(){
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', GA_ID, { debug_mode: DEBUG })
}

export function track(event: string, params?: Record<string, any>) {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', event, params)
    }
  } catch {
    // no-op
  }
}

// Auto-init as a side effect of import
try {
  initAnalytics()
} catch (e) {
  // Swallow errors to avoid breaking the app if CSP blocks
  // or the network is unavailable.
  // eslint-disable-next-line no-console
  console.debug('[analytics] init skipped or failed:', e)
}
