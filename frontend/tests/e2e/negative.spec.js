import { test, expect } from '@playwright/test';
import { loginAsAdmin, softDeleteProductsByPrefix } from './helpers/api.js';

/**
 * Negative-path tests — covers the "things should fail well" cases that the
 * happy-path tests don't reach. Every assertion here proves the app rejects
 * something it should reject.
 */

test.describe('Negative paths', () => {
  test.describe('as a guest', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('login with bogus credentials shows an error and stays on /login', async ({ page }) => {
      await page.goto('/login');
      await page.locator('input[name="email"]').fill('nobody@example.com');
      await page.locator('input[name="password"]').fill('wrong-password');
      await page.getByRole('button', { name: 'Sign In' }).click();

      // Form stays put, error message visible.
      // data-testid is stable across CSS refactors; style-based selectors are not.
      await expect(page).toHaveURL('/login');
      await expect(page.locator('[data-testid="form-error"]')).toBeVisible();
    });

    test('guest hitting /admin/products is redirected away (RequireAdmin guard)', async ({ page }) => {
      await page.goto('/admin/products');
      // Guard sends guests to /login (and admins-not-yet-loaded to nothing).
      await expect(page).toHaveURL(/\/(login|)$/);
      await expect(page.getByRole('heading', { name: 'Manage Products' })).not.toBeVisible();
    });
  });

  test.describe('as a regular (non-admin) user', () => {
    // Uses the shared test user from auth.setup (not an admin)

    test('regular user hitting /admin/products is redirected to home', async ({ page }) => {
      await page.goto('/admin/products');
      // RequireAdmin sends non-admins to "/" silently.
      await expect(page).toHaveURL('/');
      await expect(page.getByRole('heading', { name: 'Manage Products' })).not.toBeVisible();
    });

    test('regular user does not see Admin link in navbar', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('link', { name: 'Admin' })).not.toBeVisible();
    });

    test('checkout button on cart page is hidden when bag is empty', async ({ page }) => {
      // Make sure the cart starts empty
      await page.goto('/cart');
      const clearButton = page.getByRole('button', { name: 'Clear Bag' });
      if (await clearButton.isVisible()) {
        await clearButton.click();
      }
      await expect(page.getByText('Your bag is empty.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Check Out' })).not.toBeVisible();
    });

    test('navigating directly to /checkout with empty cart shows empty-bag fallback', async ({ page }) => {
      // Ensure cart is empty
      await page.goto('/cart');
      const clearButton = page.getByRole('button', { name: 'Clear Bag' });
      if (await clearButton.isVisible()) {
        await clearButton.click();
      }
      await page.goto('/checkout');
      // Page renders the empty-bag fallback rather than the shipping form.
      await expect(page.getByText('Your bag is empty.')).toBeVisible();
      await expect(page.locator('input[name="full_name"]')).not.toBeVisible();
    });

    test('product detail for a non-existent id shows "Product not found."', async ({ page }) => {
      await page.goto('/product/999999');
      await expect(page.getByText('Product not found.')).toBeVisible();
    });
  });

  test.describe('admin negative paths', () => {
    test.use({ storageState: { cookies: [], origins: [] } });
    const E2E_PREFIX = '[E2E-NEG]';

    test.beforeEach(async ({ page }) => {
      await page.goto('/login');
      await page.locator('input[name="email"]').fill('admin@store.com');
      await page.locator('input[name="password"]').fill('admin1234');
      await page.getByRole('button', { name: 'Sign In' }).click();
      await page.waitForURL('/');
    });

    test.afterEach(async ({ request }) => {
      // Clean up any half-created products from this file.
      const token = await loginAsAdmin(request);
      await softDeleteProductsByPrefix(request, token, E2E_PREFIX);
    });

    test('creating a product with negative price is rejected by the form', async ({ page }) => {
      await page.goto('/admin/products/new');
      await page.locator('input[name="name"]').fill(`${E2E_PREFIX} Bad Price ${Date.now()}`);
      await page.locator('input[name="price"]').fill('-5.00');
      await page.locator('input[name="stock_qty"]').fill('1');
      await page.getByRole('button', { name: 'Create product' }).click();

      // The min="0.01" HTML constraint either prevents the form from submitting
      // entirely, or the server rejects it with 422 → error paragraph appears.
      // Either way, the name input must still be on screen (we never left the page).
      // Asserting a concrete element is present is better than waitForTimeout(),
      // which is just a fixed sleep and will make the suite flaky on slow CI machines.
      await expect(page.locator('input[name="name"]')).toBeVisible();
      await expect(page).not.toHaveURL('/admin/products');
    });
  });
});
