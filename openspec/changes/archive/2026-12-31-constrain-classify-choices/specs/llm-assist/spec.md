## ADDED Requirements

### Requirement: 志望度と次のステップは選択肢の値になる
システムは分類結果の aspiration を `高め` `普通` `低め` のいずれか、next_step を `次に進めたい` `保留` `辞退` のいずれかで SHALL 返し、当てはまらないときは空文字列を返す。

#### Scenario: 選択肢を LLM に示す
- **WHEN** `/classify-feedback` を文章で呼ぶ
- **THEN** LLM に渡すプロンプトが 6 つの選択肢をすべて含む

#### Scenario: 選択肢の値はそのまま返す
- **WHEN** LLM が aspiration に `低め`、next_step に `辞退` を返す
- **THEN** 応答も同じ値になる

#### Scenario: 選択肢にない値は空にする
- **WHEN** LLM が aspiration に `とても高い`、next_step に `null` を返す
- **THEN** 応答の 2 項目は空文字列になる
