-- name: CreateFeed :one
INSERT INTO feeds (
    id, created_at, updated_at, name, url,
    description, site_url, icon_url, etag, last_modified,
    fetch_interval_seconds, next_fetch_at, last_fetched_at, last_success_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
RETURNING *;

-- name: GetFeedByURL :one
SELECT * FROM feeds WHERE url = $1;

-- name: ClaimDueFeeds :many
-- Leases up to $1 due feeds for 10 minutes, so a slow fetch is not started
-- twice. Recording the result replaces the lease with the real schedule.
UPDATE feeds
SET next_fetch_at = NOW() + INTERVAL '10 minutes'
WHERE id IN (
    SELECT id FROM feeds
    WHERE next_fetch_at <= NOW()
    ORDER BY next_fetch_at
    LIMIT $1
    FOR UPDATE SKIP LOCKED
)
RETURNING *;

-- name: RecordFeedFetched :exec
UPDATE feeds
SET name = CASE WHEN sqlc.arg(title)::text = '' THEN name ELSE sqlc.arg(title)::text END,
    description = sqlc.arg(description),
    site_url = sqlc.arg(site_url),
    icon_url = sqlc.arg(icon_url),
    etag = sqlc.arg(etag),
    last_modified = sqlc.arg(last_modified),
    fetch_interval_seconds = sqlc.arg(fetch_interval_seconds),
    next_fetch_at = sqlc.arg(next_fetch_at),
    last_fetched_at = NOW(),
    last_success_at = NOW(),
    error_count = 0,
    last_error = '',
    updated_at = NOW()
WHERE id = sqlc.arg(id);

-- name: RecordFeedNotModified :exec
UPDATE feeds
SET etag = sqlc.arg(etag),
    last_modified = sqlc.arg(last_modified),
    next_fetch_at = sqlc.arg(next_fetch_at),
    last_fetched_at = NOW(),
    last_success_at = NOW(),
    error_count = 0,
    last_error = '',
    updated_at = NOW()
WHERE id = sqlc.arg(id);

-- name: RecordFeedError :exec
UPDATE feeds
SET error_count = error_count + 1,
    last_error = sqlc.arg(last_error),
    next_fetch_at = sqlc.arg(next_fetch_at),
    last_fetched_at = NOW(),
    updated_at = NOW()
WHERE id = sqlc.arg(id);

-- name: CreatePendingFeed :one
-- A feed known only by URL (from an OPML import). The scraper validates and
-- fills it in on its first fetch, which is due straight away.
INSERT INTO feeds (id, created_at, updated_at, name, url)
VALUES ($1, NOW(), NOW(), $2, $3)
ON CONFLICT (url) DO UPDATE SET url = EXCLUDED.url
RETURNING *;
