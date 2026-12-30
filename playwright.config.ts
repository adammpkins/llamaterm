import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 4317)
// Two runs side by side need their own port and their own build.
const OUT = process.env.E2E_OUT ?? '.e2e-dist'

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}/llamaterm/`,
    trace: 'retain-on-failure',
    // The real GPU where there is one; elsewhere WebGL is drawn in software.
    launchOptions: { args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Tests run against their own production build: dist/ may be on show somewhere.
  webServer: {
    command: `npx vue-tsc -b && npx vite build --outDir ${OUT} --emptyOutDir && npx vite preview --outDir ${OUT} --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}/llamaterm/`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { HYDRATION_DETAILS: '1' },
  },
})
