# DECISIONS.md — E-Commerce Site
> Log every important decision, bug fix, and lesson learned.
> **At the start of each session, read the last 5 entries.**

---

## How to Use This File

**Add an entry when:**
- You make an architectural or tech choice (even if it feels obvious)
- A bug is fixed — log the root cause and the fix
- You decide NOT to do something (and why)
- Something breaks unexpectedly

**Entry format:**
```
## YYYY-MM-DD — Short title
- Context: why this came up
- Decision: what was chosen
- Reason: why
- Watch out for: any future risks
```

---

## Log

## 2025-__ __ — Project initialized
- Context: Starting the project from scratch
- Decision: React + FastAPI + MySQL stack
- Reason: React for rich UI, FastAPI for fast async Python backend, MySQL for structured relational data (users, orders, cart)
- Watch out for: MySQL connection pooling under load — use SQLAlchemy with pool_size tuned later

---

<!-- Add new entries below this line, newest at the top -->

## 2026-05-09 — Admin: separate admin@store.com user, not promoting demo@
- Context: Plan C needed an admin bootstrap. Two options: promote demo@ to admin, or seed a separate admin user.
- Decision: Separate `admin@store.com` / `admin1234` lives alongside the unprivileged `demo@store.com`.
- Reason: Lets QA demo "regular user" vs "admin" without log-out/log-in confusion. The Navbar's `Admin` link visibility is the live indicator of which role you're in.
- Watch out for: When we add real RBAC (multiple roles), the admin/demo split scales — demo just stays a regular user.

## 2026-05-09 — Lightweight column-add migration in app/database.py
- Context: Adding `is_admin` to the existing `users` table broke startup because `Base.metadata.create_all` only adds missing tables, not missing columns.
- Decision: A single `apply_lightweight_migrations()` function in `app/database.py` inspects the schema and runs `ALTER TABLE users ADD COLUMN is_admin ...` if the column is missing. Called from both the FastAPI startup hook and `seed.py`.
- Reason: Zero friction for existing dev DBs (no "delete your .db file" step). Honest stand-in for Alembic until a production deploy needs real migrations.
- Watch out for: This pattern doesn't scale — once we have 3+ schema changes, switch to Alembic. Also, `seed.py` must call it directly because seed runs against the DB outside the FastAPI lifecycle.

## 2026-05-09 — Admin form fetches via /products/admin, not /products/{id}
- Context: Admin Edit page initially used `fetchProduct(id)` but soft-deleted products 404 on the public endpoint.
- Decision: Edit page calls `fetchAdminProducts()` and `.find()`s the row by id locally.
- Reason: Avoids a new backend endpoint and keeps the public GET semantics clean (it should keep hiding inactive products). The list-and-find is fast for catalogues up to ~1000 items.
- Watch out for: At larger scale, swap for a dedicated `GET /products/admin/{id}`.

## 2026-05-08 — Global navigation: Layout wraps all routes (including auth pages)
- Context: Adding a sticky Apple-style Navbar; needed to decide whether Login/Register should also have it
- Decision: Layout wraps every route, including /login and /register
- Reason: Login/Register already use `minHeight: calc(100vh - 52px)` which assumes the 52px navbar above them. Excluding them would create two separate layout systems and break the math. The slight redundancy of "Sign In" link on the login page itself is acceptable.
- Watch out for: If we ever add a fully fullscreen page (e.g. an onboarding flow with its own header), reconsider this — likely move to a `<RootLayout>` vs `<AuthLayout>` split at that point.

## 2026-04-30 — Products: soft-delete enforced at query level, not model level
- Context: PROJECT.md mandates soft deletes — never DELETE a product row, set is_active=false
- Decision: Every query in the products router explicitly filters `Product.is_active == True`
- Reason: Keeps old orders referencing soft-deleted products intact; the filter is the enforcement point
- Watch out for: Any new query that touches products must add this filter or it will leak inactive products

## 2026-04-30 — /products/categories endpoint ordered before /products/{id}
- Context: FastAPI matches routes top-to-bottom; "/categories" could be caught by "/{product_id}" as id="categories"
- Decision: Registered `GET /categories` before `GET /{product_id}` in the router file
- Reason: Avoids a 422 validation error when fetching categories (FastAPI tries to cast "categories" to int)
- Watch out for: Any future literal sub-paths under /products must be declared above /{product_id}

## 2026-04-30 — Auth: httpOnly cookie for refresh token, in-memory access token
- Context: Implementing JWT auth for the first time
- Decision: Refresh token stored in httpOnly cookie; access token kept only in JS memory (never localStorage)
- Reason: localStorage is vulnerable to XSS; httpOnly cookies are not readable by JS, protecting the long-lived token
- Watch out for: CSRF on the refresh endpoint — currently mitigated by SameSite=lax; tighten to Strict or add CSRF token if needed in production

## 2026-04-30 — Single reusable get_current_user FastAPI dependency
- Context: Needed a clean way to protect future endpoints
- Decision: Defined `get_current_user` in `app/routers/auth.py` as a FastAPI `Depends`-compatible function
- Reason: Import and use `Depends(get_current_user)` on any protected endpoint without duplicating token validation logic
- Watch out for: Move to `app/core/deps.py` if it's needed in more than one router to avoid circular imports
