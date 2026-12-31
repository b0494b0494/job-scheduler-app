## Why

手元の評価で、Qwen3.5-4B(Q4_K_M、Apache-2.0)は Mistral 7B より精度も速さも上だった(確認用 8/10 と 6〜7/10、1件 4〜6 秒と 7〜11 秒)。今の呼び出しは文章補完で、会話型モデルに合わない。

## What Changes

- モデルを Qwen3.5-4B にする
- LLM を chat 形式で呼び、思考モードを無効にする
- Docker のモデルサーバーを llama.cpp 公式イメージにする

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `llm-assist`: 会話は役割つきで渡し、返答に思考を含めない

## Impact

`llm-service`、`docker-compose.yml`、起動手順。llm-service の API の形は変えない。モデルファイル(約3.03GB)を各自で取得する必要がある。
