# ecommerce-for-qa

**A reference repository for how to test a full-stack web application.**

This project exists to answer a question developers ask all the time: *"What does a well-tested codebase actually look like?"* It's a working e-commerce app — products, cart, checkout, admin catalog — but the app itself is the **vehicle**, not the point. The point is the test suite: every layer of the testing pyramid implemented in real code, with the *why* behind each pattern documented inline and in [TESTING.md](TESTING.md).

> 📘 **Start here:** [TESTING.md](TESTING.md) explains the philosophy, the testing pyramid, the decision tree for where to put a test, key patterns (AAA, fixtures, parametrize, `data-testid`), and the anti-patterns we deliberately avoid.
>
> 🛠 **Adding a test?** [CONTRIBUTING.md](CONTRIBUTING.md) is the checklist for what each PR needs.

---

## What this repo demonstrates

A complete testing pyramid in working code:

```
                          ╱╲         slow · few
                         ╱  ╲
                        ╱ E2E╲
                       ╱      ╲
                      ╱────────╲──────────────────── Playwright · user journeys
                     ╱          ╲
                    ╱  Contract   ╲
                   ╱               ╲
                  ╱─────────────────╲─────────────── pytest + httpx · business rules
                 ╱                   ╲
                ╱    Unit Tests        ╲
               ╱                        ╲
              ╱──────────────────────────╲────────── Vitest + RTL · component logic
                        fast · many
```

Plus the layers that wrap around the pyramid:

| Layer | Tool | What it proves |
|---|---|---|
| **Unit** | Vitest + React Testing Library | Component logic in isolation (CartContext math, Navbar conditional render, RequireAdmin guard) |
| **API contract** | pytest + httpx + in-memory SQLite | Every business rule and HTTP contract; tagged with `business_rule` / `contract` / `security` markers |
| **E2E (desktop)** | Playwright + Chromium | Full user journeys: register → cart → checkout → order |
| **E2E (mobile)** | Playwright + Pixel 5 viewport | Same flows + responsive layout assertions |
| **Accessibility** | axe-core via Playwright | WCAG 2.1 A & AA scan on key pages |
| **OpenAPI contract** | schemathesis | Property-based fuzzing against the live OpenAPI schema |
| **Visual regression** | Playwright snapshots | Pixel-diff baselines (opt-in; OS-specific) |
| **Mutation** | mutmut | Proves the tests catch real bugs, not just lines covered |
| **Performance budget** | Lighthouse CI | LCP / CLS / TBT thresholds on every PR |
| **SAST** | CodeQL | Static security analysis |
| **Load** | Locust | Realistic shopper journey at 10–500 concurrent users (opt-in) |
| **Dep updates** | Dependabot | Weekly grouped PRs for npm + pip + Actions |

---

## Things worth reading first

If you're here to learn how to test, these are the highest-signal files:

| File | Why |
|---|---|
| [TESTING.md](TESTING.md) | The philosophy: pyramid, ownership per layer, AAA, anti-patterns |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Checklist for adding a test to a new feature |
| [backend/tests/conftest.py](backend/tests/conftest.py) | Fresh in-memory DB per test, fixture composition |
| [backend/tests/test_auth.py](backend/tests/test_auth.py) | `@pytest.mark.parametrize` for input-variation tests |
| [backend/tests/test_cart.py](backend/tests/test_cart.py) | Explicit Arrange / Act / Assert structure, business-rule docstrings |
| [backend/tests/test_admin.py](backend/tests/test_admin.py) | Authorization tests tagged with `@pytest.mark.security` |
| [frontend/tests/e2e/checkout.spec.js](frontend/tests/e2e/checkout.spec.js) | A complete user journey with regression guards |
| [frontend/tests/e2e/negative.spec.js](frontend/tests/e2e/negative.spec.js) | Negative-path coverage as a guest / regular user / admin |

---

## Tech stack (the vehicle)

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + React Router |
| Backend | Python 3.10+ / FastAPI / SQLAlchemy 2 |
| Database | SQLite (default — `DATABASE_URL` env var swaps to MySQL/Postgres) |
| Auth | JWT access tokens (15 min) + httpOnly refresh cookies (7 days) |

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

### Demo credentials

| Role | Email | Password |
|---|---|---|
| Regular user | `demo@store.com` | `demo1234` |
| Admin | `admin@store.com` | `admin1234` |

The admin gets an extra **Admin** link in the navbar that opens product management (create / edit / soft-delete / restore).

> **⚠ Demo only.** These credentials are intentionally weak and publicly known. Remove or replace them before exposing this app on any network. See [SECURITY.md](SECURITY.md) for the full list of known gaps.

---

## Running the test suites

```bash
# Frontend unit tests (Vitest + React Testing Library) — isolated component logic
cd frontend
npm run test:unit              # ~2s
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
pytest                         # full suite, ≥85% line coverage enforced
pytest -m business_rule        # run only tests tagged as business rules
pytest -m security             # run only authentication/authorization tests
pytest -m contract             # run only HTTP contract tests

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

## The business rules being tested

The e-commerce app exists so the test suite has *real* business rules to enforce. These are baked into the code and asserted at the right layer:

- **One cart per user.** Always reuse the existing cart — re-adding a product stacks quantity rather than creating a duplicate line.
- **Stock is validated on checkout, not on add-to-cart.** You can pile things into your cart; the order endpoint refuses if stock dropped meanwhile.
- **Price is snapshotted at order time.** `OrderItem.unit_price` is copied from `Product.price` and never re-fetched, so admin price changes don't rewrite history.
- **Soft delete only.** Admin "delete" sets `is_active=false`. The row stays so historical orders keep referencing it.
- **Guests can browse but cannot check out.**
- **Admin-only writes.** Every product mutation endpoint requires `is_admin=true`; non-admin gets 403, unauthenticated gets 401.

Canonical list: [docs/PROJECT.md](docs/PROJECT.md). Each rule has a test tagged `@pytest.mark.business_rule` — find them with `grep -r "business_rule" backend/tests/`.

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
  tests/         # pytest API contract suite — see TESTING.md
  pyproject.toml # pytest config + markers + coverage thresholds

frontend/
  src/
    api/         # axios client + per-resource API modules
    components/  # Layout, Navbar, RequireAdmin
    context/     # AuthContext, CartContext
    pages/       # one file per route, plus pages/admin/
  tests/
    unit/                          # Vitest + RTL component tests
    e2e/
      *.spec.js                    # desktop + mobile E2E specs
      accessibility.spec.js        # axe-core a11y scan
      visual.spec.js               # Playwright snapshot regression
      visual.spec.js-snapshots/    # OS-specific PNG baselines
      helpers/api.js               # API helpers for setup/teardown
  playwright.config.js             # 4 projects: setup / chromium / mobile-chrome / visual

loadtest/
  locustfile.py  # Locust load-test scenarios

docs/
  PROJECT.md     # roadmap, business rules, status
  DECISIONS.md   # log of every architectural choice (read newest first)
  RUNNING.md     # full setup guide
  FLOW_auth.md   # auth flow walk-through

TESTING.md         # 📘 the testing philosophy — start here
CONTRIBUTING.md    # 🛠 checklist for adding a test
```

---

## How this repo was built

Built incrementally with [Claude Code](https://claude.com/claude-code) as the pair-programmer. Every architectural decision is logged in [`docs/DECISIONS.md`](docs/DECISIONS.md) — read it newest first if you want to understand *why* the codebase looks the way it does.

---

## License

This is a demo project. Use the code freely — fork it, copy the test patterns, learn from the failures logged in `docs/DECISIONS.md`.
