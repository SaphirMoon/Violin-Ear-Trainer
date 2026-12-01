import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App.tsx'
import { loadViolinSamples } from './audio/samples.ts'
import { supportsLiquidGlass } from './ui/liquid.ts'

if (supportsLiquidGlass()) document.documentElement.dataset.liquid = ''
// Start decoding the recorded violin early so the first note can use it.
void loadViolinSamples()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
