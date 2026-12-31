## ADDED Requirements

### Requirement: モデルは会話形式で呼ぶ
システムはモデルを chat 形式で思考モードなしで SHALL 呼び、壁打ちの会話は役割つきで渡す。

#### Scenario: 思考モードを無効にする
- **WHEN** llm-service がモデルを呼ぶ
- **THEN** chat 形式の要求になり、思考モードは無効になる

#### Scenario: 会話を役割つきで渡す
- **WHEN** `/chat` に利用者とアシスタントの発言を渡す
- **THEN** 指示の後に、発言の順で役割つきのメッセージになる
