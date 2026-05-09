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
# Frontend unit tests (Vitest + React Testing Library) — isolated component logic
cd frontend
npm run test:unit              # 23 tests, ~2s
npm run test:unit:watch        # auto-rerun on change

# E2E + mobile (Pixel 5) — drives a real browser through every user flow.
# Auto-starts the backend + frontend if they aren't already running.
npm run test:e2e               # headless: chromium + mobile-chrome projects
npm run test:e2e -- --headed   # watch the browser drive the app
npm run test:e2e:ui            # interactive timeline UI

# Visual regression — pixel-comparing UI snapshots. Opt-in (OS-specific).
npm run test:visual            # compare against baseline
npm run test:visual:update     # accept current rendering as new baseline

# API contract suite — hits FastAPI directly, no browser. Includes coverage.
cd backend
pytest                         # 43 tests, ~15s, 93% line coverage

# OpenAPI contract testing (schemathesis) — fuzz-tests the live schema
python contract_test.py        # admin login + property-based tests on every endpoint

# Mutation testing (mutmut) — proves the tests catch real bugs, not just lines
# See docs/MUTATION_TESTING.md for the full workflow
python -m mutmut run --paths-to-mutate=app/core/security.py
python -m mutmut results

# Load tests — capacity / latency under simulated user load.
cd loadtest
pip install -r requirements.txt
locust -f locustfile.py --host=http://localhost:8000
```

CI runs on every push via [GitHub Actions](.github/workflows/test.yml): four parallel jobs — pytest (with coverage), Vitest, schemathesis, Playwright. Visual regression, mutation testing, and load tests are opt-in (OS-specific snapshots / slow inner loops / capacity work).

---

## What's covered

| Layer | Tool | Tests | Notes |
|---|---|---|---|
| **Frontend units** | Vitest + RTL | 23 | CartContext math, Navbar conditional rendering, RequireAdmin guard |
| **API contracts** | pytest + httpx | 43 | Per-test in-memory SQLite via dependency override; 93% line coverage |
| **OpenAPI contract** | schemathesis | property-based | Property tests against the live OpenAPI schema; catches schema drift |
| **E2E (desktop)** | Playwright + Chromium | 20 | Full user flows: register, login, cart, checkout, orders, admin CRUD, negative paths |
| **E2E (mobile)** | Playwright + Pixel 5 | 18 | Same user flows at 392px viewport + dedicated layout assertions |
| **Accessibility** | axe-core via Playwright | 5 | WCAG 2.1 A & AA scan on Home, Login, Register, Product Detail, Cart |
| **Visual regression** | Playwright snapshots | 8 | Pixel-comparing baselines (opt-in; OS-specific) |
| **Mutation** | mutmut | per-module | Bug-injection on `app/`; surviving mutants reveal weak tests (opt-in; slow) |
| **Performance budget** | Lighthouse CI | 4 pages | LCP/CLS/TBT thresholds + a11y/perf/SEO category scores on every PR |
| **SAST** | CodeQL | per-language | GitHub-native security analysis on push + weekly schedule |
| **Load** | Locust | — | Realistic shopper journey at 10–500 concurrent users (opt-in) |
| **Dep updates** | Dependabot | — | Weekly grouped PRs for npm + pip + GitHub Actions |

### Coverage highlights

- **Auth contracts**: register / login / refresh / `/me` / 401 paths, both via API and via UI
- **Products**: list, search, category filter, get-by-id, **soft-delete hides from public**
- **Cart**: one-cart-per-user enforced, line totals, **quantity stacking on re-add**
- **Orders**: stock validation at checkout, **price snapshot at order time** (admin price changes don't rewrite history), cart cleared on success
- **Admin authorization**: every mutation endpoint requires `is_admin=true`; non-admin gets 403, unauthenticated gets 401
- **Mobile**: navbar fits without horizontal scroll, product grid drops to ≤2 columns, tap-targets ≥40px, cart row legibility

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
  tests/         # pytest API contract suite (43 tests, 93% coverage)
  pyproject.toml # pytest config + coverage thresholds

frontend/
  src/
    api/         # axios client + per-resource API modules
    components/  # Layout, Navbar, RequireAdmin
    context/     # AuthContext, CartContext
    pages/       # one file per route, plus pages/admin/
  tests/e2e/
    *.spec.js                       # 20 desktop + 18 mobile E2E tests
    accessibility.spec.js           # axe-core a11y scan
    visual.spec.js                  # Playwright snapshot regression
    visual.spec.js-snapshots/       # OS-specific PNG baselines
    helpers/api.js                  # API helpers for setup/teardown
  playwright.config.js              # 4 projects: setup / chromium / mobile-chrome / visual

loadtest/
  locustfile.py  # Locust load-test scenarios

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
