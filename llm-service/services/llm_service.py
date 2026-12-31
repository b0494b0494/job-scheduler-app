import json
import os
import time
import traceback  # tracebackモジュールをインポート

import httpx
from fastapi import HTTPException
from opentelemetry import trace  # OpenTelemetryのインポート

LLM_SERVER_URL = os.getenv("LLM_SERVER_URL", "http://llama-server:8000")  # LLMサーバーのURL


async def load_llm_model():
    # LLMサーバーのURLが設定されていることを確認する
    if not LLM_SERVER_URL:
        raise HTTPException(status_code=500, detail="LLM_SERVER_URL is not set.")
    print(f"LLM server URL set to: {LLM_SERVER_URL}")
    # サーバーが利用可能か簡単なヘルスチェックを行うことも可能だが、ここでは省略


async def call_llm(prompt: str | list[dict], max_tokens: int, temperature: float):
    messages = [{"role": "user", "content": prompt}] if isinstance(prompt, str) else prompt
    tracer = trace.get_tracer(__name__)  # トレーサーを取得
    with tracer.start_as_current_span("call_llm_server") as span:  # 新しいスパンを開始
        span.set_attribute("input.value", json.dumps(messages, ensure_ascii=False))
        span.set_attribute("llm.max_tokens", max_tokens)
        span.set_attribute("llm.temperature", temperature)

        started = time.perf_counter()
        model = "-"  # what the model server says it spent computing
        outcome = "failed"
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{LLM_SERVER_URL}/v1/chat/completions",
                    json={
                        "messages": messages,
                        "max_tokens": max_tokens,
                        "temperature": temperature,
                        "chat_template_kwargs": {"enable_thinking": False},
                    },
                    timeout=60.0,  # タイムアウトを設定
                )
                response.raise_for_status()  # HTTPエラーが発生した場合に例外を発生させる
                output = response.json()

                # LLMからの応答を属性として記録
                completion_text = (output["choices"][0]["message"]["content"] or "").strip()
                span.set_attribute("output.value", completion_text)

                if timings := output.get("timings"):
                    model = f"{timings['prompt_ms'] + timings['predicted_ms']:.0f}ms"
                outcome = "ok"
                return completion_text
        except httpx.HTTPStatusError as e:
            print(f"Status code: {e.response.status_code}")
            print(f"Response content: {e.response.text}")
            span.set_attribute("error", True)
            span.set_attribute("error.message", e.response.text)
            raise HTTPException(
                status_code=e.response.status_code,
                detail=f"LLMサーバーからエラー応答: {e.response.text}",
            ) from e
        except httpx.ConnectError as e:
            span.set_attribute("error", True)
            span.set_attribute("error.message", str(e))
            raise HTTPException(status_code=503, detail="モデルサーバーに接続できません。") from e
        except httpx.RequestError as e:
            print(f"General httpx.RequestError: {e}")
            traceback.print_exc()
            span.set_attribute("error", True)
            span.set_attribute("error.message", str(e))
            raise HTTPException(
                status_code=500, detail=f"LLMサーバーへのリクエスト中にエラーが発生しました: {e}"
            ) from e
        except Exception as e:
            print(f"General exception: {e}")
            traceback.print_exc()
            span.set_attribute("error", True)
            span.set_attribute("error.message", str(e))
            raise HTTPException(
                status_code=500, detail=f"LLM呼び出し中に予期せぬエラーが発生しました: {e}"
            ) from e
        finally:
            elapsed = (time.perf_counter() - started) * 1000
            print(f"timing model-server {elapsed:.0f}ms model {model} {outcome}", flush=True)
