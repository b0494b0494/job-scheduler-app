## Why

tRPC/Prisma への移行(commit `0e2a186`)で、画面が呼ぶ 6 つの手続きがバックエンドから落ちた。フィードバックの詳細表示、壁打ち、分析、自動分類が動かず、型チェックも通らない。

## What Changes

- `getScheduleById` `getSchedulesByDate` `getFeedbackById` を追加する
- `classifyFeedback` `chat` `analyzeChat` を追加し、LLM サービスへ中継する
- `getSchedules` はフィードバックを、`getFeedbacks` はスケジュールを含めて返す
- 移行前の Express 実装(`0e2a186~1`)の挙動を正とする

## Capabilities

### New Capabilities

- `schedules`: スケジュールの参照
- `feedbacks`: フィードバックの参照
- `llm-assist`: ローカル LLM による壁打ち・分析・分類

### Modified Capabilities

なし

## Impact

`backend/src/`、`docker-compose.yml`(`LLM_SERVICE_URL`)、画面の型定義。DB スキーマは変えない。
