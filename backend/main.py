import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, apply_lightweight_migrations, engine
from app.models import *  # noqa: F401, F403 — ensures all models are registered
from app.routers import auth, cart, orders, products

app = FastAPI(title="E-Commerce API", version="0.1.0")

_default_origins = "http://localhost:5173"
_allowed_origins = os.getenv("ALLOWED_ORIGINS", _default_origins).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    """Create all tables on startup and seed demo data in production."""
    Base.metadata.create_all(bind=engine)
    apply_lightweight_migrations()
    if os.getenv("APP_ENV") == "production":
        import seed
        seed.seed()


app.include_router(auth.router, prefix="/api/v1")
app.include_router(products.router, prefix="/api/v1")
app.include_router(cart.router, prefix="/api/v1")
app.include_router(orders.router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}
