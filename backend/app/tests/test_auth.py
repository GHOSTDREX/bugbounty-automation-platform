"""Tests for registration/login/refresh flow."""


def test_register_and_login(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": "researcher@example.com", "password": "SuperSecret123", "full_name": "Test User"},
    )
    assert resp.status_code == 201
    assert resp.json()["email"] == "researcher@example.com"

    resp = client.post(
        "/api/v1/auth/login", json={"email": "researcher@example.com", "password": "SuperSecret123"}
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "access_token" in body and "refresh_token" in body


def test_register_duplicate_email_rejected(client):
    payload = {"email": "dupe@example.com", "password": "SuperSecret123"}
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409


def test_login_wrong_password_rejected(client):
    client.post("/api/v1/auth/register", json={"email": "u@example.com", "password": "CorrectHorse1"})
    resp = client.post("/api/v1/auth/login", json={"email": "u@example.com", "password": "WrongPassword"})
    assert resp.status_code == 401
