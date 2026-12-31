"""The request sent to the model server."""

import asyncio

import httpx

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
