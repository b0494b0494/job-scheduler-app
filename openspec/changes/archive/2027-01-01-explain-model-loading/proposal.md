## Why

モデルの読み込み中に送ると、理由の分からないエラーになる。少し待てば使えることが伝わらない。

## What Changes

- モデルサーバーが準備中(503)か接続できないとき、llm-service は 503 を返す
- バックエンドは、準備中であることを日本語で伝える

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `llm-assist`: モデルの準備中を区別して伝える

## Impact

`llm-service` と `backend` のエラー処理。成功時の応答は変えない。
