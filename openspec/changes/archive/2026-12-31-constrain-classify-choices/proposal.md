## Why

分類のプロンプトは志望度と次のステップの選択肢を示していないため、画面の選択肢にない値が返りうる(backlog 1)。その値は選択欄に表示できないまま保存される。

## What Changes

- プロンプトに志望度と次のステップの選択肢を示す
- LLM が選択肢にない値を返したときは、空文字列にする

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `llm-assist`: 分類の志望度と次のステップを選択肢の値に限る

## Impact

`llm-service/`。API の形、DB スキーマ、画面は変えない。保存済みのデータは直さない。
