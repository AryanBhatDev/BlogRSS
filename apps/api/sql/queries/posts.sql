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

-- name: GetPostsForUser :many
SELECT posts.* FROM posts
JOIN feed_follows ON posts.feed_id = feed_follows.feed_id
WHERE feed_follows.user_id = $1
ORDER BY posts.sort_at DESC, posts.id DESC
LIMIT $2;
