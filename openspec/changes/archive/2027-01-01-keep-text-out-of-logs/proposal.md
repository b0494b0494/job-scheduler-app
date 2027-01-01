## Why

llm-service が、返答や分類の生成文を標準出力に書いている。Docker のログに面談の内容が平文で残る。

## What Changes

- ログには本文を出さず、エラーの種類だけを出す

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `llm-assist`: ログに本文を出さない

## Impact

`llm-service` のログ出力だけ。応答は変えない。監視を有効にしたときのトレース(本文を含む)は変えない。
