"""Cart contract tests: one cart per user, line items, quantity stacking."""

from .conftest import auth_headers


def test_get_cart_creates_empty_cart_for_user(client, demo_user):
    res = client.get("/api/v1/cart", headers=auth_headers(demo_user["token"]))
    assert res.status_code == 200
    body = res.json()
    assert body["items"] == []
    assert float(body["total"]) == 0.0


def test_cart_requires_authentication(client):
    res = client.get("/api/v1/cart")
    assert res.status_code == 401


def test_add_item_creates_cart_line(client, demo_user, sample_product):
    res = client.post(
        "/api/v1/cart/items",
        headers=auth_headers(demo_user["token"]),
        json={"product_id": sample_product, "quantity": 2},
    )
    assert res.status_code == 201
    body = res.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 2
    assert float(body["total"]) == 19.99 * 2


def test_adding_same_product_twice_stacks_quantity(client, demo_user, sample_product):
    """Per business rules: one cart per user, and re-adding a product should stack
    the quantity rather than create a duplicate line."""
    headers = auth_headers(demo_user["token"])
    client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})
    res = client.post(
        "/api/v1/cart/items",
        headers=headers,
        json={"product_id": sample_product, "quantity": 3},
    )
    body = res.json()
    assert len(body["items"]) == 1, "Same product should not create a duplicate line"
    assert body["items"][0]["quantity"] == 4


def test_update_item_quantity(client, demo_user, sample_product):
    headers = auth_headers(demo_user["token"])
    add = client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})
    item_id = add.json()["items"][0]["id"]

    res = client.patch(
        f"/api/v1/cart/items/{item_id}",
        headers=headers,
        json={"quantity": 7},
    )
    assert res.status_code == 200
    assert res.json()["items"][0]["quantity"] == 7


def test_remove_item(client, demo_user, sample_product):
    headers = auth_headers(demo_user["token"])
    add = client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 1})
    item_id = add.json()["items"][0]["id"]

    res = client.delete(f"/api/v1/cart/items/{item_id}", headers=headers)
    assert res.status_code == 200
    assert res.json()["items"] == []


def test_clear_cart(client, demo_user, sample_product):
    headers = auth_headers(demo_user["token"])
    client.post("/api/v1/cart/items", headers=headers, json={"product_id": sample_product, "quantity": 2})
    res = client.delete("/api/v1/cart", headers=headers)
    assert res.status_code == 204

    follow = client.get("/api/v1/cart", headers=headers).json()
    assert follow["items"] == []


def test_users_have_independent_carts(client, demo_user, admin_user, sample_product):
    """Ensures the one-cart-per-user rule isolates between users."""
    client.post(
        "/api/v1/cart/items",
        headers=auth_headers(demo_user["token"]),
        json={"product_id": sample_product, "quantity": 5},
    )
    admin_cart = client.get("/api/v1/cart", headers=auth_headers(admin_user["token"])).json()
    assert admin_cart["items"] == []
