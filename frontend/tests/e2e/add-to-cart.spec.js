import { test, expect } from '@playwright/test';

test.describe('Shopping Cart', () => {
  test.beforeEach(async ({ page }) => {
    // Clear any leftover cart items so each test starts clean
    await page.goto('/cart');
    const clearButton = page.getByRole('button', { name: 'Clear Bag' });
    if (await clearButton.isVisible()) {
      await clearButton.click();
      await expect(page.getByText('Your bag is empty.')).toBeVisible();
    }
  });

  test('add product to cart and verify item appears in cart', async ({ page }) => {
    // ── Step 1: Home page ──────────────────────────────────────────────────────
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Shop the latest.' })).toBeVisible();

    // ── Step 2: Click the first in-stock product ───────────────────────────────
    // Product cards are <a> tags containing "In stock" status text
    const productCards = page.locator('a').filter({ has: page.getByText('In stock') });
    await expect(productCards.first()).toBeVisible();
    await productCards.first().click();

    // ── Step 3: Product detail page ────────────────────────────────────────────
    const addToBagButton = page.getByRole('button', { name: 'Add to Bag' });
    await expect(addToBagButton).toBeVisible();

    // Capture the product name so we can assert it in the cart
    const productName = (await page.locator('h1').textContent()).trim();

    // ── Step 4: Add to cart ────────────────────────────────────────────────────
    await addToBagButton.click();

    // "View Bag →" link appears once the item has been successfully added
    const viewBagLink = page.getByRole('link', { name: 'View Bag →' });
    await expect(viewBagLink).toBeVisible();

    // ── Step 5: Open cart ──────────────────────────────────────────────────────
    await viewBagLink.click();
    await expect(page.getByRole('heading', { name: 'Your Bag' })).toBeVisible();

    // ── Step 6: Verify item is in the cart ─────────────────────────────────────
    await expect(page.getByRole('link', { name: productName, exact: true })).toBeVisible();
    await expect(page.getByText('Your bag is empty.')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Check Out' })).toBeVisible();
  });
});
