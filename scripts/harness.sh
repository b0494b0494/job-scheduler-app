#!/usr/bin/env bash
# Database harness: a throwaway PostgreSQL, the real migrations, then
#   1. every database procedure through the router,
#   2. the backend image as it ships, answering over HTTP.
set -euo pipefail
cd "$(dirname "$0")/.."

name="jsa-harness-$$"
cleanup() {
  docker rm -f "$name-app" "$name-db" >/dev/null 2>&1 || true
  docker network rm "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create "$name" >/dev/null
docker run -d --name "$name-db" --network "$name" -p 127.0.0.1::5432 \
  -e POSTGRES_PASSWORD=postgres postgres:14 >/dev/null
port=$(docker port "$name-db" 5432 | head -1 | sed 's/.*://')
# -h makes pg_isready wait for the real server, not the one that only runs during init
until docker exec "$name-db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; do sleep 1; done

# The image applies the migrations on start, exactly as in production
docker build -q -t jsa-harness-backend -f backend/Dockerfile . >/dev/null
docker run -d --name "$name-app" --network "$name" -p 127.0.0.1::3001 \
  -e DATABASE_URL="postgresql://postgres:postgres@$name-db:5432/postgres" jsa-harness-backend >/dev/null
app_port=$(docker port "$name-app" 3001 | head -1 | sed 's/.*://')
if ! curl -sf --retry 180 --retry-delay 1 --retry-all-errors "http://127.0.0.1:$app_port/trpc/listInterviews" >/dev/null; then
  docker logs "$name-app" >&2
  exit 1
fi

docker exec -i "$name-db" psql -q -v ON_ERROR_STOP=1 -U postgres <backend/harness/seed.sql
curl -sf "http://127.0.0.1:$app_port/trpc/listInterviews" | grep -q '"legacy"'

# A non-UTC zone catches timestamps being read as local time
TZ=Asia/Tokyo DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:$port/postgres" \
  npm run test:db -w backend
# Stored times are UTC, set on create and moved on update
stamps=$(docker exec "$name-db" psql -tA -U postgres -c "
  WITH now_utc AS (SELECT now() AT TIME ZONE 'utc' AS t)
  SELECT bool_and(abs(extract(epoch FROM t - i.\"createdAt\")) < 300
                  AND abs(extract(epoch FROM t - m.\"createdAt\")) < 300
                  AND i.\"updatedAt\" > i.\"createdAt\")
  FROM now_utc, \"Interview\" i JOIN \"Message\" m ON m.\"interviewId\" = i.id
  WHERE i.company = 'stamp'")
if [ "$stamps" != t ]; then
  echo "harness: wrong createdAt or updatedAt ($stamps)" >&2
  exit 1
fi
echo "harness: OK"
