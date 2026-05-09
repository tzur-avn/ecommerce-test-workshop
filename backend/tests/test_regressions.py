"""Regression tests for bugs surfaced by deep contract testing (schemathesis).

Each test pins behaviour that was previously broken, so we can't regress.
Comments explain what was wrong and what schemathesis found.
"""

from .conftest import auth_headers


# ---------------------------------------------------------------------------
# Integer overflow on path parameters
# ---------------------------------------------------------------------------

class TestPathIntOverflow:
    """Schemathesis fed huge integers as path params and crashed SQLAlchemy with
    `OverflowError: Python int too large to convert to SQLite INTEGER`. The fix
    bounds path-id params to 1 <= id <= 2**31-1 via Annotated[int, Path(...)],
    so out-of-range values now return 422 from FastAPI's input validation
    instead of escaping as a 500."""

    HUGE_NEGATIVE = "-11770341560151907362292267390934712182"
    HUGE_POSITIVE = "99999999999999999999"  # > 2**63

    def test_get_product_with_huge_negative_id_returns_422(self, client):
        res = client.get(f"/api/v1/products/{self.HUGE_NEGATIVE}")
        assert res.status_code == 422

    def test_get_product_with_huge_positive_id_returns_422(self, client):
        res = client.get(f"/api/v1/products/{self.HUGE_POSITIVE}")
        assert res.status_code == 422

    def test_get_product_with_zero_id_returns_422(self, client):
        # ge=1 — IDs are positive integers, never zero
        res = client.get("/api/v1/products/0")
        assert res.status_code == 422

    def test_admin_patch_with_overflow_id_returns_422(self, client, admin_user):
        res = client.patch(
            f"/api/v1/products/{self.HUGE_POSITIVE}",
            headers=auth_headers(admin_user["token"]),
            json={"price": 99.99},
        )
        assert res.status_code == 422

    def test_admin_delete_with_overflow_id_returns_422(self, client, admin_user):
        res = client.delete(
            f"/api/v1/products/{self.HUGE_POSITIVE}",
            headers=auth_headers(admin_user["token"]),
        )
        assert res.status_code == 422

    def test_get_order_with_overflow_id_returns_422(self, client, demo_user):
        res = client.get(
            f"/api/v1/orders/{self.HUGE_POSITIVE}",
            headers=auth_headers(demo_user["token"]),
        )
        assert res.status_code == 422

    def test_cart_item_patch_with_overflow_id_returns_422(self, client, demo_user):
        res = client.patch(
            f"/api/v1/cart/items/{self.HUGE_POSITIVE}",
            headers=auth_headers(demo_user["token"]),
            json={"quantity": 5},
        )
        assert res.status_code == 422

    def test_cart_item_delete_with_overflow_id_returns_422(self, client, demo_user):
        res = client.delete(
            f"/api/v1/cart/items/{self.HUGE_POSITIVE}",
            headers=auth_headers(demo_user["token"]),
        )
        assert res.status_code == 422


# ---------------------------------------------------------------------------
# Schema-doc gaps fixed by adding `responses={…}` to route decorators
# ---------------------------------------------------------------------------

class TestDocumentedErrorResponses:
    """Schemathesis flagged endpoints that returned 404/422 but didn't document
    those status codes in the OpenAPI schema. The fix added `responses={…}` to
    each route decorator. These tests just pin that the endpoints DO return the
    documented codes; the schema-conformance check itself lives in schemathesis."""

    def test_get_product_documented_404(self, client):
        res = client.get("/api/v1/products/999999")
        assert res.status_code == 404

    def test_get_order_documented_404(self, client, demo_user):
        res = client.get(
            "/api/v1/orders/999999",
            headers=auth_headers(demo_user["token"]),
        )
        assert res.status_code == 404

    def test_admin_patch_documented_404(self, client, admin_user):
        res = client.patch(
            "/api/v1/products/999999",
            headers=auth_headers(admin_user["token"]),
            json={"price": 99.99},
        )
        assert res.status_code == 404

    def test_admin_delete_documented_404(self, client, admin_user):
        res = client.delete(
            "/api/v1/products/999999",
            headers=auth_headers(admin_user["token"]),
        )
        assert res.status_code == 404

    def test_cart_item_patch_documented_404(self, client, demo_user):
        res = client.patch(
            "/api/v1/cart/items/999999",
            headers=auth_headers(demo_user["token"]),
            json={"quantity": 1},
        )
        assert res.status_code == 404

    def test_cart_item_delete_documented_404(self, client, demo_user):
        res = client.delete(
            "/api/v1/cart/items/999999",
            headers=auth_headers(demo_user["token"]),
        )
        assert res.status_code == 404
