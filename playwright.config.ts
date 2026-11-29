import { defineConfig, devices } from '@playwright/test'

const PORT = 5199

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Headless Firefox renders on the CPU; too many parallel pages starve it and time out.
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    // Still backdrop: headless Firefox paints on the CPU and the drifting lights slow it down.
    contextOptions: { reducedMotion: 'reduce' },
  },
  // Main targets: Chrome/Edge (Chromium) and Zen (Firefox engine).
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  // Test the production build: closer to what ships, and it does not collide with
  // Vite's one-dev-server-per-project lock while `npm run dev` is open.
  webServer: {
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    // Production build + preview; allow for a busy machine.
    timeout: 180_000,
  },
})
