"""Admin authorization tests: every product mutation requires is_admin=true."""

import pytest

from .conftest import auth_headers


@pytest.mark.security
def test_non_admin_cannot_create_product(client, demo_user):
    res = client.post(
        "/api/v1/products",
        headers=auth_headers(demo_user["token"]),
        json={"name": "Sneaky", "price": 1.00},
    )
    assert res.status_code == 403


@pytest.mark.security
def test_unauthenticated_cannot_create_product(client):
    res = client.post(
        "/api/v1/products",
        json={"name": "Sneaky", "price": 1.00},
    )
    assert res.status_code == 401


@pytest.mark.contract
def test_admin_can_create_product(client, admin_user):
    res = client.post(
        "/api/v1/products",
        headers=auth_headers(admin_user["token"]),
        json={"name": "Admin Product", "price": 9.99, "stock_qty": 5, "category": "Books"},
    )
    assert res.status_code == 201
    body = res.json()
    assert body["name"] == "Admin Product"
    assert body["is_active"] is True


@pytest.mark.security
def test_non_admin_cannot_patch_product(client, demo_user, sample_product):
    res = client.patch(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(demo_user["token"]),
        json={"price": 1.00},
    )
    assert res.status_code == 403


@pytest.mark.contract
def test_admin_patch_updates_only_provided_fields(client, admin_user, sample_product):
    res = client.patch(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
        json={"price": 24.99},
    )
    assert res.status_code == 200
    body = res.json()
    assert float(body["price"]) == 24.99
    # Other fields untouched
    assert body["name"] == "Sample Product"
    assert body["category"] == "Electronics"


@pytest.mark.business_rule
def test_admin_delete_is_soft(client, admin_user, sample_product):
    res = client.delete(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
    )
    assert res.status_code == 200
    assert res.json()["is_active"] is False


@pytest.mark.business_rule
def test_admin_can_restore_via_patch(client, admin_user, sample_product):
    client.delete(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
    )
    res = client.patch(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
        json={"is_active": True},
    )
    assert res.status_code == 200
    assert res.json()["is_active"] is True


@pytest.mark.business_rule
def test_admin_list_includes_inactive_products(client, admin_user, sample_product):
    client.delete(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
    )
    res = client.get(
        "/api/v1/products/admin",
        headers=auth_headers(admin_user["token"]),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == 1
    assert body["items"][0]["is_active"] is False


@pytest.mark.security
def test_non_admin_cannot_view_admin_list(client, demo_user):
    res = client.get(
        "/api/v1/products/admin",
        headers=auth_headers(demo_user["token"]),
    )
    assert res.status_code == 403


@pytest.mark.contract
def test_patch_negative_price_returns_422(client, admin_user, sample_product):
    """Schema validator rejects price <= 0."""
    res = client.patch(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
        json={"price": -5.00},
    )
    assert res.status_code == 422
