import { defineConfig, devices } from '@playwright/test'

/** Set CHROMIUM_PATH when the browser is already on the machine. */
const executablePath = process.env.CHROMIUM_PATH

export default defineConfig({
  testDir: 'e2e',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173/',
    launchOptions: {
      executablePath,
      // A pretend microphone, so recording can be tried without a real one.
      args: ['--use-fake-device-for-media-stream'],
    },
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    timeout: 120_000,
    reuseExistingServer: false,
  },
})
