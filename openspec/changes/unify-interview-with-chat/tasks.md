## 1. データ

- [x] 1.1 `schema.prisma` に `Interview` と `Message` を定義し、`Schedule` と `Feedback` を外す
- [x] 1.2 データをコピーしてから旧表を削除する migration を書く
- [x] 1.3 サンプルデータ(記録なしの予定、選択肢にない値を含む)を入れた DB で移行を確認する
- [x] 1.4 適用前の `pg_dump` 手順を `STARTUP.md` に書く

## 2. バックエンド

- [x] 2.1 面談の作成、参照、更新、削除の手続きを作る
- [x] 2.2 `sendMessage` と `summarizeInterview` を作る
- [x] 2.3 旧手続きを削除する
- [x] 2.4 仕様のシナリオをテストにする

## 3. 画面

- [x] 3.1 `/interviews` と `/interviews/[id]` を作る
- [x] 3.2 旧画面、カレンダー、不要な依存を削除し、メニューと `/` を直す
- [x] 3.3 起動して、作成、会話、再読み込み、分類、保存、削除を確認する

## 4. 文書と確認

- [x] 4.1 `README.md`、`ARCHITECTURE.md`、`AGENTS.md`、`docs/loop/` を直す
- [ ] 4.2 `npm run verify` を通す
- [ ] 4.3 アーカイブし、空になる `openspec/specs/schedules` と `feedbacks` を削除する
