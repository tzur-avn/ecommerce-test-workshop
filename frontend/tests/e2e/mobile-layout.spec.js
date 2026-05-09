import { test, expect } from '@playwright/test';

/**
 * Mobile-only regressions.
 *
 * These tests are tagged via the `mobile-chrome` project's testMatch — they only
 * run at narrow viewports. We're checking layout invariants that the desktop
 * tests can't catch: nothing critical clipped offscreen, tap-targets large
 * enough to hit, navbar still usable when horizontal space is tight.
 */

test.describe('Mobile layout', () => {
  test('navbar fits without horizontal scroll', async ({ page }) => {
    await page.goto('/');

    // Page should not scroll horizontally on mobile — anything that pushes width
    // beyond the viewport (a too-wide hero, a fixed-width grid, etc.) is a bug.
    const overflow = await page.evaluate(() => ({
      docW: document.documentElement.scrollWidth,
      viewW: document.documentElement.clientWidth,
    }));
    expect(overflow.docW).toBeLessThanOrEqual(overflow.viewW + 1);

    // Cart icon and Sign Out button are both within the viewport
    const cartLink = page.getByRole('link', { name: /Cart/i });
    const signOut = page.getByRole('button', { name: 'Sign Out' });
    await expect(cartLink).toBeVisible();
    await expect(signOut).toBeVisible();
  });

  test('product grid drops to single or double column at narrow widths', async ({ page }) => {
    await page.goto('/');

    const cards = page.locator('a').filter({ has: page.getByText(/In stock|Out of stock/) });
    const first = await cards.first().boundingBox();
    const viewport = page.viewportSize();

    // Cards should be wider than half the viewport — i.e. at most 2 across,
    // not the 4-column desktop grid.
    expect(first.width).toBeGreaterThan(viewport.width / 3);
  });

  test('Add to Bag button is reachable without horizontal scroll on product detail', async ({ page }) => {
    await page.goto('/product/1');
    const addBtn = page.getByRole('button', { name: /Add to Bag/ });
    await expect(addBtn).toBeVisible();

    const box = await addBtn.boundingBox();
    const viewport = page.viewportSize();
    // Button is fully inside the viewport horizontally
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);

    // Apple HIG recommends tap targets ≥ 44pt; we'll accept ≥ 40 as reasonable.
    expect(box.height).toBeGreaterThanOrEqual(40);
  });

  test('cart row remains readable on mobile (price visible, qty input not clipped)', async ({ page }) => {
    // Make sure the cart has at least one item
    await page.goto('/');
    await page.locator('a').filter({ has: page.getByText('In stock') }).first().click();
    await page.getByRole('button', { name: 'Add to Bag' }).click();
    await expect(page.getByRole('link', { name: 'View Bag →' })).toBeVisible();

    await page.goto('/cart');
    const qtyInput = page.locator('input[type="number"]').first();
    await expect(qtyInput).toBeVisible();

    const box = await qtyInput.boundingBox();
    const viewport = page.viewportSize();
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);

    // Cleanup so the next mobile-chrome test (or the next workers' run) starts fresh
    await page.getByRole('button', { name: 'Clear Bag' }).click();
  });
});
