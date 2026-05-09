import { test as setup, expect } from '@playwright/test';
import { mkdir } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const authFile = path.join(__dirname, '.auth/user.json');

const TEST_EMAIL = process.env.TEST_USER_EMAIL ?? 'playwright_test@example.com';
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD ?? 'Playwright123!';
const TEST_FULL_NAME = 'Playwright Test User';

setup('authenticate', async ({ page }) => {
  await mkdir(path.dirname(authFile), { recursive: true });

  // Ensure the test user exists — register is idempotent (silently ignored if already exists)
  await page.request.post('http://localhost:8000/api/v1/auth/register', {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD, full_name: TEST_FULL_NAME },
  }).catch(() => null);

  // Login via UI so the server sets the httpOnly refresh cookie on this browser context
  await page.goto('/login');
  await page.locator('input[name="email"]').fill(TEST_EMAIL);
  await page.locator('input[name="password"]').fill(TEST_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await page.waitForURL('/');
  await expect(page.getByRole('button', { name: 'Sign Out' })).toBeVisible();

  // Persist cookies (including httpOnly refresh token) for the test project
  await page.context().storageState({ path: authFile });
});
