"""DEMO_ACCOUNT_EMAIL tanımlıyken demo hesabında kilitleme işlemleri kapalıdır."""

import re

import pytest

from app.services import mailer

DEMO_EMAIL = "demo@careertracker.app"
PASSWORD = "StrongPass123"
NEW_PASSWORD = "BrandNewPass456"


@pytest.fixture()
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(mailer, "send_email", lambda to, subject, body: sent.append((to, subject, body)) or True)
    return sent


def _sign_in(client, email):
    client.post("/auth/register", json={"email": email, "password": PASSWORD})
    response = client.post("/auth/token", data={"username": email, "password": PASSWORD})
    assert response.status_code == 200
    client.headers.update({"Authorization": f"Bearer {response.json()['access_token']}"})


def _login(client, password, email=DEMO_EMAIL):
    return client.post("/auth/token", data={"username": email, "password": password})


def _assert_locked(response):
    assert response.status_code == 403
    assert response.json() == {
        "detail": "Demo hesabında bu işlem kapalı.",
        "error_code": "demo_account_locked",
    }


def test_demo_user_cannot_change_password(client, monkeypatch):
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", "  Demo@CareerTracker.app ")
    _sign_in(client, DEMO_EMAIL)

    response = client.post(
        "/auth/me/password",
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
    )

    _assert_locked(response)
    assert _login(client, PASSWORD).status_code == 200
    assert _login(client, NEW_PASSWORD).status_code == 401


def test_demo_user_cannot_delete_account(client, monkeypatch):
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", DEMO_EMAIL)
    _sign_in(client, DEMO_EMAIL)

    _assert_locked(client.request("DELETE", "/auth/me", json={"password": PASSWORD}))

    assert _login(client, PASSWORD).status_code == 200


def test_demo_user_can_still_manage_records(client, monkeypatch):
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", DEMO_EMAIL)
    _sign_in(client, DEMO_EMAIL)

    response = client.post("/opportunities/", json={"company": "Demo AŞ", "position": "Geliştirici"})

    assert response.status_code == 200


def test_password_reset_request_for_demo_email_sends_nothing_but_looks_the_same(client, monkeypatch, outbox):
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", DEMO_EMAIL)
    client.post("/auth/register", json={"email": DEMO_EMAIL, "password": PASSWORD})

    demo = client.post("/auth/password-reset/request", json={"email": DEMO_EMAIL})
    unknown = client.post("/auth/password-reset/request", json={"email": "nobody@example.com"})

    assert demo.status_code == unknown.status_code == 202
    assert demo.json() == unknown.json()
    assert outbox == []


def test_password_reset_confirm_rejects_a_demo_user_token(client, monkeypatch, outbox):
    client.post("/auth/register", json={"email": DEMO_EMAIL, "password": PASSWORD})
    # Env henüz yokken alınmış (ör. kilitten önce) geçerli bir bağlantı.
    assert client.post("/auth/password-reset/request", json={"email": DEMO_EMAIL}).status_code == 202
    token = re.search(r"sifre-sifirla=([\w-]+)", outbox[0][2]).group(1)
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", DEMO_EMAIL)

    response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 400
    assert _login(client, PASSWORD).status_code == 200
    assert _login(client, NEW_PASSWORD).status_code == 401


def test_other_users_are_unaffected_when_demo_email_is_set(client, monkeypatch, outbox):
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", DEMO_EMAIL)
    _sign_in(client, "someone@example.com")

    changed = client.post(
        "/auth/me/password",
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
    )
    reset = client.post("/auth/password-reset/request", json={"email": "someone@example.com"})
    deleted = client.request("DELETE", "/auth/me", json={"password": NEW_PASSWORD})

    assert changed.status_code == 204
    assert reset.status_code == 202 and len(outbox) == 1
    assert deleted.status_code == 204


def test_demo_email_user_can_change_password_when_env_is_unset(client, monkeypatch):
    monkeypatch.delenv("DEMO_ACCOUNT_EMAIL", raising=False)
    _sign_in(client, DEMO_EMAIL)

    response = client.post(
        "/auth/me/password",
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 204
    assert _login(client, NEW_PASSWORD).status_code == 200


def test_empty_env_value_locks_nothing(client, monkeypatch):
    monkeypatch.setenv("DEMO_ACCOUNT_EMAIL", "  ")
    _sign_in(client, DEMO_EMAIL)

    response = client.request("DELETE", "/auth/me", json={"password": PASSWORD})

    assert response.status_code == 204
