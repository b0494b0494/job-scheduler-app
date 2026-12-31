# schedules Specification

## Purpose

面談の予定を一覧・ID・日付で参照する振る舞いを定める。予定には、記録済みのフィードバックが紐づいた状態で返る。

## Requirements

### Requirement: スケジュールはフィードバックとともに取得できる
システムは一覧・ID 指定のどちらでも、紐づくフィードバックを含めてスケジュールを SHALL 返す。

#### Scenario: ID で取得する
- **WHEN** `getScheduleById` を存在する ID で呼ぶ
- **THEN** そのスケジュールがフィードバックを含んで返る

#### Scenario: 存在しない ID
- **WHEN** `getScheduleById` を存在しない ID で呼ぶ
- **THEN** `NOT_FOUND` エラーになる

### Requirement: 日付でスケジュールを絞り込める
システムは `yyyy-MM-dd` を受け取り、その日のスケジュールだけを SHALL 返す。

#### Scenario: 日付で取得する
- **WHEN** `getSchedulesByDate` を `2026-12-31` で呼ぶ
- **THEN** UTC の `2026-12-31T00:00:00Z` 以上、翌日 0 時未満のものが返る

#### Scenario: 形式が違う
- **WHEN** 日付でない文字列を渡す
- **THEN** 入力エラーになる
