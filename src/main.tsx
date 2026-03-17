import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { App } from './ui/App'
import { initI18n } from './i18n'
import './analytics'
import { maybeClearCacheOnTop } from './utils/cacheBuster'
import { useAuth } from './state/auth'

async function bootstrap() {
  useAuth.getState()._init()
  const basename = await initI18n()
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <BrowserRouter basename={basename}>
        <App />
      </BrowserRouter>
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
