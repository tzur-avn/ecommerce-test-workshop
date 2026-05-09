# ecommerce-for-qa

A full-stack e-commerce demo built specifically as a QA testing playground. Browse products, manage a cart, check out, view orders, and (as an admin) manage the catalog. Backed by a small FastAPI service with a SQLite database, an Apple-style React UI, and a Playwright end-to-end suite that mirrors every user flow.

> Built incrementally with [Claude Code](https://claude.com/claude-code) as the pair-programmer. See `docs/DECISIONS.md` for the reasoning behind every architecture choice.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + React Router |
| Backend | Python 3.10+ / FastAPI / SQLAlchemy 2 |
| Database | SQLite (default — `DATABASE_URL` env var lets you swap to MySQL/Postgres) |
| Auth | JWT access tokens (15 min) + httpOnly refresh cookies (7 days) |
| Tests | Playwright (E2E in browser) + pytest + httpx (API contract) |

---

## Quick start

```bash
# 1. Backend
cd backend
python -m venv venv
venv\Scripts\activate            # Windows
# source venv/bin/activate       # macOS / Linux
pip install -r requirements.txt
copy .env.example .env           # SQLite defaults work as-is
python seed.py                   # 12 demo products + demo + admin users
uvicorn main:app --reload        # http://localhost:8000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

Full setup details: [`docs/RUNNING.md`](docs/RUNNING.md).

---

## Demo credentials

| Role | Email | Password |
|---|---|---|
| Regular user | `demo@store.com` | `demo1234` |
| Admin | `admin@store.com` | `admin1234` |

The admin gets an extra **Admin** link in the navbar that opens product management (create / edit / soft-delete / restore).

> The seeded passwords are deliberately weak demo values. **Rotate them before exposing the app publicly.**

---

## Running the test suites

```bash
# End-to-end Playwright suite — drives a real browser through every user flow.
# Auto-starts the backend + frontend if they aren't already running.
cd frontend
npm run test:e2e            # headless
npm run test:e2e -- --headed  # watch the browser drive the app
npm run test:e2e:ui         # interactive timeline UI

# API contract suite — hits FastAPI directly, no browser.
cd backend
pytest                      # under one second total
```

Both suites also run automatically on every push via [GitHub Actions](.github/workflows/test.yml).

---

## What's covered

### E2E (Playwright)
- Authentication: register, log in, log out, duplicate-email error handling
- Browse, add to cart, edit cart quantities, remove items
- Checkout flow: shipping form → order creation → order confirmation
- Order history (`/orders`) and direct order detail (`/order/:id`)
- Admin: visibility of the Admin link, full product CRUD, soft-delete + restore, public catalog reflects each change
- Negative paths: empty-cart checkout, invalid login, unauthorized admin access
- Accessibility scans (axe-core) on every key page

### API (pytest + httpx)
- Auth contracts: register / login / refresh / `/me` / 401 paths
- Products: list, search, category filter, get-by-id, soft-delete hides from public
- Cart: one cart per user enforced, line totals, clear
- Orders: stock validation at checkout, price snapshot at order time, cart cleared on success
- Admin authorization: every mutation endpoint requires `is_admin=true`

---

## Project structure

```
backend/
  app/
    core/        # config, security (JWT, password hashing)
    models/      # SQLAlchemy ORM models
    routers/     # auth, products, cart, orders
    schemas/     # Pydantic request/response models
  main.py        # FastAPI app, startup hooks, lightweight migrations
  seed.py        # idempotent demo-data seeder
  tests/         # pytest API contract suite

frontend/
  src/
    api/         # axios client + per-resource API modules
    components/  # Layout, Navbar, RequireAdmin
    context/     # AuthContext, CartContext
    pages/       # one file per route, plus pages/admin/
  tests/e2e/     # Playwright specs + helpers

docs/
  PROJECT.md     # roadmap, business rules, status
  DECISIONS.md   # log of every architectural choice (read newest first)
  RUNNING.md     # full setup guide
  FLOW_auth.md   # auth flow walk-through
```

---

## Business rules baked into the implementation

These are enforced in code (and asserted in tests). See `docs/PROJECT.md` for the canonical list.

- **One cart per user.** Always reuse the existing cart, never create a second.
- **Stock is validated on checkout, not on add-to-cart.** You can pile things into your cart; the order endpoint refuses if stock dropped meanwhile.
- **Price is snapshotted at order time.** `OrderItem.unit_price` is copied from `Product.price` and never re-fetched, so admin price changes don't rewrite history.
- **Soft delete only.** Admin "delete" sets `is_active=false`. The row stays so historical orders keep referencing it.
- **Guests can browse but cannot check out.**

---

## License

This is a demo project. Use the code freely.
