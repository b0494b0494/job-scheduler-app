## MODIFIED Requirements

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
