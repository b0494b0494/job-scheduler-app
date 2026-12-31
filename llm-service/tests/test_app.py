"""The service must start: router tests alone never import main.py."""

from fastapi.testclient import TestClient


def test_app_starts_and_serves_every_route(monkeypatch):
    monkeypatch.setenv("OTEL_SDK_DISABLED", "true")
    from main import app

    with TestClient(app) as client:
        paths = client.get("/openapi.json").json()["paths"]
    assert {"/chat", "/chat/rephrase", "/chat/deep_dive_questions", "/classify-feedback"} <= set(
        paths
    )
