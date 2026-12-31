# Project Startup Guide

Requires Node 26.15.1 (`.nvmrc`), Docker, and [uv](https://docs.astral.sh/uv/) for Python checks.

Download `Qwen3.5-4B-Q4_K_M.gguf` (about 3 GB, Apache-2.0) from [ggml-org/Qwen3.5-4B-GGUF](https://huggingface.co/ggml-org/Qwen3.5-4B-GGUF) into `llm-service/models/`.

## Back up before upgrading

The migration `unify_interview` moves schedules and feedback into interviews and drops the old tables. It cannot be undone. If you have data, back it up before starting the new backend. The file contains your notes, so keep it outside the repository.

```bash
docker compose up -d db
```

```bash
docker compose exec -T db pg_dump -U postgres job_scheduler > ~/job_scheduler_backup.sql
```

## Backend, database and LLM services

On a Mac, follow "Model on a Mac" below instead of the plain command.

```bash
docker compose up --build -d
```

Database migrations run when the backend container starts.

## Model on a Mac

Docker on macOS cannot use the GPU. On an 8 GB M2 the model in a container took about 6 minutes to load, and every reply exceeded the 60 second limit. Instead, run llama.cpp on the Mac (`brew install llama.cpp`):

```bash
llama-server -m llm-service/models/Qwen3.5-4B-Q4_K_M.gguf --host 127.0.0.1 --port 8001 -c 4096 --cache-ram 512
```

Then, in another terminal, start the rest without the model server container:

```bash
LLM_SERVER_URL=http://host.docker.internal:8001 docker compose up --build -d --scale llama-server=0
```

`--cache-ram 512` caps the prompt cache (the default limit is 8 GB).

## Monitoring (optional)

The OpenTelemetry Collector and Phoenix do not start by default, to keep the machine light. To use them, add this to the start command:

```bash
OTEL_SDK_DISABLED=false docker compose --profile observability up --build -d
```

On a Mac, keep `LLM_SERVER_URL=...` and `--scale llama-server=0` from above.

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
