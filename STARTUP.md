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

## Encryption key

Interview text (company, notes, feedback and the conversations) is encrypted in the database. The backend does not start without a key. **If you lose the key, that text cannot be recovered**, not even from a database backup.

Create the key once, yourself, outside the repository. The command refuses to overwrite an existing file, and the file gets permission 600:

```bash
(umask 077 && set -C && mkdir -p "$HOME/.config/job-scheduler" && openssl rand -base64 32 > "$HOME/.config/job-scheduler/encryption.key")
```

Back it up in your password manager right away (`pbcopy < "$HOME/.config/job-scheduler/encryption.key"` copies it; copy something else afterwards). Do not put the key itself in the repository, `.env`, a chat or a log.

In every terminal where you start the backend, say where the file is. This is the path, not the key:

```bash
export ENCRYPTION_KEY_FILE="$HOME/.config/job-scheduler/encryption.key"
```

Docker Compose passes the file to the backend as a secret. Without the variable, the other services still work, but the backend stops at startup. On Linux, the container runs as user ID 1000, which must be able to read the file.

## Encrypt existing data

Do this once if the database already holds interviews, after creating the key and setting `ENCRYPTION_KEY_FILE`.

1. Stop the backend and build the new image.

```bash
docker compose stop backend && docker compose build backend && docker compose up -d db
```

2. Back up, encrypting the dump as it is written. It asks for a passphrase; keep that in your password manager too.

The file name has the time in it, so running this again does not overwrite an earlier backup. Keep using the same terminal, which remembers the name.

```bash
BACKUP="$HOME/job_scheduler_before_encryption_$(date +%Y%m%d%H%M%S).sql.enc"
```

```bash
docker compose exec -T db pg_dump -U postgres --clean --if-exists job_scheduler < /dev/null | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -out "$BACKUP"
```

Check that the backup is complete before you go on. This must print `1`:

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in "$BACKUP" | grep -c 'PostgreSQL database dump complete'
```

3. Convert. If it is interrupted, or reports skipped rows, run it again; it only converts what is left.

```bash
docker compose run --rm backend node dist/encrypt-existing.js
```

4. Start the app and check that the number of interviews is the same and the text is readable.

5. PostgreSQL keeps the old rows in its files until they are rewritten. After the check, rewrite the tables. Traces can remain in the write-ahead log for a while; disk encryption (FileVault) covers them.

```bash
docker compose exec -T db psql -U postgres job_scheduler -c 'VACUUM FULL "Interview", "Message"' -c 'CHECKPOINT'
```

To go back to the data as it was (anything added after the backup is lost), first run the completeness check above. The restore is one transaction: if it fails, nothing changes.

```bash
docker compose stop backend
```

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in "$BACKUP" | docker compose exec -T db psql -q --single-transaction -v ON_ERROR_STOP=1 -U postgres job_scheduler
```

Older unencrypted dumps, such as the one from "Back up before upgrading", still contain your text. Encrypt or delete them.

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
