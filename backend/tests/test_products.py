"""Products contract tests: list, search, filter, get-by-id, soft-delete visibility."""

import pytest

from .conftest import auth_headers


@pytest.mark.contract
def test_list_products_returns_envelope(client):
    res = client.get("/api/v1/products")
    assert res.status_code == 200
    body = res.json()
    assert "items" in body and "total" in body
    assert body["total"] == 0


@pytest.mark.contract
def test_list_returns_seeded_product(client, sample_product):
    res = client.get("/api/v1/products")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == sample_product
    assert body["items"][0]["name"] == "Sample Product"


@pytest.mark.contract
def test_get_product_by_id(client, sample_product):
    res = client.get(f"/api/v1/products/{sample_product}")
    assert res.status_code == 200
    body = res.json()
    # Detail view exposes description; summary doesn't.
    assert body["description"] == "A sample product for testing."


@pytest.mark.contract
def test_get_unknown_product_returns_404(client):
    res = client.get("/api/v1/products/999999")
    assert res.status_code == 404


@pytest.mark.contract
def test_search_filter_narrows_by_name(client, sample_product, admin_user):
    # Add a second product so the filter has something to discriminate on.
    client.post(
        "/api/v1/products",
        headers=auth_headers(admin_user["token"]),
        json={"name": "Different Item", "price": 5.00, "category": "Books"},
    )
    res = client.get("/api/v1/products?search=Sample")
    assert res.status_code == 200
    assert res.json()["total"] == 1


@pytest.mark.contract
def test_category_filter_narrows_by_category(client, sample_product, admin_user):
    client.post(
        "/api/v1/products",
        headers=auth_headers(admin_user["token"]),
        json={"name": "A Book", "price": 10.00, "category": "Books"},
    )
    res = client.get("/api/v1/products?category=Books")
    assert res.status_code == 200
    items = res.json()["items"]
    assert len(items) == 1
    assert items[0]["category"] == "Books"


@pytest.mark.contract
def test_categories_endpoint_returns_distinct_categories(client, admin_user):
    for cat in ["Books", "Books", "Electronics"]:
        client.post(
            "/api/v1/products",
            headers=auth_headers(admin_user["token"]),
            json={"name": f"Item {cat}", "price": 10, "category": cat},
        )
    res = client.get("/api/v1/products/categories")
    assert res.status_code == 200
    assert sorted(res.json()) == ["Books", "Electronics"]


@pytest.mark.contract
def test_pagination_limit_and_skip(client, admin_user):
    for i in range(5):
        client.post(
            "/api/v1/products",
            headers=auth_headers(admin_user["token"]),
            json={"name": f"Product {i}", "price": 1.00},
        )
    res = client.get("/api/v1/products?limit=2&skip=2")
    body = res.json()
    assert body["total"] == 5  # total reflects ALL matching, not the page
    assert len(body["items"]) == 2


@pytest.mark.business_rule
def test_soft_deleted_product_hidden_from_public(client, sample_product, admin_user):
    # Soft-delete via admin DELETE
    res = client.delete(
        f"/api/v1/products/{sample_product}",
        headers=auth_headers(admin_user["token"]),
    )
    assert res.status_code == 200
    assert res.json()["is_active"] is False

    # Public list no longer shows it
    res = client.get("/api/v1/products")
    assert res.json()["total"] == 0

    # Public detail returns 404
    res = client.get(f"/api/v1/products/{sample_product}")
    assert res.status_code == 404
