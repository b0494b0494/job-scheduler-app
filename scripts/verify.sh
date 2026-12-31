#!/usr/bin/env bash
# The one gate shared by people, agents and CI.
set -euo pipefail
cd "$(dirname "$0")/.."

export OPENSPEC_TELEMETRY=0 NEXT_TELEMETRY_DISABLED=1

npm run check
npm run build

if command -v uv >/dev/null; then
  (cd llm-service && uv run ruff check . && uv run ruff format --check . && uv run pytest -q)
else
  echo "verify: uv is not installed, so the Python checks cannot run" >&2
  exit 1
fi
