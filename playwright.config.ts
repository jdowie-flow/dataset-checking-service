import { defineConfig, devices } from '@playwright/test'

// Its own port, so the tests never collide with a copy of the service already running.
const port = 3220

export default defineConfig({
  testDir: 'test/e2e',
  reporter: 'list',
  // A test left as .only by mistake should fail in CI, not quietly skip the rest.
  forbidOnly: process.env.CI !== undefined,
  use: {
    baseURL: `http://localhost:${port}`,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  // Starts the real service, exactly as `npm start` does, and waits until it is healthy.
  webServer: {
    command: 'npm start',
    url: `http://localhost:${port}/health`,
    reuseExistingServer: false,
    env: {
      PORT: String(port),
      // Long enough for the test to see the "Checking your file" page before the result.
      CHECK_DELAY_MS: '1500',
      LOG_LEVEL: 'silent',
    },
  },
})
