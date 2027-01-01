# interviews Specification

## Purpose

面談を会社名と日付で作成し、一覧と ID で参照、更新、削除する振る舞いを定める。壁打ちの会話は面談ごとに保存し、あとから読み返せる。

## Requirements

### Requirement: 会社名と日付で面談を作れる
システムは会社名と `yyyy-MM-dd` の日付だけで面談を SHALL 作成する。

#### Scenario: 作成する
- **WHEN** `createInterview` を会社名と日付で呼ぶ
- **THEN** 6 項目が空の面談が返る

#### Scenario: 会社名が空
- **WHEN** 空白だけの会社名を渡す
- **THEN** 入力エラーになる

### Requirement: 面談を参照できる
システムは面談の一覧を日付の新しい順に、ID 指定では会話を古い順に含めて SHALL 返す。

#### Scenario: 一覧を取得する
- **WHEN** `listInterviews` を呼ぶ
- **THEN** 日付の新しい順で返る

#### Scenario: ID で取得する
- **WHEN** `getInterview` を存在する ID で呼ぶ
- **THEN** 面談と会話が返る

#### Scenario: 存在しない ID
- **WHEN** `getInterview` を存在しない ID で呼ぶ
- **THEN** `NOT_FOUND` エラーになる

### Requirement: 面談を更新・削除できる
システムは任意の項目を SHALL 更新でき、削除では会話も一緒に削除する。志望度は `高め` `普通` `低め`、次のステップは `次に進めたい` `保留` `辞退`、または空に限る。

#### Scenario: 一部を更新する
- **WHEN** `updateInterview` を感想なしで呼ぶ
- **THEN** 指定した項目だけが更新される

#### Scenario: 選択肢にない値
- **WHEN** 志望度に `とても高い` を渡す
- **THEN** 入力エラーになる

#### Scenario: 削除する
- **WHEN** `deleteInterview` を呼ぶ
- **THEN** 面談とその会話が削除される

### Requirement: 会話を面談に保存する
システムは利用者の発言と LLM の返答を、面談に SHALL 保存する。

#### Scenario: 発言して返答を得る
- **WHEN** `sendMessage` を呼んで LLM が返答する
- **THEN** 発言と返答がこの順で保存される

#### Scenario: LLM が失敗する
- **WHEN** `sendMessage` の LLM 呼び出しが失敗する
- **THEN** 手続きはエラーになり、利用者の発言は保存されたまま残る

### Requirement: 接続できないときは次にすることを示す
画面は、サーバーから応答がないとき、ブラウザの英語のエラー文ではなく、待って読み込み直すことを SHALL 案内する。サーバーが返したエラーは、その文をそのまま表示する。

#### Scenario: サーバーから応答がない
- **WHEN** 呼び出しがサーバーに届かない
- **THEN** 待って読み込み直す案内が表示される

#### Scenario: サーバーがエラーを返す
- **WHEN** サーバーがエラーを返す
- **THEN** サーバーのエラー文が表示される

### Requirement: 本文は暗号化して保存する
システムは面談の本文の項目と会話を暗号化して SHALL 保存し、参照するときは復号して返す。鍵がないときは平文で保存しては MUST NOT ならない。

#### Scenario: 保存と参照
- **WHEN** 本文を保存して参照する
- **THEN** データベースの値は暗号文で、返る値は元の本文になる

#### Scenario: 鍵がない
- **WHEN** 鍵を指定せずに起動する
- **THEN** 起動が失敗する

#### Scenario: 改ざん
- **WHEN** 暗号文が書き換えられている
- **THEN** 参照はエラーになる
