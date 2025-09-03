import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import { App } from './ui/App'
import { initI18n } from './i18n'
import './sw-register'
import './analytics'

async function bootstrap() {
  await initI18n()
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

bootstrap()
