# job-scheduler-app

Single-user local app: record casual interviews and feedback, and think them through with a local LLM.

## Layout

| Path           | What                                           |
| -------------- | ---------------------------------------------- |
| `frontend/`    | Next.js (pages router), MUI, tRPC client       |
| `backend/`     | Express + tRPC + Prisma (PostgreSQL)           |
| `llm-service/` | FastAPI in front of llama.cpp                  |
| `openspec/`    | Specs (current behaviour) and change proposals |

## Commands

- `npm run verify` : the one gate (lint, types, tests, specs, build, database harness, Python). Same as CI.
- `npm run harness` : every database procedure against a throwaway PostgreSQL, plus the backend
  image. Needs Docker; part of `verify`.
- After editing `schema.prisma`: `prisma7 migrate dev` (in `backend/`), then
  `npm run contract -w backend` and commit `backend/src/prisma/`.
- `npm run format` : apply Biome formatting and safe fixes.
- `npm test` : backend tests. Python: `uv run pytest` in `llm-service/`.
- `docker compose up --build -d` then `npm run dev -w frontend` : run the app (see `STARTUP.md`).

## Workflow

1. Behaviour change: write an OpenSpec proposal first (`openspec-propose` skill), implement it
   (`openspec-apply-change`), then archive it (`openspec-archive-change`).
   Typos, dependency bumps and refactors that keep behaviour need no proposal.
2. Add or update a test for each spec scenario.
3. Finish only when `npm run verify` passes. Never weaken a check or delete a test to get there.

Improvement laps follow the `improve-loop` skill and `docs/loop/`.

## Rules

- `frontend/` imports only types from `backend/`.
- Procedures reach the database and the LLM through `ctx`, so tests can replace them.
- A new text column holding what the user wrote is encrypted in `router.ts` and added to
  `check-key.ts` and `encrypt-existing.ts`. Never log that text. Never create or read a real key.
- LLM inference stays local. Do not send feedback text to external services.
- Do not read or commit `.env` files or secrets. `.env.example` holds placeholder values only.
- Do not commit `node_modules`, build output or model files.

## Known gaps

- No end-to-end test drives the screen or uses the real model. The database harness covers the
  procedures against a real PostgreSQL.
