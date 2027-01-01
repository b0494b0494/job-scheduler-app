"""Router tests with the model server replaced, so they run without llama.cpp."""

from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI, HTTPException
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
    assert llm.call_args.args[0][-1] == {"role": "user", "content": "迷う"}


def test_rephrase_asks_the_model_once(monkeypatch):
    client, llm = client_for(rephrase_router, monkeypatch, "清書")
    response = client.post("/chat/rephrase", json={"text": "元の文"})
    assert response.json() == {"reply": "清書"}
    assert llm.await_count == 1
    assert "元の文" in llm.call_args.args[0]


@pytest.mark.parametrize(
    ("generated", "status"),
    [('{"impression": "良い"}', 200), ("JSONではない", 500)],
)
def test_classify_requires_json(monkeypatch, generated, status):
    client, _ = client_for(feedback_router, monkeypatch, generated)
    response = client.post("/classify-feedback", json={"text": "面談"})
    assert response.status_code == status


def test_classify_prompt_lists_the_choices(monkeypatch):
    client, llm = client_for(feedback_router, monkeypatch, "{}")
    client.post("/classify-feedback", json={"text": "面談"})
    prompt = llm.call_args.args[0]
    for choice in ("高め", "普通", "低め", "次に進めたい", "保留", "辞退"):
        assert f'"{choice}"' in prompt


@pytest.mark.parametrize(
    ("generated", "expected"),
    [
        ('{"aspiration": "低め", "next_step": "辞退"}', ("低め", "辞退")),
        ('{"aspiration": "とても高い", "next_step": null}', ("", "")),
    ],
)
def test_classify_keeps_only_known_choices(monkeypatch, generated, expected):
    client, _ = client_for(feedback_router, monkeypatch, generated)
    body = client.post("/classify-feedback", json={"text": "面談"}).json()
    assert (body["aspiration"], body["next_step"]) == expected


def test_chat_keeps_the_roles_in_order(monkeypatch):
    client, llm = client_for(chat_router, monkeypatch, "なぜですか？")
    history = [("user", "迷う"), ("ai", "なぜ？"), ("user", "配属")]
    client.post("/chat", json={"messages": [{"sender": a, "text": b} for a, b in history]})
    messages = llm.call_args.args[0]
    assert [m["role"] for m in messages] == ["system", "user", "assistant", "user"]
    assert messages[-1]["content"] == "配属"


def test_keeps_the_status_of_a_model_that_is_not_ready(monkeypatch):
    client, _ = client_for(chat_router, monkeypatch, HTTPException(status_code=503))
    response = client.post("/chat", json={"messages": [{"sender": "user", "text": "迷う"}]})
    assert response.status_code == 503


def test_chat_does_not_log_the_reply(monkeypatch, capsys):
    client, _ = client_for(chat_router, monkeypatch, "秘密の返答")
    client.post("/chat", json={"messages": [{"sender": "user", "text": "迷う"}]})
    assert "秘密" not in capsys.readouterr().out


def test_classify_does_not_log_what_it_could_not_read(monkeypatch, capsys):
    client, _ = client_for(feedback_router, monkeypatch, "秘密の生成文")
    client.post("/classify-feedback", json={"text": "面談"})
    assert "秘密" not in capsys.readouterr().out
