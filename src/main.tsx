import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { iniciarReporteDeErrores } from './services/monitoreo/reportar'
import './styles/index.css'

iniciarReporteDeErrores()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
