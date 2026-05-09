import { test, expect } from '@playwright/test';
import { loginAsAdmin, softDeleteProductsByPrefix } from './helpers/api.js';

/**
 * Mirrors the manual admin demo flow: the admin user logs in, sees the Admin link
 * (which a regular user would not), creates a product, edits its price, verifies
 * it shows up in the public catalog, then soft-deletes it and verifies the public
 * catalog hides it while the admin still sees it as Inactive.
 *
 * Cleanup strategy:
 *   • Every product the test creates is named with the [E2E] prefix.
 *   • afterEach soft-deletes all active [E2E] products via the admin API.
 *     This protects against test failures partway through — even if the test crashes
 *     before its own soft-delete step, the safety net catches it.
 *   • Soft-deleted products still accumulate (business rule: never hard-delete).
 *     A periodic manual sweep is the cleanest solution; a TEST_MODE backend flag
 *     that allows hard-delete would be the alternative.
 */

const E2E_PREFIX = '[E2E]';

// Override the regular-user storage state — admin tests log in as admin via UI.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Admin product management', () => {
  test.beforeEach(async ({ page }) => {
    // Login as admin via the UI (also exercises the AdminContext / Navbar visibility logic)
    await page.goto('/login');
    await page.locator('input[name="email"]').fill('admin@store.com');
    await page.locator('input[name="password"]').fill('admin1234');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/');
  });

  test.afterEach(async ({ request }) => {
    // Safety net: soft-delete any active products our tests created that weren't
    // cleaned up by the test itself (e.g. if the test failed before its delete step).
    const token = await loginAsAdmin(request);
    await softDeleteProductsByPrefix(request, token, E2E_PREFIX);
  });

  test('admin sees Admin link, creates / edits / soft-deletes a product, public reflects each change', async ({ page }) => {
    const productName = `${E2E_PREFIX} Test Product ${Date.now()}`;

    // ── Step 1: Admin link is visible to admin users ──────────────────────────
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();

    // ── Step 2: Visit /admin/products ─────────────────────────────────────────
    await page.getByRole('link', { name: 'Admin' }).click();
    await page.waitForURL('/admin/products');
    await expect(page.getByRole('heading', { name: 'Manage Products' })).toBeVisible();

    // ── Step 3: Create new product ────────────────────────────────────────────
    await page.getByRole('button', { name: '+ New Product' }).click();
    await page.waitForURL('/admin/products/new');
    await page.locator('input[name="name"]').fill(productName);
    await page.locator('textarea[name="description"]').fill('A Playwright-created test product.');
    await page.locator('input[name="price"]').fill('29.99');
    await page.locator('input[name="stock_qty"]').fill('5');
    await page.locator('input[name="category"]').fill('Books');
    await page.getByRole('button', { name: 'Create product' }).click();
    await page.waitForURL('/admin/products');

    // Capture the row for the new product. Name is unique per run, so a single match.
    const row = page.locator('tr', { has: page.getByText(productName, { exact: true }) });
    await expect(row).toBeVisible();
    await expect(row.getByText('Active')).toBeVisible();
    await expect(row.getByText('$29.99')).toBeVisible();

    // Capture the product id from the row's "#NN" label (rendered next to the name).
    const idText = await row.locator('text=/^#\\d+$/').textContent();
    const productId = parseInt(idText.replace('#', ''), 10);

    // ── Step 4: Edit — change price ───────────────────────────────────────────
    await row.getByRole('link', { name: 'Edit' }).click();
    await page.waitForURL(`/admin/products/${productId}/edit`);
    await page.locator('input[name="price"]').fill('19.99');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.waitForURL('/admin/products');
    // Wait for the post-redirect refetch to complete; without this the assertion
    // can race the API call and read stale row data.
    await page.waitForLoadState('networkidle');

    // Re-locate the row (the page just re-rendered) and assert the new price.
    // expect.poll lets Playwright retry the locator chain — useful because the
    // row exists immediately but its rendered price text takes a moment to
    // reflect the PATCH response.
    await expect(async () => {
      const updatedRow = page.locator('tr', { has: page.getByText(productName, { exact: true }) });
      await expect(updatedRow.getByText('$19.99')).toBeVisible();
    }).toPass({ timeout: 10_000 });

    // ── Step 5: Verify product appears in the public catalog ──────────────────
    await page.goto('/');
    await expect(page.getByText(productName, { exact: true })).toBeVisible();

    // ── Step 6: Soft delete (handle window.confirm) ───────────────────────────
    page.on('dialog', (d) => d.accept());
    await page.goto('/admin/products');
    const deletableRow = page.locator('tr', { has: page.getByText(productName, { exact: true }) });
    await deletableRow.getByRole('button', { name: 'Delete' }).click();

    // Row should now show Inactive + a Restore button (not Delete)
    await expect(deletableRow.getByText('Inactive')).toBeVisible();
    await expect(deletableRow.getByRole('button', { name: 'Restore' })).toBeVisible();

    // ── Step 7: Public catalog hides the soft-deleted product ─────────────────
    await page.goto('/');
    await expect(page.getByText(productName, { exact: true })).not.toBeVisible();

    // ── Step 8: Direct URL to deleted product returns "Product not found" ─────
    await page.goto(`/product/${productId}`);
    await expect(page.getByText('Product not found.')).toBeVisible();
  });
});
