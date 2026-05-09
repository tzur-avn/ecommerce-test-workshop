"""Auth contract tests: register, login, /me, token validation."""

from .conftest import auth_headers


def test_register_returns_access_token_and_201(client):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "new@example.com", "password": "Password1!", "full_name": "New User"},
    )
    assert res.status_code == 201
    body = res.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20


def test_register_duplicate_email_returns_409(client, demo_user):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": demo_user["email"], "password": "x", "full_name": "Dup"},
    )
    assert res.status_code == 409
    assert "already registered" in res.json()["detail"].lower()


def test_login_with_correct_credentials_returns_token(client, demo_user):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": demo_user["email"], "password": demo_user["password"]},
    )
    assert res.status_code == 200
    assert res.json()["access_token"]


def test_login_with_wrong_password_returns_401(client, demo_user):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": demo_user["email"], "password": "wrong-password"},
    )
    assert res.status_code == 401


def test_login_with_unknown_email_returns_401(client):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "ghost@example.com", "password": "whatever"},
    )
    assert res.status_code == 401


def test_me_with_valid_token_returns_user(client, demo_user):
    res = client.get("/api/v1/auth/me", headers=auth_headers(demo_user["token"]))
    assert res.status_code == 200
    body = res.json()
    assert body["email"] == demo_user["email"]
    assert body["is_admin"] is False


def test_me_admin_user_has_is_admin_true(client, admin_user):
    res = client.get("/api/v1/auth/me", headers=auth_headers(admin_user["token"]))
    assert res.status_code == 200
    assert res.json()["is_admin"] is True


def test_me_without_token_returns_401(client):
    res = client.get("/api/v1/auth/me")
    assert res.status_code == 401


def test_me_with_invalid_token_returns_401(client):
    res = client.get("/api/v1/auth/me", headers=auth_headers("not-a-real-jwt"))
    assert res.status_code == 401
