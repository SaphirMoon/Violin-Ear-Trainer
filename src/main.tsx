import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App.tsx'
import { loadViolinSamples } from './audio/samples.ts'
import { applyTheme, cachedThemePreference } from './ui/theme.ts'

// Paint the remembered theme before settings load from IndexedDB, so there is no flash.
applyTheme(cachedThemePreference())
// Start decoding the recorded violin early so the first note can use it.
void loadViolinSamples()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
