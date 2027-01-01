# Job Scheduler App

A web app for keeping track of casual interviews (informal meetings with prospective employers) and your feedback on them, and for sorting out your thoughts by talking them through with a local LLM. It is designed for a single user and has no authentication.

## Features

- Create interviews with a company name and date, listed newest first
- Talk things through with the LLM, analyze long texts and get follow-up questions. Conversations are saved per interview
- Record impressions, attractive points, concerns, level of interest and next steps, with automatic classification from the conversation

LLM inference runs locally with llama.cpp. What you type is not sent to any external service.

- The company name, notes, feedback and conversations are encrypted in the database (AES-256-GCM). The date and the two choice fields are not
- The LLM service does not write that text to its logs. Traces do contain it when monitoring is turned on

## Project structure

| Folder         | Contents                                                          |
| -------------- | ----------------------------------------------------------------- |
| `frontend/`    | Next.js 16, React 19, MUI 9, tRPC client                          |
| `backend/`     | Express 5, tRPC 11, Prisma 8 (migrations on Prisma 7), PostgreSQL |
| `llm-service/` | Python 3.15, FastAPI. Calls the llama.cpp server                  |
| `openspec/`    | Specs and change proposals                                        |

The project uses TypeScript 7 and npm workspaces, and manages Python dependencies with uv. See [ARCHITECTURE.md](ARCHITECTURE.md) for details.

## Requirements

- Node.js 26.15.1 (`.nvmrc`)
- Docker
- [uv](https://docs.astral.sh/uv/) (used for the Python checks)
- Model file `llm-service/models/Qwen3.5-4B-Q4_K_M.gguf` (about 3 GB, not included in the repository; see [STARTUP.md](STARTUP.md))

## Getting started

Interview text is encrypted in the database, so create a key first. Keep it outside the repository; the command does not overwrite an existing key, and sets permission 600:

```bash
(umask 077 && set -C && mkdir -p "$HOME/.config/job-scheduler" && openssl rand -base64 32 > "$HOME/.config/job-scheduler/encryption.key")
```

Back the key up in your password manager. **If it is lost, the text cannot be recovered.** If you already have data, convert it first (back up, with the dump encrypted, then run `encrypt-existing`) as described in [STARTUP.md](STARTUP.md#encrypt-existing-data).

```bash
export ENCRYPTION_KEY_FILE="$HOME/.config/job-scheduler/encryption.key"
```

```bash
docker compose up --build -d
```

**On a Mac**, run the model outside Docker instead of the command above, because a model in a container is too slow to use: see [Model on a Mac](STARTUP.md#model-on-a-mac).

```bash
npm install
```

```bash
npm run dev -w frontend
```

| Service     | URL                              |
| ----------- | -------------------------------- |
| Web UI      | http://localhost:3000            |
| Backend     | http://localhost:3001/trpc       |
| LLM service | http://localhost:8000            |
| llama.cpp   | http://localhost:8001            |
| Phoenix     | http://localhost:6006 (optional) |

Database migrations run when the backend container starts. See [STARTUP.md](STARTUP.md) for detailed steps and [TROUBLESHOOTING.md](TROUBLESHOOTING.md) if you run into problems (TROUBLESHOOTING is in Japanese).

## Development

### Verification

```bash
npm run verify
```

This runs lint (Biome), type checks, tests, spec validation, the build, a database harness (every procedure against a throwaway PostgreSQL, plus the backend image; needs Docker), and Python lint and tests, in that order. CI runs the same command, plus a vulnerability check, secret scanning (gitleaks) and a check that the LLM service image starts. Dependabot proposes dependency updates.

Use `npm run format` for formatting and safe automatic fixes.

### Spec-driven development (OpenSpec)

To change behavior, first write a change proposal, then implement it and archive it. The current specs are in `openspec/specs/`.

### AI agents

- [AGENTS.md](AGENTS.md): instructions for agents. `CLAUDE.md` imports it
- `.agents/skills/`: skills for OpenSpec operations, verification and adding tRPC procedures (linked from `.claude/skills/`)
- `.claude/settings.json`: Claude Code hooks. They format and lint after every file edit, and send the agent back to work if `verify` fails when it finishes

The hooks automatically run scripts from this repository (`scripts/agent/`). Review them before enabling.

## Monitoring

Monitoring is off by default (see [STARTUP.md](STARTUP.md)). When it is on, traces and logs from the LLM service are sent to Phoenix through the OpenTelemetry Collector. You can inspect LLM inputs and responses in the Phoenix UI.

## Known limitations

- No automated test uses the real model or drives the screen
- Replies are slow on an 8 GB Mac. The cause is still being investigated ([docs/loop/latency.md](docs/loop/latency.md))
- Converting existing data to encrypted form, and restoring its backup, have not been tried on real data
- PostgreSQL 18 starts with an empty database. Data in an older PostgreSQL 14 volume is not moved automatically: see [the migration steps](docs/postgres-upgrade.md)
