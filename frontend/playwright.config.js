import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  // Serialize across files too — multiple specs (add-to-cart, checkout) all mutate
  // the same shared playwright_test@example.com user's cart state, so parallel
  // workers race each other. The suite is small enough that 1 worker is fine.
  workers: 1,
  retries: 0,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  // Auto-start backend + frontend if they aren't already running. In CI the
  // servers are spawned fresh; locally we reuse whatever's already on the port.
  // CI has Python deps installed globally; local dev uses the venv binary.
  webServer: [
    {
      command: process.env.CI
        ? 'python -m uvicorn main:app --port 8000'
        : process.platform === 'win32'
          ? 'venv\\Scripts\\python.exe -m uvicorn main:app --port 8000'
          : './venv/bin/python -m uvicorn main:app --port 8000',
      cwd: '../backend',
      url: 'http://localhost:8000/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.js/,
    },
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'tests/e2e/.auth/user.json',
      },
      dependencies: ['setup'],
    },
  ],
});
