"""PostgreSQL'in reddettiği değerler 422 olmalı; ilgisiz ValueError'lar gizlenmemeli."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import DataError

from app.main import app
from app.routes import agenda_routes


def _get_agenda_raising(authenticated_client, monkeypatch, error):
    def fail(*_args, **_kwargs):
        raise error

    monkeypatch.setattr(agenda_routes.agenda_service, "get_agenda", fail)
    client = TestClient(app, raise_server_exceptions=False, headers=authenticated_client.headers)
    return client.get("/agenda")


@pytest.mark.parametrize(
    ("error", "code"),
    [
        (ValueError("A string literal cannot contain NUL (0x00) characters."), "invalid_text"),
        (DataError("SELECT", {}, Exception("bigint out of range")), "value_out_of_range"),
    ],
)
def test_database_value_errors_return_422(authenticated_client, monkeypatch, error, code):
    response = _get_agenda_raising(authenticated_client, monkeypatch, error)

    assert response.status_code == 422
    assert response.json()["error_code"] == code


def test_unrelated_value_error_is_still_a_server_error(authenticated_client, monkeypatch):
    response = _get_agenda_raising(authenticated_client, monkeypatch, ValueError("programming bug"))

    assert response.status_code == 500


@pytest.mark.parametrize("email", ["bozuk", "a@", "a@b@example.com"])
def test_contact_email_must_be_valid(authenticated_client, email):
    opportunity = authenticated_client.post("/opportunities", json={"company": "Örnek", "position": "Geliştirici"}).json()
    payload = {"name": "Ayşe", "opportunity_id": opportunity["id"]}

    assert authenticated_client.post("/contacts", json={**payload, "email": email}).status_code == 422
    contact = authenticated_client.post("/contacts", json={**payload, "email": "ayse@example.com"}).json()
    assert authenticated_client.patch(f"/contacts/{contact['id']}", json={"email": email}).status_code == 422
    assert authenticated_client.patch(f"/contacts/{contact['id']}", json={"email": None}).status_code == 200
