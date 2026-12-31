## ADDED Requirements

### Requirement: フィードバックはスケジュールとともに取得できる
システムは一覧・ID 指定のどちらでも、紐づくスケジュールを含めてフィードバックを SHALL 返す。

#### Scenario: ID で取得する
- **WHEN** `getFeedbackById` を存在する ID で呼ぶ
- **THEN** そのフィードバックがスケジュールを含んで返る

#### Scenario: 存在しない ID
- **WHEN** `getFeedbackById` を存在しない ID で呼ぶ
- **THEN** `NOT_FOUND` エラーになる
