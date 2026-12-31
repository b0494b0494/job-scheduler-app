# 分類の評価

架空の面談メモ6件を `/classify-feedback` に送り、志望度と次のステップの一致、各項目に含まれるべき語を数えます。実際の面談メモは追加しないでください。

LLMサービスとモデルを起動した状態で実行します。

```bash
cd llm-service && uv run python -m evals.classify
```

- 出力はモデルの揺れがあるので、比較するときは3回実行して見比べます。
- 語の一致は簡易な指標です。点数だけでなく、実際の出力も読んでください。
- 結果は、使ったモデル名と一緒に `docs/loop/journal.md` に残します。

## 確認用のケース

`classify_holdout.jsonl` は、プロンプトの調整が6件だけに合っていないかを見るためのものです。このファイルの結果を見て文面を直さないでください。

```bash
cd llm-service && uv run python -m evals.classify evals/classify_holdout.jsonl
```

## 壁打ちの返答の形

`chat_cases.jsonl`(調整用)と `chat_holdout.jsonl`(確認用)の返答が、短い質問1つになっているかを見ます。質問の良し悪しは測りません。

```bash
cd llm-service && uv run python -m evals.chat
```

## 分析の再構成

`rephrase_cases.jsonl`(調整用)と `rephrase_holdout.jsonl`(確認用)で、書き手の視点、意向、要点が残るかを見ます。単語の有無を見るだけです。

```bash
cd llm-service && uv run python -m evals.rephrase
```
