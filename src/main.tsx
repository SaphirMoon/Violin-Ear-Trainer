import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App.tsx'
import { loadViolinSamples } from './audio/samples.ts'
import { guardAgainstForeignDomChanges } from './ui/domGuard.ts'
import { applyTheme, cachedThemePreference } from './ui/theme.ts'

// Translate-on-hover extensions swap text nodes; without this the page crashes on the next render.
guardAgainstForeignDomChanges()

// Paint the remembered theme before settings load from IndexedDB, so there is no flash.
applyTheme(cachedThemePreference())
// Start decoding the recorded violin early so the first note can use it.
void loadViolinSamples()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
