## Context

予定と記録は1対1で、分けて持つ利点がない。会話は `FeedbackForm` の state にだけある。分析モードでは送信後に入力欄が空になるため、続けて自動分類ができない。

## Goals / Non-Goals

**Goals:** 会話が残る。2項目の入力で話し始められる。既存データを失わない。
**Non-Goals:** 会社という単位、比較画面、ストリーミング応答。

## Decisions

### データ

- `Interview`: `id`, `company`, `date`(`@db.Date`), `notes?`, 6項目, `createdAt`, `updatedAt`
- `Message`: `id`, `interviewId`(面談の削除で一緒に削除), `sender`(`user` / `llm`), `text`, `createdAt`
- 会話は別テーブルにする。JSON の列は、追記のたびに全体を書き換えるので使わない
- 入力が1つの更新系手続きも `{ id }` の形にする(`express.json()` は数値だけの本文を受け付けない)
- 日付は API で `yyyy-MM-dd` の文字列にする。時差で日がずれないようにするため

### 移行

1つの Prisma migration で、表の作成、データのコピー、旧表の削除を行う。

- 予定1件が面談1件になる。`title` は `company`、`description` は `notes`。ID は予定の ID を引き継ぎ、連番を進める
- フィードバックがない予定も、空の面談として残す
- 選択肢にない志望度と次のステップは、`other` に「志望度(旧): 値」の形で追記し、元の項目は空にする

### 手続き

`listInterviews` `getInterview` `createInterview` `updateInterview` `deleteInterview` `sendMessage` `summarizeInterview`。志望度と次のステップは、入力でも選択肢に限る。

- `sendMessage` は、利用者の発言を保存してから LLM を呼び、返答を保存する。失敗しても発言は残り、再送は新しい発言になる
- LLM に渡すのは、新しい発言から合計 3000 文字までにする(`N_CTX` が 4096 のため)。保存は全件。3000 文字は仮の値
- `summarizeInterview` は、画面の入力中の値を受け取り、空の項目だけを分類結果で埋めて返す。保存はしない

### 画面

- `/interviews`: 一覧と新規作成(会社名、日付。日付の初期値は今日)
- `/interviews/[id]`: 会話、6項目の確認と保存、削除(確認ダイアログ付き)
- `/` は `/interviews` へ移す。旧画面は削除する

## Risks / Trade-offs

- 移行は元に戻せない → 適用前に `pg_dump` で退避する手順を `STARTUP.md` に書く
- 実際の DB を使う自動テストがない → 移行は、サンプルデータを入れた DB で手で確認する
- 面談の予定をカレンダーで見られなくなる → 予定はカレンダーアプリで管理する前提にする
