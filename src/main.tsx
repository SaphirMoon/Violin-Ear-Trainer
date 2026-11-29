import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App.tsx'
import { supportsLiquidGlass } from './ui/liquid.ts'

if (supportsLiquidGlass()) document.documentElement.dataset.liquid = ''

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
