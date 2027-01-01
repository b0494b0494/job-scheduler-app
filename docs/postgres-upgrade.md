# PostgreSQL の移行計画

backlog 5。PostgreSQL 14 はサポートが終わっているので、18 へ移します。**この計画はまだ実行も確認もしていません。**

## 注意

- 大きな版の違いは、データのフォルダをそのまま引き継げません。書き出して、読み込み直します
- 18 の公式イメージは、ボリュームの置き場所が `/var/lib/postgresql` に変わっています
- 書き出したファイルには面談のメモが入ります。リポジトリの外に置き、共有しないでください
- 古いボリュームは消しません。戻すときに使います
- `unify_interview` より前のデータがある場合は、先に [STARTUP.md](../STARTUP.md) のバックアップも確認してください

## 手順

### 1. 書き出す(14 のまま)

```bash
docker compose up -d db
```

```bash
docker compose exec -T db pg_dump -U postgres --clean --if-exists job_scheduler > ~/job_scheduler_pg14.sql
```

ファイルが空でないことを確かめてから、止めます。

```bash
ls -l ~/job_scheduler_pg14.sql
```

```bash
docker compose down
```

`-v` は付けないでください。データが消えます。

### 2. 設定を変える

| ファイル             | 変更                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------- |
| `docker-compose.yml` | イメージを `postgres:18`、ボリュームを新しい名前 `postgres18_data:/var/lib/postgresql` にする |
| `scripts/harness.sh` | イメージを `postgres:18` にする                                                               |

### 3. 読み込む(18)

```bash
docker compose up -d db
```

```bash
docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 job_scheduler < ~/job_scheduler_pg14.sql
```

### 4. 確かめる

- `npm run verify` が通る
- アプリを起動し、面談の件数と内容が移行前と同じ

## 戻し方

設定の変更を取り消して起動すると、古いボリュームの 14 がそのまま使えます。移行後に追加したデータは戻りません。
