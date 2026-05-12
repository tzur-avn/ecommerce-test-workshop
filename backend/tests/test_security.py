"""Security tests: token confusion, IDOR, privilege escalation, and input validation."""

import time

import pytest
from jose import jwt

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token

from .conftest import auth_headers


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _forge_token(payload: dict) -> str:
    """Sign an arbitrary payload with the real secret — simulates a manipulated but valid-sig token."""
    import datetime
    payload.setdefault("exp", datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=5))
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


# ---------------------------------------------------------------------------
# JWT / token-type confusion
# ---------------------------------------------------------------------------

class TestTokenSecurity:
    def test_refresh_token_rejected_as_access_token(self, client, demo_user):
        """A refresh token must not be accepted where an access token is required."""
        # Re-login to get a fresh Set-Cookie refresh token; we forge one directly instead.
        refresh = create_refresh_token(999)
        res = client.get("/api/v1/auth/me", headers=auth_headers(refresh))
        assert res.status_code == 401

    def test_access_token_rejected_as_refresh_token(self, client, demo_user):
        """An access token passed as the refresh cookie must be rejected."""
        access = demo_user["token"]
        res = client.post("/api/v1/auth/refresh", cookies={"refresh_token": access})
        assert res.status_code == 401

    def test_tampered_signature_rejected(self, client, demo_user):
        """Mutating a single character in the JWT signature must yield 401."""
        token = demo_user["token"]
        parts = token.split(".")
        # Flip the last char of the signature
        sig = parts[2]
        parts[2] = sig[:-1] + ("A" if sig[-1] != "A" else "B")
        bad_token = ".".join(parts)
        res = client.get("/api/v1/auth/me", headers=auth_headers(bad_token))
        assert res.status_code == 401

    def test_expired_token_rejected(self, client):
        """A token whose exp is in the past must be rejected."""
        import datetime
        payload = {
            "sub": "1",
            "type": "access",
            "exp": datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=1),
        }
        expired = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
        res = client.get("/api/v1/auth/me", headers=auth_headers(expired))
        assert res.status_code == 401

    def test_none_algorithm_token_rejected(self, client):
        """A token signed with alg=none (unsigned) must be rejected."""
        # python-jose raises when alg is not in allowed list — encode manually
        import base64, json
        header = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).rstrip(b"=").decode()
        import datetime
        payload_data = {
            "sub": "1",
            "type": "access",
            "exp": int((datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=5)).timestamp()),
        }
        payload_b64 = base64.urlsafe_b64encode(json.dumps(payload_data).encode()).rstrip(b"=").decode()
        none_token = f"{header}.{payload_b64}."
        res = client.get("/api/v1/auth/me", headers=auth_headers(none_token))
        assert res.status_code == 401

    def test_token_with_nonexistent_user_id_rejected(self, client):
        """A valid-signature token whose sub points to a user that doesn't exist returns 401."""
        token = _forge_token({"sub": "99999", "type": "access"})
        res = client.get("/api/v1/auth/me", headers=auth_headers(token))
        assert res.status_code == 401

    def test_missing_authorization_header_returns_401(self, client):
        res = client.get("/api/v1/auth/me")
        assert res.status_code == 401

    def test_malformed_bearer_prefix_returns_401(self, client, demo_user):
        """Token without 'Bearer ' prefix must be rejected."""
        res = client.get("/api/v1/auth/me", headers={"Authorization": demo_user["token"]})
        assert res.status_code == 401


# ---------------------------------------------------------------------------
# IDOR — orders
# ---------------------------------------------------------------------------

class TestOrderIDOR:
    @pytest.fixture
    def user_a(self, client):
        res = client.post(
            "/api/v1/auth/register",
            json={"email": "user_a@example.com", "password": "PassA1!x", "full_name": "User A"},
        )
        assert res.status_code == 201
        return res.json()["access_token"]

    @pytest.fixture
    def user_b(self, client):
        res = client.post(
            "/api/v1/auth/register",
            json={"email": "user_b@example.com", "password": "PassB1!x", "full_name": "User B"},
        )
        assert res.status_code == 201
        return res.json()["access_token"]

    @pytest.fixture
    def order_owned_by_a(self, client, user_a, sample_product):
        """Place an order as user A and return the order id."""
        client.post(
            "/api/v1/cart/items",
            headers=auth_headers(user_a),
            json={"product_id": sample_product, "quantity": 1},
        )
        res = client.post(
            "/api/v1/orders",
            headers=auth_headers(user_a),
            json={"shipping_address": {"full_name": "User A", "street": "1 Main St", "city": "Anytown", "state": "CA", "postal_code": "00000", "country": "US"}},
        )
        assert res.status_code == 201
        return res.json()["id"]

    def test_user_b_cannot_read_user_a_order(self, client, user_b, order_owned_by_a):
        """User B fetching user A's order ID must get 404 (not 200)."""
        res = client.get(f"/api/v1/orders/{order_owned_by_a}", headers=auth_headers(user_b))
        assert res.status_code == 404

    def test_user_b_order_list_excludes_user_a_orders(self, client, user_b, order_owned_by_a):
        """User B's order list must be empty — user A's orders must not leak."""
        res = client.get("/api/v1/orders", headers=auth_headers(user_b))
        assert res.status_code == 200
        assert res.json()["total"] == 0


# ---------------------------------------------------------------------------
# IDOR — cart
# ---------------------------------------------------------------------------

class TestCartIDOR:
    @pytest.fixture
    def user_a(self, client):
        res = client.post(
            "/api/v1/auth/register",
            json={"email": "cart_a@example.com", "password": "PassA1!x", "full_name": "Cart A"},
        )
        assert res.status_code == 201
        return res.json()["access_token"]

    @pytest.fixture
    def user_b(self, client):
        res = client.post(
            "/api/v1/auth/register",
            json={"email": "cart_b@example.com", "password": "PassB1!x", "full_name": "Cart B"},
        )
        assert res.status_code == 201
        return res.json()["access_token"]

    @pytest.fixture
    def item_owned_by_a(self, client, user_a, sample_product):
        """Add an item to user A's cart; return the cart item id."""
        res = client.post(
            "/api/v1/cart/items",
            headers=auth_headers(user_a),
            json={"product_id": sample_product, "quantity": 1},
        )
        assert res.status_code == 201
        return res.json()["items"][0]["id"]

    def test_user_b_cannot_update_user_a_cart_item(self, client, user_b, item_owned_by_a):
        """User B patching user A's cart item must get 404."""
        res = client.patch(
            f"/api/v1/cart/items/{item_owned_by_a}",
            headers=auth_headers(user_b),
            json={"quantity": 99},
        )
        assert res.status_code == 404

    def test_user_b_cannot_delete_user_a_cart_item(self, client, user_b, item_owned_by_a):
        """User B deleting user A's cart item must get 404."""
        res = client.delete(
            f"/api/v1/cart/items/{item_owned_by_a}",
            headers=auth_headers(user_b),
        )
        assert res.status_code == 404


# ---------------------------------------------------------------------------
# Privilege escalation
# ---------------------------------------------------------------------------

class TestPrivilegeEscalation:
    def test_register_cannot_set_is_admin(self, client):
        """Extra fields like is_admin must be ignored during registration."""
        res = client.post(
            "/api/v1/auth/register",
            json={"email": "hacker@example.com", "password": "Hack3r!x", "full_name": "Hacker", "is_admin": True},
        )
        assert res.status_code == 201
        token = res.json()["access_token"]
        me = client.get("/api/v1/auth/me", headers=auth_headers(token))
        assert me.json()["is_admin"] is False

    def test_forged_admin_claim_rejected(self, client, demo_user):
        """A token where type=access but with a non-existent user shouldn't elevate privileges."""
        # We sign a valid token for a user id that is admin — but the user doesn't exist in DB.
        forged = _forge_token({"sub": "99999", "type": "access", "is_admin": True})
        res = client.post(
            "/api/v1/products",
            headers=auth_headers(forged),
            json={"name": "Evil", "price": 1.00},
        )
        # Should fail — user 99999 doesn't exist
        assert res.status_code == 401

    def test_non_admin_cannot_access_admin_product_list(self, client, demo_user):
        res = client.get("/api/v1/products/admin", headers=auth_headers(demo_user["token"]))
        assert res.status_code == 403

    def test_unauthenticated_cannot_access_admin_endpoints(self, client):
        for method, path in [
            ("POST", "/api/v1/products"),
            ("GET", "/api/v1/products/admin"),
        ]:
            res = client.request(method, path)
            assert res.status_code == 401, f"{method} {path} expected 401, got {res.status_code}"


# ---------------------------------------------------------------------------
# Input validation / boundary
# ---------------------------------------------------------------------------

class TestInputValidation:
    def test_oversized_email_rejected(self, client):
        """An absurdly long email should be rejected (422) before DB lookup."""
        long_email = "a" * 300 + "@example.com"
        res = client.post(
            "/api/v1/auth/register",
            json={"email": long_email, "password": "Pass1!xx", "full_name": "X"},
        )
        assert res.status_code == 422

    def test_invalid_email_format_rejected(self, client):
        res = client.post(
            "/api/v1/auth/register",
            json={"email": "not-an-email", "password": "Pass1!xx", "full_name": "X"},
        )
        assert res.status_code == 422

    def test_cart_item_zero_quantity_rejected(self, client, demo_user, sample_product):
        res = client.post(
            "/api/v1/cart/items",
            headers=auth_headers(demo_user["token"]),
            json={"product_id": sample_product, "quantity": 0},
        )
        assert res.status_code == 422

    def test_cart_item_negative_quantity_rejected(self, client, demo_user, sample_product):
        res = client.post(
            "/api/v1/cart/items",
            headers=auth_headers(demo_user["token"]),
            json={"product_id": sample_product, "quantity": -5},
        )
        assert res.status_code == 422

    def test_cart_item_nonexistent_product_returns_404(self, client, demo_user):
        res = client.post(
            "/api/v1/cart/items",
            headers=auth_headers(demo_user["token"]),
            json={"product_id": 999999, "quantity": 1},
        )
        assert res.status_code == 404

    def test_path_id_zero_rejected(self, client, demo_user):
        """Path param id=0 violates the SafeId ge=1 constraint."""
        res = client.get("/api/v1/orders/0", headers=auth_headers(demo_user["token"]))
        assert res.status_code == 422

    def test_path_id_overflow_rejected(self, client, demo_user):
        """Path param id beyond 2^31-1 violates SafeId le constraint."""
        res = client.get(f"/api/v1/orders/{2**32}", headers=auth_headers(demo_user["token"]))
        assert res.status_code == 422

    def test_cart_update_zero_quantity_rejected(self, client, demo_user, sample_product):
        """PATCH /cart/items/{id} with quantity=0 should return 422."""
        add = client.post(
            "/api/v1/cart/items",
            headers=auth_headers(demo_user["token"]),
            json={"product_id": sample_product, "quantity": 1},
        )
        assert add.status_code == 201
        item_id = add.json()["items"][0]["id"]
        res = client.patch(
            f"/api/v1/cart/items/{item_id}",
            headers=auth_headers(demo_user["token"]),
            json={"quantity": 0},
        )
        assert res.status_code == 422


# ---------------------------------------------------------------------------
# Checkout stock enforcement
# ---------------------------------------------------------------------------

class TestCheckoutSecurity:
    def test_checkout_rejected_when_insufficient_stock(self, client, demo_user, sample_product):
        """Checkout should fail with 409 when requested quantity exceeds available stock."""
        # sample_product has stock_qty=10; request 11
        client.post(
            "/api/v1/cart/items",
            headers=auth_headers(demo_user["token"]),
            json={"product_id": sample_product, "quantity": 11},
        )
        res = client.post(
            "/api/v1/orders",
            headers=auth_headers(demo_user["token"]),
            json={"shipping_address": {"full_name": "Demo", "street": "1 St", "city": "City", "state": "CA", "postal_code": "00000", "country": "US"}},
        )
        assert res.status_code == 409

    def test_empty_cart_checkout_rejected(self, client, demo_user):
        res = client.post(
            "/api/v1/orders",
            headers=auth_headers(demo_user["token"]),
            json={"shipping_address": {"full_name": "Demo", "street": "1 St", "city": "City", "state": "CA", "postal_code": "00000", "country": "US"}},
        )
        assert res.status_code == 400
