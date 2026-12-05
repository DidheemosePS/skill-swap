import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/chivo/400.css'
import '@fontsource/chivo/500.css'
import '@fontsource/chivo/600.css'
import '@fontsource/chivo-mono/400.css'
import '@fontsource/chivo-mono/500.css'
import './styles/globals.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
