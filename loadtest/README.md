# Load tests

[Locust](https://locust.io/)-based load tests that drive the FastAPI backend through a realistic shopper journey: register → browse → add to cart → (sometimes) checkout.

## Quick start

```bash
# 1. Make sure the backend is running
cd backend
venv\Scripts\activate
uvicorn main:app --port 8000

# 2. From a new terminal: install Locust
cd loadtest
pip install -r requirements.txt

# 3a. Interactive mode — open http://localhost:8089 to configure and watch live charts
locust -f locustfile.py --host=http://localhost:8000

# 3b. Headless one-shot with HTML report
locust -f locustfile.py --host=http://localhost:8000 \
       --users 50 --spawn-rate 5 --run-time 60s \
       --headless --html report.html
```

## What the simulation does

Each virtual user (`Shopper` in `locustfile.py`):

1. **Registers** a unique account on first start
2. **Browses** the catalogue (`GET /products`) — most common action
3. **Views** random product detail pages (`GET /products/:id`)
4. **Filters** by random category (`GET /products?category=…`)
5. **Adds** items to their cart (`POST /cart/items`)
6. **Occasionally checks out** (~20% of attempts) (`POST /orders`)

The task weights roughly mirror real e-commerce traffic — way more browsing than checkouts.

## What to expect

On a developer laptop running SQLite + uvicorn (single worker), the API can usually sustain:
- **50 users** at 1–3 req/sec each → comfortable
- **200 users** → checkout latency starts climbing because SQLite serialises writes
- **500+ users** → expect degraded p95 latency on cart/order endpoints

For real load testing, switch the backend's `DATABASE_URL` to Postgres and run uvicorn with multiple workers (`--workers 4`).

## Caveats

- This load test creates real data (users + orders). After a long run, consider deleting `backend/ecommerce.db` and re-running `python seed.py` to start clean.
- It does NOT run in CI — it's meant for ad-hoc capacity testing. Wiring it into CI requires the load profile to be much smaller (e.g. 5 users, 10 seconds) and the assertions need to be conservative to avoid flakiness.
