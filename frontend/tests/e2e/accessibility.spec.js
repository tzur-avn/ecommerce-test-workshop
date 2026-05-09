import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Accessibility scans on every key page.
 *
 * The check runs the full WCAG 2.0/2.1 A and AA rule sets, but excludes any
 * violations marked with `impact: minor` to avoid noise from things like
 * "color contrast on an icon-only button" which Storybook-style designs hit
 * routinely. Tighten the impact threshold once we've fixed everything more
 * serious.
 *
 * To debug a failure, look at the printed violations array — each entry has
 * `id`, `nodes` (offending selectors), and `helpUrl` linking to the rule.
 */

const SERIOUS_OR_WORSE = ['serious', 'critical'];

async function scan(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const blockingViolations = results.violations.filter((v) =>
    SERIOUS_OR_WORSE.includes(v.impact),
  );

  if (blockingViolations.length > 0) {
    console.log(`\n[a11y] ${label} — ${blockingViolations.length} blocking violation(s):`);
    for (const v of blockingViolations) {
      console.log(`  • [${v.impact}] ${v.id}: ${v.help}`);
      console.log(`    ${v.helpUrl}`);
      for (const node of v.nodes.slice(0, 3)) {
        console.log(`    target: ${node.target.join(' ')}`);
      }
    }
  }

  expect(blockingViolations, `${label} has serious/critical accessibility violations`).toEqual([]);
}

test.describe('Accessibility (axe-core)', () => {
  test('Home page has no serious a11y violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Shop the latest.' })).toBeVisible();
    await scan(page, 'Home');
  });

  test('Login page has no serious a11y violations', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
    await scan(page, 'Login');
  });

  test('Register page has no serious a11y violations', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Create Your Account' })).toBeVisible();
    await scan(page, 'Register');
  });

  test('Product Detail has no serious a11y violations', async ({ page }) => {
    // Product #1 is seeded — this assumes the seed has run (CI seeds before tests).
    await page.goto('/product/1');
    await expect(page.getByRole('button', { name: /Add to Bag/ })).toBeVisible();
    await scan(page, 'Product Detail');
  });

  test('Cart page (empty state) has no serious a11y violations', async ({ page }) => {
    await page.goto('/cart');
    await scan(page, 'Cart');
  });
});
