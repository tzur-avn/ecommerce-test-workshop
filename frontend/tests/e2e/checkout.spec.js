import { test, expect } from '@playwright/test';
import { clearCart, loginAsTestUser } from './helpers/api.js';

/**
 * Mirrors the manual demo flow:
 *   add-to-cart → view cart → checkout → order confirmation → My Orders.
 * Also asserts:
 *   • the cart badge reflects the current cart count throughout (regression for the
 *     "badge stays stale after order is placed" bug);
 *   • hard-navigating to /orders while logged in lands on /orders, not /login
 *     (regression for the AuthContext race in MyOrders).
 *
 * Cleanup: orders cannot be deleted (business rule — they're a record of fact).
 * The cart IS auto-cleared by the backend on successful checkout, but we still
 * call DELETE /cart in afterEach as a safety net for tests that fail mid-flow.
 */

test.describe('Checkout flow', () => {
  test.beforeEach(async ({ request }) => {
    const token = await loginAsTestUser(request);
    await clearCart(request, token);
  });

  test.afterEach(async ({ request }) => {
    const token = await loginAsTestUser(request);
    await clearCart(request, token);
  });

  test('add two products → checkout → order confirmation → My Orders', async ({ page }) => {
    // ── Step 1: Add first product to cart from product detail ─────────────────
    await page.goto('/');
    await page.locator('a').filter({ has: page.getByText('In stock') }).first().click();
    const firstProductName = (await page.locator('h1').textContent()).trim();
    await page.getByRole('button', { name: 'Add to Bag' }).click();
    await expect(page.getByRole('link', { name: 'View Bag →' })).toBeVisible();

    // ── Step 2: Add a second, different product ───────────────────────────────
    await page.goto('/');
    // Skip the first card so we add a different product
    const secondCard = page.locator('a').filter({ has: page.getByText('In stock') }).nth(1);
    await secondCard.click();
    const secondProductName = (await page.locator('h1').textContent()).trim();
    expect(secondProductName).not.toBe(firstProductName);
    await page.getByRole('button', { name: 'Add to Bag' }).click();
    await expect(page.getByRole('link', { name: 'View Bag →' })).toBeVisible();

    // Cart badge in navbar shows 2 (both items added)
    const cartLink = page.getByRole('navigation').getByRole('link').last();
    await expect(cartLink).toContainText('2');

    // ── Step 3: Open cart, verify both items ──────────────────────────────────
    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: 'Your Bag' })).toBeVisible();
    await expect(page.getByRole('link', { name: firstProductName, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: secondProductName, exact: true })).toBeVisible();

    // ── Step 4: Check Out ─────────────────────────────────────────────────────
    await page.getByRole('button', { name: 'Check Out' }).click();
    await page.waitForURL('/checkout');

    // ── Step 5: Fill shipping form and place order ────────────────────────────
    await page.locator('input[name="full_name"]').fill('Playwright User');
    await page.locator('input[name="street"]').fill('123 Apple Park Way');
    await page.locator('input[name="city"]').fill('Cupertino');
    await page.locator('input[name="state"]').fill('CA');
    await page.locator('input[name="postal_code"]').fill('95014');
    await page.locator('input[name="country"]').fill('USA');

    await page.getByRole('button', { name: /Place Order · \$/ }).click();

    // ── Step 6: Order confirmation page ───────────────────────────────────────
    await page.waitForURL(/\/order\/\d+$/);
    await expect(page.getByRole('heading', { name: 'Thank you for your order.' })).toBeVisible();
    await expect(page.getByText('Pending')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View All Orders' })).toBeVisible();

    // Capture the new order id from the URL
    const orderId = page.url().match(/\/order\/(\d+)/)[1];

    // ── Step 7: REGRESSION (bug 2) — cart badge cleared after checkout ────────
    // Previously the navbar badge stayed at 2 because CartContext didn't re-fetch.
    // Now Checkout calls refresh() and the navbar should show no badge.
    await expect(cartLink).not.toContainText(/\d/);

    // ── Step 8: My Orders shows the new order ─────────────────────────────────
    await page.getByRole('link', { name: 'View All Orders' }).click();
    await page.waitForURL('/orders');
    await expect(page.getByRole('heading', { name: 'My Orders' })).toBeVisible();
    await expect(page.getByText(`Order #${orderId}`)).toBeVisible();
    await expect(page.getByText('PENDING').first()).toBeVisible();
  });

  test('REGRESSION: hard-navigating to /orders while logged in does not bounce to /login', async ({ page }) => {
    // Bug: MyOrders.jsx checked `if (!user) navigate("/login")` on the first render,
    // BEFORE AuthContext's silent refresh resolved. `user` was `undefined` at that moment
    // (loading state), the `!user` test fired, and the user was redirected to /login
    // even though they had a valid session.
    await page.goto('/orders');
    await expect(page).toHaveURL('/orders');
    await expect(page.getByRole('heading', { name: 'My Orders' })).toBeVisible();
  });
});
