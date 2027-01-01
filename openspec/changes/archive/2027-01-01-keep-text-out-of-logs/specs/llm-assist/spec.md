## ADDED Requirements

### Requirement: ログに本文を出さない
llm-service は、面談の内容やモデルの生成文を、標準出力のログに MUST NOT 書かない。

#### Scenario: 返答できたとき
- **WHEN** `/chat` が返答を返す
- **THEN** ログに返答の本文がない

#### Scenario: 失敗したとき
- **WHEN** 生成文を分類結果として読めない
- **THEN** ログに生成文がない
