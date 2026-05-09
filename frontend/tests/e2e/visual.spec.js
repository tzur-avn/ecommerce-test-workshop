import { test, expect } from '@playwright/test';
import { clearCart, loginAsTestUser } from './helpers/api.js';

/**
 * Visual regression — pixel-comparing snapshots of the rendered UI against a
 * stored baseline.
 *
 * Why opt-in (run with `npm run test:visual`, not in default CI):
 *   • Snapshots are OS-specific — fonts, anti-aliasing, and backdrop-filter
 *     rendering all vary between Windows / macOS / Linux. A snapshot captured
 *     on Windows won't match a CI runner on Ubuntu.
 *   • Picsum images are deterministic per seed but load over the network —
 *     `waitForLoadState('networkidle')` makes sure they're rendered before
 *     the snapshot is taken.
 *
 * To accept new layout changes as the new baseline:
 *   npm run test:visual -- --update-snapshots
 *
 * Snapshots are stored at tests/e2e/visual.spec.js-snapshots/ and committed
 * alongside the spec.
 */

test.describe('Visual regression', () => {
  test.beforeEach(async ({ request }) => {
    // Cart UI varies with item count — start each test with a known-empty cart.
    const token = await loginAsTestUser(request);
    await clearCart(request, token);
  });

  test('Home page', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('home.png', { fullPage: true });
  });

  test('Login page', async ({ page }) => {
    // Use a fresh context so we're not signed in for this snapshot
    await page.context().clearCookies();
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('login.png');
  });

  test('Register page', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/register');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('register.png');
  });

  test('Product detail (in stock)', async ({ page }) => {
    await page.goto('/product/1');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('product-detail.png', { fullPage: true });
  });

  test('Product detail (out of stock)', async ({ page }) => {
    // Product 6 is the seeded Wool Beanie with stock_qty=0
    await page.goto('/product/6');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('product-detail-oos.png', { fullPage: true });
  });

  test('Cart (empty)', async ({ page }) => {
    await page.goto('/cart');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('cart-empty.png', { fullPage: true });
  });

  test('Checkout (empty cart fallback)', async ({ page }) => {
    await page.goto('/checkout');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('checkout-empty.png', { fullPage: true });
  });
});
