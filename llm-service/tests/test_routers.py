"""Router tests with the model server replaced, so they run without llama.cpp."""

from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from routers import chat_router, feedback_router, rephrase_router


def client_for(module, monkeypatch, *replies):
    llm = AsyncMock(side_effect=list(replies))
    monkeypatch.setattr(module, "call_llm", llm)
    app = FastAPI()
    app.include_router(module.router)
    return TestClient(app), llm


def test_chat_sends_the_history(monkeypatch):
    client, llm = client_for(chat_router, monkeypatch, "なぜですか？")
    response = client.post("/chat", json={"messages": [{"sender": "user", "text": "迷う"}]})
    assert response.json() == {"reply": "なぜですか？"}
    assert "ユーザー: 迷う" in llm.call_args.args[0]


def test_rephrase_refines_the_first_draft(monkeypatch):
    client, llm = client_for(rephrase_router, monkeypatch, "下書き", "清書")
    response = client.post("/chat/rephrase", json={"text": "元の文"})
    assert response.json() == {"reply": "清書"}
    assert "下書き" in llm.call_args_list[1].args[0]


@pytest.mark.parametrize(
    ("generated", "status"),
    [('{"impression": "良い"}', 200), ("JSONではない", 500)],
)
def test_classify_requires_json(monkeypatch, generated, status):
    client, _ = client_for(feedback_router, monkeypatch, generated)
    response = client.post("/classify-feedback", json={"text": "面談"})
    assert response.status_code == status


def test_classify_drops_values_the_form_does_not_offer(monkeypatch):
    client, _ = client_for(
        feedback_router, monkeypatch, '{"aspiration": "とても高い", "next_step": "保留"}'
    )
    body = client.post("/classify-feedback", json={"text": "面談"}).json()
    assert body["aspiration"] == ""
    assert body["next_step"] == "保留"
