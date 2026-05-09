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
  retries: process.env.CI ? 1 : 0,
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
      // Visual regression specs are opt-in via the `visual` project — they have
      // OS-specific pixel snapshots and would fail CI on Ubuntu while baselines
      // were captured on Windows. Run them with `npm run test:visual`.
      // Mobile-layout specs only make sense at narrow viewports — they run on
      // the `mobile-chrome` project.
      testIgnore: [/visual\.spec\.js/, /mobile-layout\.spec\.js/],
    },
    {
      name: 'visual',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'tests/e2e/.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch: [/visual\.spec\.js/],
    },
    // Mobile viewport — Pixel 5 (392×781) emulated in Chromium. We don't run the
    // entire suite at this viewport (admin table + visual-regression specs aren't
    // meaningful on mobile), only the user-facing flows that the typical shopper
    // would use on a phone.
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 5'],
        storageState: 'tests/e2e/.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch: [
        /add-to-cart\.spec\.js/,
        /checkout\.spec\.js/,
        /register\.spec\.js/,
        /negative\.spec\.js/,
        /mobile-layout\.spec\.js/,
      ],
    },
  ],
});
