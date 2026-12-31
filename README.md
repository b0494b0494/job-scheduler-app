# Job Scheduler App

カジュアル面談の予定とフィードバックを記録し、ローカルLLMとの壁打ちで考えを整理するWebアプリです。1人で使うことを前提にしていて、認証はありません。

## できること

- 面談の予定の登録と、カレンダー表示
- フィードバック(感想、魅力点、懸念点、志望度、次のステップ)の記録と閲覧
- LLMとの壁打ち、長文の分析と深掘り質問、項目への自動分類

LLMの推論は手元の llama.cpp で行い、入力した内容を外部のサービスに送りません。

## 構成

| フォルダ       | 内容                                                                |
| -------------- | ------------------------------------------------------------------- |
| `frontend/`    | Next.js 16、React 19、MUI 9、tRPCクライアント                       |
| `backend/`     | Express 5、tRPC 11、Prisma 7、PostgreSQL                            |
| `llm-service/` | Python 3.15、FastAPI、LangGraph。llama.cpp のサーバーを呼び出します |
| `openspec/`    | 仕様と変更提案                                                      |

TypeScript 7 と npm workspaces を使い、Pythonの依存は uv で管理しています。詳しくは [ARCHITECTURE.md](ARCHITECTURE.md) を参照してください。

## 必要なもの

- Node.js 26.15.1(`.nvmrc`)
- Docker
- [uv](https://docs.astral.sh/uv/)(Pythonの検証に使います)
- モデルファイル `llm-service/models/mistral-7b-instruct-v0.2.Q2_K.gguf`(リポジトリには含まれません)

## 起動

```bash
docker compose up --build -d
```

```bash
npm install
```

```bash
npm run dev -w frontend
```

| サービス     | URL                        |
| ------------ | -------------------------- |
| 画面         | http://localhost:3000      |
| バックエンド | http://localhost:3001/trpc |
| LLMサービス  | http://localhost:8000      |
| llama.cpp    | http://localhost:8001      |
| Phoenix      | http://localhost:6006      |

DBのマイグレーションは、バックエンドのコンテナ起動時に実行されます。手順の詳細は [STARTUP.md](STARTUP.md)、困ったときは [TROUBLESHOOTING.md](TROUBLESHOOTING.md) を参照してください。

## 開発

### 検証

```bash
npm run verify
```

lint(Biome)、型チェック、テスト、仕様の検証、ビルド、Pythonの lint とテストを順に実行します。CIも同じコマンドを使い、あわせて脆弱性チェックと秘密情報スキャン(gitleaks)を行います。依存の更新は Dependabot が提案します。

整形と安全な自動修正は `npm run format` です。

### 仕様駆動(OpenSpec)

振る舞いを変えるときは、先に変更提案を書き、実装してからアーカイブします。現在の仕様は `openspec/specs/` にあります。

### AIエージェント

- [AGENTS.md](AGENTS.md): エージェント向けの指示。`CLAUDE.md` はこれを読み込みます
- `.agents/skills/`: OpenSpecの操作、検証、tRPC手続き追加のスキル(`.claude/skills/` からリンク)
- `.claude/settings.json`: Claude Code のフック。ファイル編集のたびに整形とlintを行い、作業の終了時に `verify` が失敗していれば差し戻します

フックはこのリポジトリのスクリプト(`scripts/agent/`)を自動で実行します。内容を確認してから有効にしてください。

## 監視

LLMサービスのトレースとログは、OpenTelemetry Collector を経由して Phoenix に送られます。LLMへの入力と応答を Phoenix の画面で確認できます。

## 既知の制限

- `/feedbacks/new` には予定を選ぶ手段がなく、フォームが入力できません
- 実際のDBとモデルを使った自動テストはありません
- Dockerイメージのビルドは、現在の構成ではまだ確認していません
- PostgreSQL 14 はサポートが終了しています
