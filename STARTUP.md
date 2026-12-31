# Project Startup Guide

Requires Node 26.15.1 (`.nvmrc`), Docker, and [uv](https://docs.astral.sh/uv/) for Python checks.

Put the GGUF model in `llm-service/models/` (see `docker-compose.yml` for the file name).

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
