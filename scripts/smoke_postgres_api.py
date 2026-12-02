"""SQLite testlerinin göremediği PostgreSQL davranışları. Yalnızca atılabilir veritabanında çalıştır."""

import os
import secrets
import uuid

if not os.environ.get("DATABASE_URL", "").startswith("postgresql"):
    raise SystemExit("DATABASE_URL must point to a disposable PostgreSQL database.")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["JWT_SECRET_KEY"] = secrets.token_hex(32)
os.environ["APP_ENV"] = "development"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

failures = []


def check(name, response, expected):
    ok = response.status_code in expected
    print("OK  " if ok else "FAIL", name, response.status_code)
    if not ok:
        failures.append(name)


with TestClient(app, raise_server_exceptions=False) as client:
    email = f"smoke-{uuid.uuid4().hex}@example.com"
    password = "StrongPass123"
    check("register", client.post("/auth/register", json={"email": email, "password": password}), {201})
    token = client.post("/auth/token", data={"username": email, "password": password}).json()["access_token"]
    client.headers["Authorization"] = f"Bearer {token}"
    valid = {"company": "Örnek AŞ", "position": "Geliştirici"}
    created = client.post("/opportunities", json=valid)
    check("create", created, {200, 201})
    opportunity_id = created.json()["id"]
    check("NUL in company", client.post("/opportunities", json={**valid, "company": "a\x00b"}), {422})
    check("NUL in update", client.patch(f"/opportunities/{opportunity_id}", json={"notes": "a\x00b"}), {422})
    check("NUL in search", client.get("/opportunities", params={"q": "a\x00b"}), {200, 422})
    check("NUL in contact", client.post("/contacts", json={"name": "a\x00b", "opportunity_id": opportunity_id}), {422})
    check("NUL in login", client.post("/auth/token", data={"username": "a\x00b", "password": "x" * 8}), {401, 422})
    check("int32 overflow id", client.get("/opportunities/2147483648"), {404, 422})
    check("int64 overflow id", client.get("/opportunities/9223372036854775808"), {404, 422})
    check("overflow offset", client.get(f"/opportunities?offset={10**20}"), {200, 422})
    check("overflow skill id", client.post("/opportunities", json={**valid, "skill_ids": [10**20]}), {404, 422})
    check("calendar edge", client.get("/agenda?today=9999-12-31"), {422})
    # Hatalı istekler bağlantı havuzunu bozmamalı.
    check("still healthy", client.get("/opportunities"), {200})
    check("export", client.get("/auth/me/export"), {200})
    check("delete account", client.request("DELETE", "/auth/me", json={"password": password}), {204})

if failures:
    raise SystemExit(f"{len(failures)} PostgreSQL check(s) failed: {failures}")
