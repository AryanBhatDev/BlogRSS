# syntax=docker/dockerfile:1
# The Go API: a static binary plus goose and the migrations, so the container
# migrates the database before it serves (docker-entrypoint.sh).
# Build from the repo root: docker build -f apps/api/Dockerfile .

FROM golang:1.26-alpine AS build
WORKDIR /src
ENV CGO_ENABLED=0
# goose with the Postgres driver only (the others are left out by build tag).
RUN go install -trimpath -ldflags="-s -w" \
      -tags="no_clickhouse no_libsql no_mssql no_mysql no_sqlite3 no_vertica no_ydb" \
      github.com/pressly/goose/v3/cmd/goose@v3.30.2
COPY apps/api/go.mod apps/api/go.sum ./
RUN go mod download
COPY apps/api/ ./
RUN go build -trimpath -ldflags="-s -w" -o /out/api .

FROM alpine:3.25
# ca-certificates: the API fetches feeds over HTTPS and connects to Neon over TLS.
RUN apk add --no-cache ca-certificates tzdata \
    && adduser -D -H -u 10001 app
COPY --from=build /go/bin/goose /usr/local/bin/goose
COPY --from=build /out/api /app/api
COPY apps/api/sql/schema /app/migrations
COPY apps/api/docker-entrypoint.sh /app/docker-entrypoint.sh
USER app
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["/app/docker-entrypoint.sh"]
