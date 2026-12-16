-- name: UpsertPost :execrows
-- Inserts a new post, or refreshes one the publisher has edited. first_seen_at
-- is kept, so an undated post does not jump back to the top.
INSERT INTO posts (
    id, created_at, updated_at, feed_id, guid, title, url, author,
    summary, content, image_url, categories, enclosures, published_at, first_seen_at
)
VALUES ($1, NOW(), NOW(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
ON CONFLICT (feed_id, guid) DO UPDATE
SET title = EXCLUDED.title,
    url = EXCLUDED.url,
    author = EXCLUDED.author,
    summary = EXCLUDED.summary,
    content = EXCLUDED.content,
    image_url = EXCLUDED.image_url,
    categories = EXCLUDED.categories,
    enclosures = EXCLUDED.enclosures,
    published_at = EXCLUDED.published_at,
    updated_at = NOW()
WHERE (posts.title, posts.url, posts.summary, posts.content, posts.image_url, posts.published_at)
    IS DISTINCT FROM
    (EXCLUDED.title, EXCLUDED.url, EXCLUDED.summary, EXCLUDED.content, EXCLUDED.image_url, EXCLUDED.published_at);

-- name: ListPosts :many
-- One page of the user's posts, newest first. Every filter is optional. Saved
-- posts stay listed after their feed is unsubscribed.
SELECT
    p.id, p.feed_id, p.title, p.url, p.author, p.summary, p.image_url,
    p.categories, p.published_at, p.sort_at,
    f.name AS feed_title, ps.read_at, ps.saved_at
FROM posts p
JOIN feeds f ON f.id = p.feed_id
LEFT JOIN subscriptions s ON s.feed_id = p.feed_id AND s.user_id = sqlc.arg(user_id)
LEFT JOIN post_states ps ON ps.post_id = p.id AND ps.user_id = sqlc.arg(user_id)
WHERE (s.id IS NOT NULL OR ps.saved_at IS NOT NULL)
  AND (sqlc.narg(feed_id)::uuid IS NULL OR p.feed_id = sqlc.narg(feed_id))
  AND (sqlc.narg(folder_id)::uuid IS NULL OR s.folder_id = sqlc.narg(folder_id))
  AND (NOT sqlc.arg(unread_only)::bool OR ps.read_at IS NULL)
  AND (NOT sqlc.arg(saved_only)::bool OR ps.saved_at IS NOT NULL)
  AND (sqlc.narg(query)::text IS NULL OR p.search @@ websearch_to_tsquery('english', sqlc.narg(query)))
  AND (sqlc.narg(before_sort_at)::timestamptz IS NULL
       OR (p.sort_at, p.id) < (sqlc.narg(before_sort_at), sqlc.narg(before_id)::uuid))
ORDER BY p.sort_at DESC, p.id DESC
LIMIT sqlc.arg(page_size);

-- name: GetPostForUser :one
SELECT sqlc.embed(p), f.name AS feed_title, ps.read_at, ps.saved_at
FROM posts p
JOIN feeds f ON f.id = p.feed_id
LEFT JOIN subscriptions s ON s.feed_id = p.feed_id AND s.user_id = sqlc.arg(user_id)
LEFT JOIN post_states ps ON ps.post_id = p.id AND ps.user_id = sqlc.arg(user_id)
WHERE p.id = sqlc.arg(id) AND (s.id IS NOT NULL OR ps.saved_at IS NOT NULL);

-- name: SetPostRead :exec
INSERT INTO post_states (user_id, post_id, read_at)
VALUES ($1, $2, CASE WHEN sqlc.arg(read)::bool THEN NOW() END)
ON CONFLICT (user_id, post_id) DO UPDATE
SET read_at = CASE WHEN sqlc.arg(read)::bool THEN COALESCE(post_states.read_at, NOW()) END;

-- name: SetPostSaved :exec
INSERT INTO post_states (user_id, post_id, saved_at)
VALUES ($1, $2, CASE WHEN sqlc.arg(saved)::bool THEN NOW() END)
ON CONFLICT (user_id, post_id) DO UPDATE
SET saved_at = CASE WHEN sqlc.arg(saved)::bool THEN COALESCE(post_states.saved_at, NOW()) END;

-- name: MarkPostsRead :execrows
-- Marks every unread post in scope as read: one feed, one folder, or all,
-- up to up_to (the newest post the reader has seen) when it is given.
INSERT INTO post_states (user_id, post_id, read_at)
SELECT sqlc.arg(user_id), p.id, NOW()
FROM posts p
JOIN subscriptions s ON s.feed_id = p.feed_id AND s.user_id = sqlc.arg(user_id)
WHERE (sqlc.narg(feed_id)::uuid IS NULL OR p.feed_id = sqlc.narg(feed_id))
  AND (sqlc.narg(folder_id)::uuid IS NULL OR s.folder_id = sqlc.narg(folder_id))
  AND p.sort_at <= LEAST(NOW(), COALESCE(sqlc.narg(up_to)::timestamptz, NOW()))
ON CONFLICT (user_id, post_id) DO UPDATE
SET read_at = NOW()
WHERE post_states.read_at IS NULL;

-- name: SetPostFullContent :exec
UPDATE posts SET full_content = $2, full_content_fetched_at = NOW() WHERE id = $1;
