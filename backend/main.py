from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database import Base, apply_lightweight_migrations, engine
from app.models import *  # noqa: F401, F403 — ensures all models are registered
from app.routers import auth, cart, orders, products

app = FastAPI(title="E-Commerce API", version="0.1.0")

# CORS — origins are read from CORS_ORIGINS env var (comma-separated).
# Defaults to the Vite dev server; set CORS_ORIGINS in .env for production.
_cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    """Create all tables on startup (dev only — use Alembic migrations in production)."""
    Base.metadata.create_all(bind=engine)
    apply_lightweight_migrations()


app.include_router(auth.router, prefix="/api/v1")
app.include_router(products.router, prefix="/api/v1")
app.include_router(cart.router, prefix="/api/v1")
app.include_router(orders.router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}
