-- +goose Up

-- Every timestamp becomes timezone-aware. Existing values were written in UTC.
ALTER TABLE users
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE feed_follows
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- Feeds: publisher metadata, conditional-request validators and scheduling.
ALTER TABLE feeds
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN last_fetched_at TYPE TIMESTAMPTZ USING last_fetched_at AT TIME ZONE 'UTC',
    ADD COLUMN description TEXT NOT NULL DEFAULT '',
    ADD COLUMN site_url TEXT NOT NULL DEFAULT '',
    ADD COLUMN icon_url TEXT NOT NULL DEFAULT '',
    ADD COLUMN etag TEXT NOT NULL DEFAULT '',
    ADD COLUMN last_modified TEXT NOT NULL DEFAULT '',
    ADD COLUMN fetch_interval_seconds INTEGER NOT NULL DEFAULT 3600,
    ADD COLUMN next_fetch_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN last_success_at TIMESTAMPTZ,
    ADD COLUMN error_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN last_error TEXT NOT NULL DEFAULT '';

CREATE INDEX feeds_next_fetch_at_idx ON feeds (next_fetch_at);

-- Posts: identity by (feed_id, guid), optional dates and links, full content.
ALTER TABLE posts
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN published_at TYPE TIMESTAMPTZ USING published_at AT TIME ZONE 'UTC',
    ALTER COLUMN published_at DROP NOT NULL,
    ALTER COLUMN url DROP NOT NULL,
    DROP CONSTRAINT posts_url_key,
    ADD COLUMN guid TEXT,
    ADD COLUMN author TEXT NOT NULL DEFAULT '',
    ADD COLUMN content TEXT NOT NULL DEFAULT '',
    ADD COLUMN image_url TEXT NOT NULL DEFAULT '',
    ADD COLUMN categories TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN enclosures JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE posts RENAME COLUMN description TO summary;
UPDATE posts SET summary = '' WHERE summary IS NULL;
ALTER TABLE posts
    ALTER COLUMN summary SET DEFAULT '',
    ALTER COLUMN summary SET NOT NULL;

UPDATE posts SET guid = url, first_seen_at = created_at;
ALTER TABLE posts
    ALTER COLUMN guid SET NOT NULL,
    ADD CONSTRAINT posts_feed_id_guid_key UNIQUE (feed_id, guid),
    -- Posts without a date sort by when BlogRSS first saw them.
    ADD COLUMN sort_at TIMESTAMPTZ GENERATED ALWAYS AS (COALESCE(published_at, first_seen_at)) STORED;

CREATE INDEX posts_feed_id_sort_at_idx ON posts (feed_id, sort_at DESC, id DESC);

-- +goose Down

DROP INDEX posts_feed_id_sort_at_idx;
ALTER TABLE posts
    DROP COLUMN sort_at,
    DROP CONSTRAINT posts_feed_id_guid_key,
    DROP COLUMN guid,
    DROP COLUMN author,
    DROP COLUMN content,
    DROP COLUMN image_url,
    DROP COLUMN categories,
    DROP COLUMN enclosures,
    DROP COLUMN first_seen_at;
ALTER TABLE posts RENAME COLUMN summary TO description;
ALTER TABLE posts ALTER COLUMN description DROP NOT NULL, ALTER COLUMN description DROP DEFAULT;
DELETE FROM posts WHERE url IS NULL OR published_at IS NULL;
ALTER TABLE posts
    ALTER COLUMN url SET NOT NULL,
    ADD CONSTRAINT posts_url_key UNIQUE (url),
    ALTER COLUMN published_at SET NOT NULL,
    ALTER COLUMN published_at TYPE TIMESTAMP,
    ALTER COLUMN created_at TYPE TIMESTAMP,
    ALTER COLUMN updated_at TYPE TIMESTAMP;

DROP INDEX feeds_next_fetch_at_idx;
ALTER TABLE feeds
    DROP COLUMN description,
    DROP COLUMN site_url,
    DROP COLUMN icon_url,
    DROP COLUMN etag,
    DROP COLUMN last_modified,
    DROP COLUMN fetch_interval_seconds,
    DROP COLUMN next_fetch_at,
    DROP COLUMN last_success_at,
    DROP COLUMN error_count,
    DROP COLUMN last_error,
    ALTER COLUMN created_at TYPE TIMESTAMP,
    ALTER COLUMN updated_at TYPE TIMESTAMP,
    ALTER COLUMN last_fetched_at TYPE TIMESTAMP;

ALTER TABLE feed_follows
    ALTER COLUMN created_at TYPE TIMESTAMP,
    ALTER COLUMN updated_at TYPE TIMESTAMP;
ALTER TABLE users
    ALTER COLUMN created_at TYPE TIMESTAMP,
    ALTER COLUMN updated_at TYPE TIMESTAMP;
