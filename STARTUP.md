# Project Startup Guide

Requires Node 26.15.1 (`.nvmrc`), Docker, and [uv](https://docs.astral.sh/uv/) for Python checks.

Put the GGUF model in `llm-service/models/` (see `docker-compose.yml` for the file name).

## Back up before upgrading

The migration `unify_interview` moves schedules and feedback into interviews and drops the old tables. It cannot be undone. If you have data, back it up before starting the new backend. The file contains your notes, so keep it outside the repository.

```bash
docker compose up -d db
```

```bash
docker compose exec -T db pg_dump -U postgres job_scheduler > ~/job_scheduler_backup.sql
```

## Backend, database and LLM services

```bash
docker compose up --build -d
```

Database migrations run when the backend container starts.

## Frontend

```bash
npm install
```

```bash
npm run dev -w frontend
```

The frontend is at http://localhost:3000.

## Checks

```bash
npm run verify
```
