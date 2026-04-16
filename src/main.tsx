import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import './index.css'
import { App } from './ui/App'
import { initI18n } from './i18n'

async function bootstrap() {
  await initI18n()
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </React.StrictMode>,
  )
}

bootstrap()
