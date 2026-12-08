"""Tests for program/target CRUD, scoping, and bulk import."""


def _auth_headers(client, email="owner@example.com", password="SuperSecret123"):
    client.post("/api/v1/auth/register", json={"email": email, "password": password})
    token = client.post("/api/v1/auth/login", json={"email": email, "password": password}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_program_and_target(client):
    headers = _auth_headers(client)
    resp = client.post("/api/v1/programs", json={"name": "Acme Corp Bug Bounty"}, headers=headers)
    assert resp.status_code == 201
    program_id = resp.json()["id"]

    resp = client.post(
        f"/api/v1/programs/{program_id}/targets", json={"value": "example.com"}, headers=headers
    )
    assert resp.status_code == 201
    assert resp.json()["value"] == "example.com"


def test_duplicate_target_rejected(client):
    headers = _auth_headers(client)
    program_id = client.post("/api/v1/programs", json={"name": "P"}, headers=headers).json()["id"]
    client.post(f"/api/v1/programs/{program_id}/targets", json={"value": "example.com"}, headers=headers)
    resp = client.post(f"/api/v1/programs/{program_id}/targets", json={"value": "example.com"}, headers=headers)
    assert resp.status_code == 400


def test_bulk_import_targets(client):
    headers = _auth_headers(client)
    program_id = client.post("/api/v1/programs", json={"name": "P"}, headers=headers).json()["id"]
    resp = client.post(
        f"/api/v1/programs/{program_id}/targets/bulk-import",
        json={"raw_lines": "example.com\n*.example.com\n# comment\n\napi.example.com"},
        headers=headers,
    )
    assert resp.status_code == 201
    assert len(resp.json()) == 3


def test_user_cannot_access_other_users_program(client):
    headers_a = _auth_headers(client, "a@example.com")
    headers_b = _auth_headers(client, "b@example.com")
    program_id = client.post("/api/v1/programs", json={"name": "A's program"}, headers=headers_a).json()["id"]
    resp = client.get(f"/api/v1/programs/{program_id}", headers=headers_b)
    assert resp.status_code == 404
