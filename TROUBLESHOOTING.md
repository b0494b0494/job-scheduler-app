# 困ったときに

起動の手順は [STARTUP.md](STARTUP.md) を見てください。

## 画面に「サーバーにつながりません」と出る

起動した直後は、バックエンドがマイグレーションを終えて待ち受けるまで1分ほどかかることがあります。少し待って、読み込み直してください。続く場合はログを確認します。

```bash
docker compose logs backend
```

## モデルサーバーが起動しない

モデルファイル `llm-service/models/Qwen3.5-4B-Q4_K_M.gguf` があるか確認してください。入手先は [STARTUP.md](STARTUP.md) にあります。

## 返答が遅い、時間切れになる

モデルサーバーへの呼び出しは、1回60秒で打ち切ります。

- Mac では、モデルをコンテナではなく直接動かしてください(STARTUP.md の「Model on a Mac」)
- モデルの読み込みが終わる前に送ると「モデルを準備中です」と出ます。少し待って送り直してください
- メモリが少ないと遅くなります。8GB の Mac では、ほかの重いアプリを終了してください

どこで時間がかかっているかは、ログの `timing` の行で分かります。

```bash
docker compose logs backend llm-service | grep timing
```

読み方は [docs/loop/latency.md](docs/loop/latency.md) の「区間のログ」にあります。

## Mac が重い

- 使わないときは `docker compose stop` と、モデルサーバーの終了(Ctrl+C)
- 監視(Phoenix と otel-collector)は、必要なときだけ起動します

## Phoenix にトレースが表示されない

Phoenix が認証を求めて、受け付けを 401 で断ることがあります(未解決)。アプリの動作には影響しません。
