# Running the Project Locally

## Prerequisites
- Python 3.10+
- Node.js 18+ / npm

> **Database:** SQLite is used by default (`backend/ecommerce.db`). No external database setup needed. To switch to MySQL/Postgres later, change `DATABASE_URL` in `backend/.env`.

---

## 1. Backend (FastAPI)

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
copy .env.example .env
# (.env defaults work for local SQLite — no edits needed for first run)

# Start the server
uvicorn main:app --reload
```

Backend runs at: http://localhost:8000
API docs at:     http://localhost:8000/docs

---

## 2. Seed demo data (optional but recommended)

From `backend/` with the venv active:

```bash
python seed.py
```

This inserts:
- **12 demo products** across 4 categories (Electronics, Apparel, Home, Books)
- **1 demo user** for fast logins:
  - Email: `demo@store.com`
  - Password: `demo1234`

The script is idempotent — re-running it skips anything already in the database.

---

## 3. Frontend (React)

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Frontend runs at: http://localhost:5173

The Vite dev server proxies `/api/*` requests to the backend automatically — no CORS issues in development.

---

## Quick Health Check

Once both are running:
- Open http://localhost:5173 — you should see the product catalog (12 items if seeded)
- Open http://localhost:8000/health — should return `{"status": "ok"}`
- Open http://localhost:8000/docs — FastAPI interactive docs
