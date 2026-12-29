import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 4317)

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}/llamaterm/`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Tests run against the production build, never a server left over from before.
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}/llamaterm/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
