## Why

このアプリの目的は、面談直後の曖昧な印象を言葉にして次の行動を決めること。しかし、記録の前に予定の作成が必要で、壁打ちの会話は画面を閉じると消える。`/feedbacks/new` では入力もできない。

## What Changes

- **BREAKING**: 予定(Schedule)とフィードバック(Feedback)を「面談」(Interview)1つに統合し、API と画面を置き換える
- 壁打ちと分析の会話を、面談ごとに保存する
- 会社名と日付だけで面談を作り、すぐ話し始められるようにする
- 6項目はすべて任意にする。自動分類は入力済みの項目を上書きしない
- **BREAKING**: カレンダーを廃止し、日付の新しい順の一覧にする
- 既存の予定とフィードバックは、DB の移行で引き継ぐ

## Capabilities

### New Capabilities

- `interviews`: 面談の作成、参照、更新、削除と、会話の保存

### Modified Capabilities

- `llm-assist`: 壁打ち・分析・分類を、面談に保存した会話に対して行う
- `schedules`: 廃止する
- `feedbacks`: 廃止する

## Impact

`backend/`(スキーマ、移行、手続き)、`frontend/`(画面、`@mui/x-date-pickers` と `date-fns` の削除)、`README.md`、`ARCHITECTURE.md`、`docs/loop/`。`llm-service/` は変えない。backlog 2 と 8 を解消する。

## Non-Goals

会社をまたいだ比較、認証、モデルや呼び出し方の変更。
