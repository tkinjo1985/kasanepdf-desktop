import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import { App } from './ui/App'
import { initI18n } from './i18n'
import './analytics'
import { maybeClearCacheOnTop } from './utils/cacheBuster'

async function bootstrap() {
  await initI18n()
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
  // Register the Service Worker after the app mounts (prod only)
  if (!import.meta.env.DEV) {
    import('./sw-register').catch(() => {/* no-op */})
  }
}

// On first root visit, clear caches and reload. Otherwise, bootstrap normally.
if (!maybeClearCacheOnTop()) {
  bootstrap()
}
