## Why

起動直後はバックエンドが待ち受けるまで約1分かかり、その間、画面には「Failed to fetch」とだけ出る。何をすればよいか分からない。

## What Changes

- サーバーから応答がないときは、次にすることを日本語で表示する

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `interviews`: 接続できないときの表示を追加する

## Impact

`frontend` のエラー表示だけ。API は変えない。
