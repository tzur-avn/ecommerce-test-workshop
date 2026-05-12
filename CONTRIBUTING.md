# Contributing

## Adding tests for a new feature

Every feature PR must include tests. Use this checklist to decide what to write.

### 1. Identify which layer(s) need a test

| Changed | Add test in |
|---|---|
| Backend business logic / endpoint | `backend/tests/` (API contract) |
| Frontend component logic (no server needed) | `frontend/tests/unit/` |
| Multi-page user journey | `frontend/tests/e2e/` |
| New admin mutation endpoint | `backend/tests/test_admin.py` + check authorization |

When in doubt, read [TESTING.md](TESTING.md) — especially the decision tree.

### 2. API contract test checklist

- [ ] Happy path (2xx with correct response body)
- [ ] Unauthenticated caller returns 401
- [ ] Non-admin caller on admin endpoint returns 403
- [ ] Invalid input returns 422 (use `@pytest.mark.parametrize` for multiple bad inputs)
- [ ] Edge cases specific to the business rule (e.g. out-of-stock, duplicate, not-found)
- [ ] Tag with the right marker (`@pytest.mark.business_rule`, `@pytest.mark.security`, `@pytest.mark.contract`)

### 3. E2E test checklist

- [ ] Spec file named after the feature (`feature-name.spec.js`)
- [ ] Tests that need an authenticated user: no extra login needed (shared `storageState` from `auth.setup.js`)
- [ ] Tests that must run as a guest: add `test.use({ storageState: { cookies: [], origins: [] } })` at the top of the describe block
- [ ] Locators use `name` attributes (`page.locator('input[name="..."]')`) or `data-testid`, not CSS implementation details
- [ ] No `waitForTimeout` — wait for a concrete element or URL instead
- [ ] Cleanup: if the test creates server-side data (products, orders), clean up in `afterEach` via the API helpers in `helpers/api.js`

### 4. Before opening a PR

```bash
# Backend — must pass with coverage >= 85%
cd backend && pytest

# Frontend unit
cd frontend && npm run test:unit

# E2E — both servers must be running first
# Terminal 1: cd backend && uvicorn main:app --reload
# Terminal 2: cd frontend && npm run dev
# Terminal 3:
cd frontend && npm run test:e2e
```

All four CI jobs must be green. Don't skip or comment out a failing test as a workaround — fix the underlying issue.

---

## Test naming

**API tests** — `test_<subject>_<condition>_returns_<result>`

```python
def test_register_duplicate_email_returns_409(client, demo_user): ...
def test_adding_same_product_twice_stacks_quantity(client, demo_user, sample_product): ...
```

**E2E tests** — plain English, imperative, describes the user action and observable outcome:

```js
test('new user can register and is redirected home as logged-in user', ...)
test('login with bogus credentials shows an error and stays on /login', ...)
```

Prefix regression guards with `REGRESSION:`:

```js
test('REGRESSION: hard-navigating to /orders while logged in does not bounce to /login', ...)
```

---

## Adding a fixture

Add shared test data to `backend/tests/conftest.py`. Keep fixtures minimal — return only the ID or token needed, not the full ORM object. Name them after what they *are*, not what created them (`sample_product`, not `created_product_via_admin`).

If a fixture is only used in one test file, define it at the top of that file instead.

---

## Adding a `data-testid`

When an E2E test needs to locate a dynamic element (error message, badge count, conditional button), add a `data-testid` attribute in the JSX component rather than selecting by CSS or style:

```jsx
{error && <p data-testid="form-error">{error}</p>}
```

This decouples tests from styling decisions and survives refactors.
