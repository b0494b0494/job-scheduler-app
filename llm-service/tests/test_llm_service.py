"""The request sent to the model server."""

import asyncio

import httpx
import pytest
from fastapi import HTTPException

from services import llm_service


def test_calls_chat_completions_without_thinking(monkeypatch):
    sent = {}

    async def post(self, url, json, timeout):
        sent.update(url=url, body=json)
        reply = {"choices": [{"message": {"content": " 返答 "}}]}
        return httpx.Response(200, json=reply, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    text = asyncio.run(llm_service.call_llm("面談", max_tokens=10, temperature=0.0))

    assert text == "返答"
    assert sent["url"].endswith("/v1/chat/completions")
    assert sent["body"]["messages"] == [{"role": "user", "content": "面談"}]
    assert sent["body"]["chat_template_kwargs"] == {"enable_thinking": False}


def test_logs_the_time_without_what_was_said(monkeypatch, capsys):
    async def post(self, url, json, timeout):
        reply = {
            "choices": [{"message": {"content": "返答"}}],
            "timings": {"prompt_ms": 1000.4, "predicted_ms": 500.0},
        }
        return httpx.Response(200, json=reply, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    asyncio.run(llm_service.call_llm("秘密の話", max_tokens=10, temperature=0.0))

    line = capsys.readouterr().out.strip()
    assert line.startswith("timing model-server ")
    assert line.endswith("model 1500ms ok")
    assert "秘密" not in line and "返答" not in line


def test_reports_an_unreachable_model_server_as_503(monkeypatch):
    async def post(self, url, json, timeout):
        raise httpx.ConnectError("refused")

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    with pytest.raises(HTTPException) as error:
        asyncio.run(llm_service.call_llm("面談", max_tokens=10, temperature=0.0))
    assert error.value.status_code == 503
