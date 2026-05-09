import os
import sys

# Add the backend directory to the Python path so FastAPI app can be imported
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))

# Use /tmp for SQLite — Vercel serverless functions have a writable but ephemeral /tmp
os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/ecommerce.db")
os.environ.setdefault("APP_ENV", "production")

from main import app  # noqa: E402 — path must be set before import
