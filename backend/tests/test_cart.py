"""Cart contract tests: one cart per user, line items, quantity stacking.

Key business rules exercised here:
  - Every authenticated user has exactly one cart (created lazily on first GET).
  - Re-adding a product stacks quantity rather than creating a duplicate line.
  - Carts are user-scoped: one user's cart is invisible to another.
"""

import pytest

from .conftest import auth_headers


# ---------------------------------------------------------------------------
# Cart retrieval
# ---------------------------------------------------------------------------

@pytest.mark.contract
def test_get_cart_creates_empty_cart_for_user(client, demo_user):
    # Act — first GET for this user; the backend creates an empty cart lazily
    res = client.get("/api/v1/cart", headers=auth_headers(demo_user["token"]))

    # Assert
    assert res.status_code == 200
    body = res.json()
    assert body["items"] == []
    assert float(body["total"]) == 0.0


@pytest.mark.security
def test_cart_requires_authentication(client):
    # Act — no Authorization header
    res = client.get("/api/v1/cart")

    # Assert — unauthenticated callers must be rejected
    assert res.status_code == 401


# ---------------------------------------------------------------------------
# Adding items
# ---------------------------------------------------------------------------

@pytest.mark.contract
def test_add_item_creates_cart_line(client, demo_user, sample_product):
    # Act
    res = client.post(
        "/api/v1/cart/items",
        headers=auth_headers(demo_user["token"]),
        json={"product_id": sample_product, "quantity": 2},
    )

    # Assert
    assert res.status_code == 201
    body = res.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 2
    assert float(body["total"]) == 19.99 * 2


@pytest.mark.business_rule
def test_adding_same_product_twice_stacks_quantity(client, demo_user, sample_product):
    """Re-adding an existing product must increment quantity, not create a second line.

    Business rule: one cart per user means one line per product. Duplicate lines
    would cause double-counting at checkout.
    """
    # Arrange — product is already in the cart with quantity 1
    headers = auth_headers(demo_user["token"])
    client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})

    # Act — add the same product again
    res = client.post(
        "/api/v1/cart/items",
        headers=headers,
        json={"product_id": sample_product, "quantity": 3},
    )

    # Assert — one line, combined quantity
    body = res.json()
    assert len(body["items"]) == 1, "Same product should not create a duplicate line"
    assert body["items"][0]["quantity"] == 4


# ---------------------------------------------------------------------------
# Updating and removing items
# ---------------------------------------------------------------------------

@pytest.mark.contract
def test_update_item_quantity(client, demo_user, sample_product):
    # Arrange — add item, capture its id
    headers = auth_headers(demo_user["token"])
    add = client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})
    item_id = add.json()["items"][0]["id"]

    # Act
    res = client.patch(
        f"/api/v1/cart/items/{item_id}",
        headers=headers,
        json={"quantity": 7},
    )

    # Assert
    assert res.status_code == 200
    assert res.json()["items"][0]["quantity"] == 7


@pytest.mark.contract
def test_remove_item(client, demo_user, sample_product):
    # Arrange
    headers = auth_headers(demo_user["token"])
    add = client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})
    item_id = add.json()["items"][0]["id"]

    # Act
    res = client.delete(f"/api/v1/cart/items/{item_id}", headers=headers)

    # Assert — cart is now empty
    assert res.status_code == 200
    assert res.json()["items"] == []


@pytest.mark.contract
def test_clear_cart(client, demo_user, sample_product):
    # Arrange
    headers = auth_headers(demo_user["token"])
    client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 2})

    # Act
    res = client.delete("/api/v1/cart", headers=headers)
    assert res.status_code == 204

    # Assert — follow-up GET confirms the cart is empty
    follow = client.get("/api/v1/cart", headers=headers).json()
    assert follow["items"] == []


# ---------------------------------------------------------------------------
# Cart isolation between users
# ---------------------------------------------------------------------------

@pytest.mark.business_rule
def test_users_have_independent_carts(client, demo_user, admin_user, sample_product):
    """Each user's cart is isolated: items added by one user must not appear in another's.

    This is the other half of the "one cart per user" rule — carts are scoped
    to the authenticated identity, not shared across the session.
    """
    # Arrange — demo user adds to their cart
    client.post(
        "/api/v1/cart/items",
        headers=auth_headers(demo_user["token"]),
        json={"product_id": sample_product, "quantity": 5},
    )

    # Act — admin fetches their own cart
    admin_cart = client.get("/api/v1/cart", headers=auth_headers(admin_user["token"])).json()

    # Assert — admin's cart is unaffected
    assert admin_cart["items"] == []
