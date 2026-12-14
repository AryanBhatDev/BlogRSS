-- name: CreateSubscription :one
INSERT INTO subscriptions (id, created_at, updated_at, user_id, feed_id, title, folder_id)
VALUES ($1, NOW(), NOW(), $2, $3, $4, $5)
ON CONFLICT (user_id, feed_id) DO UPDATE SET updated_at = subscriptions.updated_at
RETURNING *;

-- name: ListSubscriptions :many
SELECT
    sqlc.embed(subscriptions),
    sqlc.embed(feeds),
    (
        SELECT count(*) FROM posts p
        LEFT JOIN post_states ps ON ps.post_id = p.id AND ps.user_id = subscriptions.user_id
        WHERE p.feed_id = subscriptions.feed_id AND ps.read_at IS NULL
    )::int AS unread_count
FROM subscriptions
JOIN feeds ON feeds.id = subscriptions.feed_id
WHERE subscriptions.user_id = $1
ORDER BY lower(COALESCE(NULLIF(subscriptions.title, ''), feeds.name));

-- name: GetSubscription :one
SELECT
    sqlc.embed(subscriptions),
    sqlc.embed(feeds),
    (
        SELECT count(*) FROM posts p
        LEFT JOIN post_states ps ON ps.post_id = p.id AND ps.user_id = subscriptions.user_id
        WHERE p.feed_id = subscriptions.feed_id AND ps.read_at IS NULL
    )::int AS unread_count
FROM subscriptions
JOIN feeds ON feeds.id = subscriptions.feed_id
WHERE subscriptions.id = $1 AND subscriptions.user_id = $2;

-- name: UpdateSubscription :one
UPDATE subscriptions
SET title = $3, color = $4, folder_id = $5, updated_at = NOW()
WHERE id = $1 AND user_id = $2
RETURNING *;

-- name: DeleteSubscription :execrows
DELETE FROM subscriptions WHERE id = $1 AND user_id = $2;

-- name: ListSubscriptionsForExport :many
SELECT
    COALESCE(NULLIF(subscriptions.title, ''), feeds.name)::text AS title,
    feeds.url,
    feeds.site_url,
    COALESCE(folders.name, '')::text AS folder
FROM subscriptions
JOIN feeds ON feeds.id = subscriptions.feed_id
LEFT JOIN folders ON folders.id = subscriptions.folder_id
WHERE subscriptions.user_id = $1
ORDER BY folders.name NULLS FIRST, lower(feeds.name);
