/**
 * Backend API helpers for test setup and teardown.
 *
 * Tests should prefer cleaning up via these helpers (fast, deterministic) over driving
 * the UI for cleanup (slow, brittle). All helpers take Playwright's `request` fixture so
 * they run in the test runner context, not the browser.
 */

const API_BASE = 'http://localhost:8000/api/v1';

const ADMIN_EMAIL = 'admin@store.com';
const ADMIN_PASSWORD = 'admin1234';

const TEST_EMAIL = process.env.TEST_USER_EMAIL ?? 'playwright_test@example.com';
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD ?? 'Playwright123!';

/** POST /auth/login → returns the access_token string. */
async function login(request, email, password) {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { email, password },
  });
  if (!res.ok()) throw new Error(`Login failed for ${email}: ${res.status()}`);
  return (await res.json()).access_token;
}

export async function loginAsAdmin(request) {
  return login(request, ADMIN_EMAIL, ADMIN_PASSWORD);
}

export async function loginAsTestUser(request) {
  return login(request, TEST_EMAIL, TEST_PASSWORD);
}

/** Empty the test user's cart. Idempotent — 204 even if already empty. */
export async function clearCart(request, token) {
  await request.delete(`${API_BASE}/cart`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

/**
 * Soft-delete every active product whose name starts with the given prefix.
 *
 * Tests that create products tag them with a unique prefix (e.g. "[E2E]") and
 * call this in afterEach as a safety net — even if a test fails halfway through,
 * its artifacts get cleaned up.
 *
 * Note: the admin DELETE endpoint is a soft delete (sets is_active=false) per the
 * project's business rules — old orders must keep referencing products. Inactive
 * products will accumulate over time; clean them periodically with a manual sweep.
 */
export async function softDeleteProductsByPrefix(request, adminToken, prefix) {
  const res = await request.get(`${API_BASE}/products/admin`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  if (!res.ok()) throw new Error(`Listing admin products failed: ${res.status()}`);
  const { items } = await res.json();

  let deleted = 0;
  for (const p of items) {
    if (p.is_active && p.name.startsWith(prefix)) {
      await request.delete(`${API_BASE}/products/${p.id}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      deleted++;
    }
  }
  return deleted;
}
