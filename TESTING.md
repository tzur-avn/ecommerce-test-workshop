# Testing Guide

This document explains **why** the test suite is structured the way it is — not just what tools are used. Read it before adding a test.

---

## The testing pyramid

```
         /\
        /  \   E2E (Playwright)
       /----\  — 38 tests, ~60s
      /      \ — proves user journeys work end-to-end
     /--------\
    /          \ API contract (pytest + httpx)
   /------------\ — 43 tests, ~15s
  /              \ — proves business rules are enforced
 /----------------\
/                  \ Unit (Vitest + RTL)
/--------------------\ — 23 tests, ~2s
                        — proves component logic in isolation
```

The pyramid shape is intentional: **most coverage lives in the middle layer (API tests), not at the top (E2E)**. Here's why:

| Layer | Speed | Confidence | What breaks it |
|---|---|---|---|
| Unit | ~2ms/test | Low — tests components in isolation | Component logic bugs |
| API contract | ~300ms/test | High — hits real HTTP + real DB | Business rule violations, schema drift |
| E2E | ~3s/test | Highest — real browser, real server | Integration gaps, UI regressions |

E2E tests are expensive (slow, flaky when over-used, hard to debug). Use them sparingly, only for **user-visible flows** that can't be verified at a lower layer.

---

## What each layer owns

### Unit tests (`frontend/tests/unit/`)

Tests for isolated component logic that has no backend dependency:

- `CartContext` price arithmetic (quantity × unit price)
- `Navbar` conditional rendering (logged-in vs guest, admin vs regular)
- `RequireAdmin` guard redirect logic

**Rule:** If a test needs an HTTP call or a database, it belongs in a different layer.

### API contract tests (`backend/tests/`)

Tests for every business rule and HTTP contract of the FastAPI backend. Each test gets a **fresh in-memory SQLite database** (see `conftest.py`) so tests are fully isolated and order-independent.

Specific ownership:
- Every status code the API can return (200, 201, 400, 401, 403, 404, 409, 422)
- Business rules (quantity stacking, price snapshot, soft-delete, one cart per user)
- Authorization (admin-only endpoints reject non-admins and unauthenticated callers)
- Input validation (Pydantic schema rejects malformed payloads)

**Rule:** If a business rule can be verified via HTTP, test it here — not in E2E.

### E2E tests (`frontend/tests/e2e/`)

Tests for **user journeys** — sequences of UI interactions that span multiple pages. They run against both servers simultaneously (see `playwright.config.js` `webServer` config).

Specific ownership:
- Full flows: register → land on home; add to cart → checkout → order confirmed
- Negative flows: wrong password stays on login; guest hitting /admin redirects
- Layout and tap targets on mobile (Pixel 5 viewport)
- Accessibility (axe-core WCAG 2.1 A/AA scan)
- Visual regression (pixel-diff baselines)

**Rule:** Don't re-test what the API tests already cover. E2E tests verify that the UI *calls* the right endpoints and handles responses correctly — not that the business logic inside those endpoints is correct.

---

## Decision tree: where does my test go?

```
New behaviour to test
        │
        ▼
Does it involve a browser / UI component?
   │
   ├─ NO ──► Is it backend logic only?
   │              │
   │              ├─ YES ──► API contract test (backend/tests/)
   │              └─ NO  ──► (shouldn't exist — all logic has a layer)
   │
   └─ YES ─► Does it require navigating across multiple pages?
                 │
                 ├─ YES ──► E2E test (frontend/tests/e2e/)
                 └─ NO  ──► Can it be tested without a running server?
                                │
                                ├─ YES ──► Unit test (frontend/tests/unit/)
                                └─ NO  ──► E2E test (keep it minimal)
```

---

## Key patterns

### Arrange / Act / Assert (AAA)

Every test, regardless of layer, should follow this three-phase structure:

```python
def test_adding_same_product_twice_stacks_quantity(client, demo_user, sample_product):
    # Arrange — set up the precondition
    headers = auth_headers(demo_user["token"])
    client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})

    # Act — perform the action under test
    res = client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 3})

    # Assert — verify the outcome
    assert res.json()["items"][0]["quantity"] == 4
```

In E2E tests, AAA maps to: navigate/set-up state → click/fill/interact → assert visible state.

### Test isolation via fixtures

Each API test gets a **completely fresh database** via the `client` fixture in `conftest.py`. It creates all tables before yielding and drops them after — no shared state between tests.

This means:
- Tests can run in any order
- A failing test can't corrupt the next one
- You never need to undo mutations at the end of a test

The `demo_user` and `admin_user` fixtures build on top of `client`, so they also get a fresh DB per test.

### Test data via fixtures, not hard-coded IDs

Never hard-code a database ID in a test. Use fixtures that return the id of a freshly inserted row:

```python
# BAD — assumes ID 1 exists and is the right product
res = client.get("/api/v1/products/1")

# GOOD — the fixture created it, we know the id
def test_get_product_by_id(client, sample_product):
    res = client.get(f"/api/v1/products/{sample_product}")
```

### Parametrize for input-variation tests

When the same behaviour should hold for multiple inputs, use `pytest.mark.parametrize` rather than copy-pasting test bodies:

```python
@pytest.mark.parametrize("email,password", [
    ("",              "password1"),   # empty email
    ("notanemail",    "password1"),   # malformed email
    ("a@b.com",       ""),            # empty password
    ("a@b.com",       "short"),       # password too short (< 8 chars)
])
def test_register_rejects_invalid_input(client, email, password):
    res = client.post("/api/v1/auth/register",
                      json={"email": email, "password": password, "full_name": "X"})
    assert res.status_code == 422
```

### Meaningful assertion messages

When asserting lengths or specific values, add a failure message that explains the invariant:

```python
assert len(body["items"]) == 1, "Same product should not create a duplicate line"
```

### `data-testid` for stable E2E selectors

UI styling changes break CSS-based selectors. Prefer `data-testid` attributes for elements that tests need to find:

```jsx
{error && <p data-testid="form-error">{error}</p>}
```

```js
// Good — survives CSS refactors
await expect(page.locator('[data-testid="form-error"]')).toBeVisible();

// Fragile — breaks if the style changes
await expect(page.locator('form p[style*="color"]')).toBeVisible();
```

### No arbitrary `waitForTimeout`

`waitForTimeout` is a code smell — it couples the test to real time and makes the suite slower and flaky on slow CI machines:

```js
// SMELL — what are we waiting for exactly?
await page.waitForTimeout(500);
await expect(page).not.toHaveURL('/admin/products');

// BETTER — wait for a concrete element or URL change
await expect(page.locator('input[name="name"]')).toBeVisible();
await expect(page).not.toHaveURL('/admin/products');
```

---

## Anti-patterns

### Don't test implementation, test behaviour

```python
# BAD — tests internal ORM state (couples to implementation)
product = db.query(Product).filter(Product.id == product_id).first()
assert product.is_active is False

# GOOD — tests observable API behaviour
res = client.get(f"/api/v1/products/{product_id}")
assert res.status_code == 404
```

### Don't duplicate coverage across layers

If a business rule is already covered by an API test, don't write a parallel E2E test for the same rule. E2E tests verify the **UI exercises the rule**, not the rule itself.

```
# price snapshot rule
backend/tests/test_orders.py::test_price_is_snapshotted_at_order_time  ← owns the rule
frontend/tests/e2e/checkout.spec.js                                     ← tests the UI flow, not the rule
```

### Don't assert on irrelevant fields

A test for `PATCH /products/{id}` that only changes price should not assert every other field is unchanged — except to prove partial-update behaviour specifically:

```python
# BAD — too much coupling to the full response shape
assert body["name"] == "Sample Product"
assert body["category"] == "Electronics"
assert body["description"] == "A sample product for testing."
assert body["stock_qty"] == 10

# GOOD — only assert what the test is about, plus the key invariant
assert float(body["price"]) == 24.99
assert body["name"] == "Sample Product"  # proves only price changed
```

### Don't use `admin_user` as a data-creating shortcut in cart/order tests

The `admin_user` fixture exists to test authorization and admin endpoints. Using it as a convenient way to insert products in non-admin tests muddles fixture intent. Use `sample_product` for that.

---

## Test naming conventions

### API tests (pytest)

Pattern: `test_<subject>_<condition>_<expected_result>`

```
test_register_returns_access_token_and_201
test_login_with_wrong_password_returns_401
test_adding_same_product_twice_stacks_quantity
test_soft_deleted_product_hidden_from_public
```

### E2E tests (Playwright)

Plain English sentence that describes what a user does and what happens:

```
'add product to cart and verify item appears in cart'
'new user can register and is redirected home as logged-in user'
'login with bogus credentials shows an error and stays on /login'
```

Prefix regressions with `REGRESSION:` so they're easy to find:

```
'REGRESSION: hard-navigating to /orders while logged in does not bounce to /login'
```

---

## Pytest markers

Tests are tagged with markers to allow selective runs:

| Marker | Meaning |
|---|---|
| `@pytest.mark.business_rule` | Enforces a documented business rule |
| `@pytest.mark.contract` | Verifies API status codes and response shape |
| `@pytest.mark.security` | Authorization and authentication checks |

```bash
# Run only business rule tests
pytest -m business_rule

# Run everything except slow tests
pytest -m "not slow"
```

Markers are declared in `pyproject.toml` under `[tool.pytest.ini_options] markers`.

---

## Running subsets of the suite

```bash
# All API tests
cd backend && pytest

# One file
pytest tests/test_cart.py

# One test by name
pytest -k "test_price_is_snapshotted"

# By marker
pytest -m security

# E2E — headed (watch the browser)
cd frontend && npm run test:e2e -- --headed

# E2E — one spec file
npx playwright test tests/e2e/checkout.spec.js

# Unit tests only
npm run test:unit
```

---

## CI pipeline

Four parallel jobs run on every push:

| Job | Command | Fails on |
|---|---|---|
| `pytest` | `pytest` with coverage | < 85% line coverage or any test failure |
| `vitest` | `npm run test:unit` | Any unit test failure |
| `schemathesis` | `python contract_test.py` | Schema drift or property-test failure |
| `playwright` | `npm run test:e2e` | Any E2E failure |

Visual regression, mutation testing, and load tests are **opt-in** — they're OS-specific or too slow for every PR. See `README.md` for how to run them manually.
