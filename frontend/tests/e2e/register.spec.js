import { test, expect } from '@playwright/test';

// Override the shared auth state — registration tests must run as a guest
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Registration', () => {
  test('new user can register and is redirected home as logged-in user', async ({ page }) => {
    const uniqueEmail = `playwright_reg_${Date.now()}@example.com`;

    // ── Step 1: Navigate to register page ─────────────────────────────────────
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Create Your Account' })).toBeVisible();

    // ── Step 2: Fill in the registration form ──────────────────────────────────
    await page.locator('input[name="full_name"]').fill('New Test User');
    await page.locator('input[name="email"]').fill(uniqueEmail);
    await page.locator('input[name="password"]').fill('Testpass123!');

    // ── Step 3: Submit ─────────────────────────────────────────────────────────
    await page.getByRole('button', { name: 'Continue' }).click();

    // ── Step 4: Verify redirect to home page ───────────────────────────────────
    await page.waitForURL('/');
    await expect(page.getByRole('heading', { name: 'Shop the latest.' })).toBeVisible();

    // ── Step 5: Verify user is now logged in ───────────────────────────────────
    await expect(page.getByRole('button', { name: 'Sign Out' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'My Orders' })).toBeVisible();
  });

  test('shows error when registering with an already-registered email', async ({ page }) => {
    const existingEmail = process.env.TEST_USER_EMAIL ?? 'playwright_test@example.com';

    // ── Step 1: Navigate to register page ─────────────────────────────────────
    await page.goto('/register');

    // ── Step 2: Fill form with an email that already exists ────────────────────
    await page.locator('input[name="full_name"]').fill('Duplicate User');
    await page.locator('input[name="email"]').fill(existingEmail);
    await page.locator('input[name="password"]').fill('Playwright123!');

    // ── Step 3: Submit ─────────────────────────────────────────────────────────
    await page.getByRole('button', { name: 'Continue' }).click();

    // ── Step 4: Should stay on /register and show an error message ─────────────
    await expect(page).toHaveURL('/register');
    await expect(page.getByRole('heading', { name: 'Create Your Account' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign Out' })).not.toBeVisible();

    // Error paragraph rendered by the form (only appears on failure).
    // We locate it by data-testid rather than CSS so the selector survives styling changes.
    await expect(page.locator('[data-testid="form-error"]')).toBeVisible();
  });
});
