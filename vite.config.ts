import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// `npm run dev:lan` (mode "lan") serves over self-signed HTTPS so the microphone
// works when the app is opened from another device on the local network.
// Plain `npm run dev` stays on http://localhost, which is already a secure context.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'lan' ? [basicSsl()] : [])],
}))
