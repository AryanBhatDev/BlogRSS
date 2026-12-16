#!/bin/sh
# Migrates the database, then starts the API.
#
# Migrations use DATABASE_URL_UNPOOLED (Neon's direct connection, which keeps
# one session for goose) and fall back to DATABASE_URL. A Neon compute that
# has scaled to zero takes a moment to wake, so the migration is retried a few
# times before the container gives up.
set -eu

: "${DATABASE_URL:?DATABASE_URL is not set}"
migrate_url="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"

# lib/pq (the API's driver) sends unknown URL parameters to the server, which
# rejects channel_binding. goose (pgx) understands it, so only the API's URL
# must go without it.
case "$DATABASE_URL" in
*channel_binding=*)
  echo "DATABASE_URL must not contain channel_binding (lib/pq rejects it); remove that parameter" >&2
  exit 1
  ;;
esac

attempt=1
until goose -dir /app/migrations postgres "$migrate_url" up; do
  if [ "$attempt" -ge 5 ]; then
    echo "Migrations failed after $attempt attempts" >&2
    exit 1
  fi
  echo "Migrations failed (attempt $attempt), retrying in 5s" >&2
  attempt=$((attempt + 1))
  sleep 5
done

exec /app/api
