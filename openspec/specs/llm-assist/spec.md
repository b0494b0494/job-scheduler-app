# llm-assist Specification

## Purpose

ローカルで動く LLM を使い、面談の感想を壁打ち・分析・分類する振る舞いを定める。外部サービスには送信しない。

## Requirements

### Requirement: 壁打ちの返答を得られる
システムは面談に保存した会話のうち、新しい発言から合計 3000 文字までを LLM サービスの `/chat` に古い順で渡し、返答を SHALL 返す。

#### Scenario: 返答する
- **WHEN** `sendMessage` を壁打ちモードで呼ぶ
- **THEN** 保存済みの会話と今回の発言が渡り、LLM サービスの `reply` が返る

#### Scenario: 会話が長い
- **WHEN** 会話の合計が 3000 文字を超える
- **THEN** 古い発言は渡さず、今回の発言は必ず渡す

### Requirement: 長文を分析して質問を返す
システムは分析モードの発言を再構成してから深掘り質問を生成し、両方をまとめて SHALL 返す。

#### Scenario: 分析する
- **WHEN** `sendMessage` を分析モードで呼ぶ
- **THEN** `/chat/rephrase` の結果が `/chat/deep_dive_questions` に渡り、両方を含む返答になる

### Requirement: 文章を項目に分類できる
システムは面談の利用者の発言を新しいものから合計 3000 文字まで LLM サービスの `/classify-feedback` に古い順で渡し、空の項目だけを結果で埋めて 6 項目を SHALL 返す。結果は保存しない。

#### Scenario: 分類する
- **WHEN** `summarizeInterview` を発言のある面談で呼ぶ
- **THEN** impression, attraction, concern, aspiration, next_step, other が返り、面談は更新されない

#### Scenario: 入力済みの項目がある
- **WHEN** 感想を入力した状態で `summarizeInterview` を呼ぶ
- **THEN** 感想は入力した値のままになる

#### Scenario: 発言がない
- **WHEN** 利用者の発言がない面談で呼ぶ
- **THEN** 入力エラーになる

### Requirement: LLM の失敗はエラーとして伝える
システムは LLM サービスが失敗したとき、成功の応答を返しては MUST NOT ならない。

#### Scenario: サービスがエラーを返す
- **WHEN** LLM サービスが 500 を返す
- **THEN** 手続きはエラーになる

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

### Requirement: モデルは会話形式で呼ぶ
システムはモデルを chat 形式で思考モードなしで SHALL 呼び、壁打ちの会話は役割つきで渡す。

#### Scenario: 思考モードを無効にする
- **WHEN** llm-service がモデルを呼ぶ
- **THEN** chat 形式の要求になり、思考モードは無効になる

#### Scenario: 会話を役割つきで渡す
- **WHEN** `/chat` に利用者とアシスタントの発言を渡す
- **THEN** 指示の後に、発言の順で役割つきのメッセージになる

### Requirement: モデルの準備中は待つように伝える
システムは、モデルサーバーが読み込み中か接続できないとき、準備中であり少し待って送り直すことを SHALL 伝える。

#### Scenario: モデルサーバーが準備中
- **WHEN** モデルサーバーが 503 を返すか、接続できない
- **THEN** llm-service は 503 を返す

#### Scenario: 画面に伝える
- **WHEN** LLM サービスが 503 を返す
- **THEN** 手続きは「モデルを準備中です」というエラーになる

### Requirement: ログに本文を出さない
llm-service は、面談の内容やモデルの生成文を、標準出力のログに MUST NOT 書かない。

#### Scenario: 返答できたとき
- **WHEN** `/chat` が返答を返す
- **THEN** ログに返答の本文がない

#### Scenario: 失敗したとき
- **WHEN** 生成文を分類結果として読めない
- **THEN** ログに生成文がない
