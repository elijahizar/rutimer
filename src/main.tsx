import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { es } from './i18n/es'
import './index.css'

document.title = es.appName

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
