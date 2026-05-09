"""Shared pytest fixtures for the API contract suite.

Each test gets its own in-memory SQLite database. We override the FastAPI `get_db`
dependency so every request inside a test reads/writes against that fresh DB.
This is much faster than spinning up a real server and means tests don't pollute
each other or the dev `ecommerce.db` file.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.database import Base, get_db
from app.models.product import Product
from app.models.user import User
from main import app


# In-memory SQLite. StaticPool keeps the same connection across the pool so
# all sessions in a test see the same data — without it, each connection gets
# its own empty in-memory DB.
test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def _override_get_db():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client():
    """Fresh database + clean dependency overrides for each test."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = _override_get_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def demo_user(client):
    """Register a regular (non-admin) user and return credentials + token."""
    email, password = "demo@example.com", "demo1234"
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "Demo Tester"},
    )
    assert res.status_code == 201, res.text
    return {"email": email, "password": password, "token": res.json()["access_token"]}


@pytest.fixture
def admin_user(client):
    """Create an admin user directly in the DB (register doesn't grant admin),
    then log in via the API to get an access token."""
    email, password = "admin@example.com", "admin1234"
    db = TestSessionLocal()
    try:
        db.add(User(
            email=email,
            hashed_password=hash_password(password),
            full_name="Admin Tester",
            is_admin=True,
        ))
        db.commit()
    finally:
        db.close()

    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"email": email, "password": password, "token": res.json()["access_token"]}


@pytest.fixture
def sample_product():
    """Insert a single sample product directly into the DB.
    Returns the product id; tests can fetch the full record via the API."""
    db = TestSessionLocal()
    try:
        product = Product(
            name="Sample Product",
            description="A sample product for testing.",
            price=19.99,
            stock_qty=10,
            category="Electronics",
            image_url="https://example.com/sample.jpg",
        )
        db.add(product)
        db.commit()
        db.refresh(product)
        return product.id
    finally:
        db.close()
