#!/usr/bin/env bash
# Starts the Go API for the e2e suite on a fresh database. Expects the
# docker-compose Postgres to be up (`pnpm e2e` at the repo root does that).
set -euo pipefail
cd "$(dirname "$0")/../../api"

db="${DATABASE_URL##*/}"
db="${db%%\?*}"
docker compose exec -T postgres psql -q -U blogrss -d blogrss -v ON_ERROR_STOP=1 \
  -c "SET client_min_messages = warning" \
  -c "DROP DATABASE IF EXISTS $db WITH (FORCE)" \
  -c "CREATE DATABASE $db"
goose -dir sql/schema postgres "$DATABASE_URL" up >/dev/null
go build -o bin/api-e2e .
exec ./bin/api-e2e
