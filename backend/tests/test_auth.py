"""Auth contract tests: register, login, /me, token validation."""

import pytest

from .conftest import auth_headers


# ---------------------------------------------------------------------------
# Registration — happy path
# ---------------------------------------------------------------------------

@pytest.mark.contract
def test_register_returns_access_token_and_201(client):
    # Arrange + Act
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "new@example.com", "password": "Password1!", "full_name": "New User"},
    )
    # Assert
    assert res.status_code == 201
    body = res.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20


@pytest.mark.business_rule
def test_register_duplicate_email_returns_409(client, demo_user):
    """Registration must reject a second account with the same email address."""
    res = client.post(
        "/api/v1/auth/register",
        json={"email": demo_user["email"], "password": "Password1!", "full_name": "Dup"},
    )
    assert res.status_code == 409
    assert "already registered" in res.json()["detail"].lower()


# ---------------------------------------------------------------------------
# Registration — invalid input (parametrized)
#
# pytest.mark.parametrize lets us express "this endpoint must reject all of
# these bad inputs" without copying the test body for each case. Each tuple
# is a separate test run; the ids make failure output readable.
# ---------------------------------------------------------------------------

@pytest.mark.contract
@pytest.mark.parametrize("email,password,full_name", [
    ("",               "Password1!", "Valid Name"),   # empty email
    ("notanemail",     "Password1!", "Valid Name"),   # malformed email
    ("a@b.com",        "",           "Valid Name"),   # empty password
    ("a@b.com",        "short",      "Valid Name"),   # password < 8 chars
    ("a@b.com",        "Password1!", ""),             # empty full_name
], ids=["empty-email", "bad-email-format", "empty-password", "short-password", "empty-name"])
def test_register_rejects_invalid_input(client, email, password, full_name):
    """Schema validation (Pydantic) must reject malformed registration payloads."""
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert res.status_code == 422


# ---------------------------------------------------------------------------
# Login
# ---------------------------------------------------------------------------

@pytest.mark.contract
def test_login_with_correct_credentials_returns_token(client, demo_user):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": demo_user["email"], "password": demo_user["password"]},
    )
    assert res.status_code == 200
    assert res.json()["access_token"]


@pytest.mark.security
@pytest.mark.parametrize("email,password", [
    ("wrong@example.com", "demo1234"),   # unknown email
    ("demo@example.com",  "wrong"),      # correct email, wrong password
], ids=["unknown-email", "wrong-password"])
def test_login_with_bad_credentials_returns_401(client, demo_user, email, password):
    """The API must not reveal whether the email exists — both cases return 401."""
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert res.status_code == 401


# ---------------------------------------------------------------------------
# /me — identity endpoint
# ---------------------------------------------------------------------------

@pytest.mark.contract
def test_me_with_valid_token_returns_user(client, demo_user):
    res = client.get("/api/v1/auth/me", headers=auth_headers(demo_user["token"]))
    assert res.status_code == 200
    body = res.json()
    assert body["email"] == demo_user["email"]
    assert body["is_admin"] is False


@pytest.mark.business_rule
def test_me_admin_user_has_is_admin_true(client, admin_user):
    """Admin flag must be reflected in /me — the frontend uses it to show/hide the Admin link."""
    res = client.get("/api/v1/auth/me", headers=auth_headers(admin_user["token"]))
    assert res.status_code == 200
    assert res.json()["is_admin"] is True


@pytest.mark.security
@pytest.mark.parametrize("headers,label", [
    ({},                                        "no-token"),
    ({"Authorization": "Bearer not-a-real-jwt"}, "invalid-token"),
], ids=["no-token", "invalid-token"])
def test_me_without_valid_token_returns_401(client, headers, label):
    """Both missing and malformed tokens must be rejected — no identity leakage."""
    res = client.get("/api/v1/auth/me", headers=headers)
    assert res.status_code == 401
