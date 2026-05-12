"""Orders contract tests: business rules around stock validation and price snapshot."""

import pytest

from .conftest import auth_headers


SHIPPING_ADDRESS = {
    "full_name": "Demo Tester",
    "street": "1 Apple Park Way",
    "city": "Cupertino",
    "state": "CA",
    "postal_code": "95014",
    "country": "USA",
}


def _add_to_cart(client, token, product_id, quantity=1):
    return client.post(
        "/api/v1/cart/items",
        headers=auth_headers(token),
        json={"product_id": product_id, "quantity": quantity},
    )


@pytest.mark.contract
def test_checkout_with_empty_cart_returns_400(client, demo_user):
    res = client.post(
        "/api/v1/orders",
        headers=auth_headers(demo_user["token"]),
        json={"shipping_address": SHIPPING_ADDRESS},
    )
    assert res.status_code == 400


@pytest.mark.business_rule
def test_successful_checkout_creates_order_and_clears_cart(client, demo_user, sample_product):
    token = demo_user["token"]
    _add_to_cart(client, token, sample_product, quantity=2)

    res = client.post(
        "/api/v1/orders",
        headers=auth_headers(token),
        json={"shipping_address": SHIPPING_ADDRESS},
    )
    assert res.status_code == 201
    order = res.json()
    assert order["status"] == "pending"
    assert float(order["total_price"]) == 19.99 * 2
    assert len(order["items"]) == 1

    # Cart should be empty after the order is placed
    cart = client.get("/api/v1/cart", headers=auth_headers(token)).json()
    assert cart["items"] == []


@pytest.mark.business_rule
def test_checkout_decrements_stock(client, demo_user, sample_product, admin_user):
    """sample_product fixture starts with stock_qty=10."""
    _add_to_cart(client, demo_user["token"], sample_product, quantity=3)
    client.post(
        "/api/v1/orders",
        headers=auth_headers(demo_user["token"]),
        json={"shipping_address": SHIPPING_ADDRESS},
    )

    # Admin sees the post-checkout stock count
    admin_view = client.get(
        "/api/v1/products/admin",
        headers=auth_headers(admin_user["token"]),
    ).json()
    product = next(p for p in admin_view["items"] if p["id"] == sample_product)
    assert product["stock_qty"] == 7


@pytest.mark.business_rule
def test_insufficient_stock_returns_409(client, demo_user, sample_product):
    """Try to order more units than exist."""
    _add_to_cart(client, demo_user["token"], sample_product, quantity=999)
    res = client.post(
        "/api/v1/orders",
        headers=auth_headers(demo_user["token"]),
        json={"shipping_address": SHIPPING_ADDRESS},
    )
    assert res.status_code == 409
    assert "stock" in res.json()["detail"].lower()


@pytest.mark.business_rule
def test_price_is_snapshotted_at_order_time(client, demo_user, sample_product, admin_user):
    """Per business rule: OrderItem.unit_price is locked at order creation. Admin
    price changes after the fact must NOT alter the historical order."""
    _add_to_cart(client, demo_user["token"], sample_product, quantity=1)
    order_res = client.post(
        "/api/v1/orders",
        headers=auth_headers(demo_user["token"]),
        json={"shipping_address": SHIPPING_ADDRESS},
    )
    order_id = order_res.json()["id"]
    original_unit_price = float(order_res.json()["items"][0]["unit_price"])

    # Admin changes the product price
    client.patch(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
        json={"price": 999.99},
    )

    # Re-fetch the order — unit_price unchanged
    fetched = client.get(
        f"/api/v1/orders/{order_id}",
        headers=auth_headers(demo_user["token"]),
    ).json()
    assert float(fetched["items"][0]["unit_price"]) == original_unit_price


@pytest.mark.security
def test_user_cannot_view_other_users_order(client, demo_user, admin_user, sample_product):
    _add_to_cart(client, demo_user["token"], sample_product, quantity=1)
    order = client.post(
        "/api/v1/orders",
        headers=auth_headers(demo_user["token"]),
        json={"shipping_address": SHIPPING_ADDRESS},
    ).json()
    res = client.get(
        f"/api/v1/orders/{order['id']}",
        headers=auth_headers(admin_user["token"]),
    )
    assert res.status_code == 404


@pytest.mark.security
def test_list_orders_returns_only_own_orders(client, demo_user, admin_user, sample_product):
    _add_to_cart(client, demo_user["token"], sample_product, quantity=1)
    client.post(
        "/api/v1/orders",
        headers=auth_headers(demo_user["token"]),
        json={"shipping_address": SHIPPING_ADDRESS},
    )

    demo_orders = client.get("/api/v1/orders", headers=auth_headers(demo_user["token"])).json()
    admin_orders = client.get("/api/v1/orders", headers=auth_headers(admin_user["token"])).json()

    assert demo_orders["total"] == 1
    assert admin_orders["total"] == 0
