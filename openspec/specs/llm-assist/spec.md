# llm-assist Specification

## Purpose

ローカルで動く LLM を使い、面談の感想を壁打ち・分析・分類する振る舞いを定める。外部サービスには送信しない。

## Requirements

### Requirement: 壁打ちの返答を得られる
システムは会話履歴を LLM サービスの `/chat` に渡し、返答を SHALL 返す。

#### Scenario: 返答する
- **WHEN** `chat` を会話履歴で呼ぶ
- **THEN** LLM サービスの `reply` が返る

### Requirement: 長文を分析して質問を返す
システムは文章を再構成してから深掘り質問を生成し、両方をまとめて SHALL 返す。

#### Scenario: 分析する
- **WHEN** `analyzeChat` を文章で呼ぶ
- **THEN** `/chat/rephrase` の結果が `/chat/deep_dive_questions` に渡り、両方を含む返答になる

### Requirement: 文章を項目に分類できる
システムは文章を LLM サービスの `/classify-feedback` に渡し、6 項目を SHALL 返す。

#### Scenario: 分類する
- **WHEN** `classifyFeedback` を文章で呼ぶ
- **THEN** impression, attraction, concern, aspiration, next_step, other が返る

### Requirement: LLM の失敗はエラーとして伝える
システムは LLM サービスが失敗したとき、成功の応答を返しては MUST NOT ならない。

#### Scenario: サービスがエラーを返す
- **WHEN** LLM サービスが 500 を返す
- **THEN** 手続きはエラーになる

### Requirement: 分類の選択項目は画面の選択肢に収まる
システムは志望度を「高め」「普通」「低め」か空、次のステップを「次に進めたい」「保留」「辞退」か空で SHALL 返す。

#### Scenario: 選択肢にない値
- **WHEN** モデルが志望度に選択肢にない値を返す
- **THEN** 志望度は空で返る
