from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app.render_asgi import CONTENT_SECURITY_POLICY, create_render_app


def _build_dist(root: Path) -> Path:
    dist = root / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><html><body>SPA</body></html>", encoding="utf-8")
    (dist / "assets" / "app-abc.js").write_text("console.log('careertracker');", encoding="utf-8")
    (dist / "favicon.svg").write_text("<svg></svg>", encoding="utf-8")
    (root / "secret.txt").write_text("TOP_SECRET", encoding="utf-8")
    return dist


def test_render_app_forwards_lifespan_and_strips_api_raw_path(tmp_path):
    dist = _build_dist(tmp_path)
    events: list[str] = []
    seen_scopes: list[tuple[str, bytes | None]] = []

    async def fake_api(scope, receive, send):
        if scope["type"] == "lifespan":
            while True:
                message = await receive()
                events.append(message["type"])
                if message["type"] == "lifespan.startup":
                    await send({"type": "lifespan.startup.complete"})
                elif message["type"] == "lifespan.shutdown":
                    await send({"type": "lifespan.shutdown.complete"})
                    return
        seen_scopes.append((scope["path"], scope.get("raw_path")))
        await send(
            {
                "type": "http.response.start",
                "status": 200,
                "headers": [(b"content-type", b"application/json")],
            }
        )
        await send({"type": "http.response.body", "body": b'{"ok":true}'})

    render_app = create_render_app(frontend_dist=dist, api_app=fake_api)
    with TestClient(render_app) as test_client:
        root_res = test_client.get("/api")
        nested_res = test_client.get("/api/opportunities")
        assert root_res.status_code == 200
        assert nested_res.status_code == 200

    assert events == ["lifespan.startup", "lifespan.shutdown"]
    assert seen_scopes == [
        ("/", b"/"),
        ("/opportunities", b"/opportunities"),
    ]


def test_render_app_api_routes_and_security_headers(client, tmp_path):
    dist = _build_dist(tmp_path)
    render_client = TestClient(create_render_app(frontend_dist=dist))

    root_res = render_client.get("/api/")
    assert root_res.status_code == 200
    assert root_res.json() == {"message": "CareerTracker is running."}
    assert root_res.headers["X-Content-Type-Options"] == "nosniff"
    assert root_res.headers["X-Frame-Options"] == "DENY"
    assert root_res.headers["Referrer-Policy"] == "no-referrer"
    assert root_res.headers["Permissions-Policy"] == "camera=(), microphone=(), geolocation=()"

    auth_res = render_client.get("/api/auth/me")
    assert auth_res.status_code == 401
    assert auth_res.headers["Cache-Control"] == "no-store"
    assert auth_res.headers["X-Content-Type-Options"] == "nosniff"
    assert auth_res.headers["Permissions-Policy"] == "camera=(), microphone=(), geolocation=()"


@pytest.mark.parametrize(
    "path",
    [
        "/api/docs",
        "/api/docs/oauth2-redirect",
        "/api/redoc",
        "/api/openapi.json",
    ],
)
def test_render_app_blocks_public_api_docs(tmp_path, path):
    dist = _build_dist(tmp_path)
    render_client = TestClient(create_render_app(frontend_dist=dist))

    response = render_client.get(path)
    assert response.status_code == 404
    assert response.headers["Cache-Control"] == "no-store"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["Referrer-Policy"] == "no-referrer"


def test_render_app_serves_spa_and_static_assets_with_expected_headers(tmp_path):
    dist = _build_dist(tmp_path)
    render_client = TestClient(create_render_app(frontend_dist=dist))

    for route in ("/", "/opportunities/42"):
        res = render_client.get(route)
        assert res.status_code == 200
        assert "SPA" in res.text
        assert res.headers["Content-Security-Policy"] == CONTENT_SECURITY_POLICY
        assert res.headers["Cache-Control"] == "no-store"
        assert res.headers["X-Content-Type-Options"] == "nosniff"
        assert res.headers["X-Frame-Options"] == "DENY"
        assert res.headers["Referrer-Policy"] == "no-referrer"
        assert res.headers["Permissions-Policy"] == "camera=(), microphone=(), geolocation=()"

    asset_res = render_client.get("/assets/app-abc.js")
    assert asset_res.status_code == 200
    assert "careertracker" in asset_res.text
    assert asset_res.headers["Cache-Control"] == "public, max-age=31536000, immutable"
    assert "Content-Security-Policy" not in asset_res.headers

    icon_res = render_client.get("/favicon.svg")
    assert icon_res.status_code == 200
    assert icon_res.headers["Cache-Control"] == "no-store"


@pytest.mark.parametrize(
    "malicious_path",
    [
        "/../secret.txt",
        "/%2e%2e/secret.txt",
        r"/..\secret.txt",
    ],
)
def test_render_app_blocks_path_traversal(tmp_path, malicious_path):
    dist = _build_dist(tmp_path)
    render_client = TestClient(create_render_app(frontend_dist=dist))

    response = render_client.get(malicious_path)
    assert "TOP_SECRET" not in response.text
    assert response.headers["X-Content-Type-Options"] == "nosniff"


def test_render_app_rejects_non_get_frontend_methods(tmp_path):
    dist = _build_dist(tmp_path)
    render_client = TestClient(create_render_app(frontend_dist=dist))

    response = render_client.post("/")
    assert response.status_code == 405
    assert response.headers["Allow"] == "GET, HEAD"
    assert response.headers["X-Content-Type-Options"] == "nosniff"


def test_render_app_hsts_depends_on_app_env(tmp_path, monkeypatch):
    dist = _build_dist(tmp_path)
    render_client = TestClient(create_render_app(frontend_dist=dist))

    monkeypatch.setenv("APP_ENV", "production")
    prod_res = render_client.get("/")
    assert prod_res.headers["Strict-Transport-Security"] == "max-age=31536000"

    prod_api = render_client.get("/api/")
    assert prod_api.headers["Strict-Transport-Security"] == "max-age=31536000"

    monkeypatch.setenv("APP_ENV", "development")
    dev_res = render_client.get("/")
    assert "Strict-Transport-Security" not in dev_res.headers
