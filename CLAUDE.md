# Project Guidelines

## E2E Regression Testing

After every new feature is developed, run the full Playwright e2e suite before considering the work done:

```bash
cd frontend
npm run test:e2e
```

Both the **frontend dev server** (`npm run dev` in `frontend/`) and the **backend** (`uvicorn main:app --reload` in `backend/`) must be running before executing the tests.

If any test fails, the feature must not be merged until the regression is fixed. Do not skip or comment out failing tests as a workaround — fix the underlying issue.

### What the suite covers

| File | What it tests |
|---|---|
| `tests/e2e/add-to-cart.spec.js` | Authenticated user clicks a product, adds it to cart, opens cart, verifies item is present |
| `tests/e2e/register.spec.js` | New user registration (happy path + duplicate email error) |

### Adding tests for new features

When a new feature is built, add a corresponding spec file under `frontend/tests/e2e/`.

- Tests that require an authenticated user: rely on the shared `storageState` set by `auth.setup.js` (no extra login needed).
- Tests that must run as a guest: add `test.use({ storageState: { cookies: [], origins: [] } })` at the top of the describe block.
- Inputs use `name` attributes (no `id`/`htmlFor`), so locate them with `page.locator('input[name="..."]')` rather than `page.getByLabel()`.
