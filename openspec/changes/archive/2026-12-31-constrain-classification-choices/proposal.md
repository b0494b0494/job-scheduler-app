## Why

分類のプロンプトが志望度と次のステップの選択肢を示していないため、モデルが画面にない値や空を返す。評価(6件)は 12/19 で、失敗はすべてこの2項目だった。

## What Changes

- プロンプトに選択肢を明記する
- 選択肢にない値は空にして返す

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `llm-assist`: 分類の2項目は、画面の選択肢か空で返る

## Impact

`llm-service/prompts/classify_feedback.py`、`llm-service/routers/feedback_router.py`。API の形は変えない。
