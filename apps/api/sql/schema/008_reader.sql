-- +goose Up

-- Users: hashed passwords and JWT sessions replace API keys. Passwords stored
-- before this migration were plain text and can no longer be used to log in.
ALTER TABLE users DROP COLUMN api_key;
ALTER TABLE users RENAME COLUMN password TO password_hash;
UPDATE users SET password_hash = '' ;
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
UPDATE users SET email = lower(email);

-- One row per login session. The raw token only ever lives in the user's
-- cookie; the server keeps its SHA-256. Each refresh replaces the token, and
-- reusing a replaced token revokes the whole family (a stolen-token signal).
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    family_id UUID NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    user_agent TEXT NOT NULL DEFAULT ''
);
CREATE INDEX refresh_tokens_family_id_idx ON refresh_tokens (family_id);

-- Feeds are shared: one row per URL, fetched once for every subscriber.
ALTER TABLE feeds DROP COLUMN user_id;

CREATE TABLE folders (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, name)
);

-- feed_follows become subscriptions, with a custom title, colour and folder.
ALTER TABLE feed_follows RENAME TO subscriptions;
ALTER TABLE subscriptions RENAME CONSTRAINT feed_follows_pkey TO subscriptions_pkey;
ALTER TABLE subscriptions RENAME CONSTRAINT feed_follows_user_id_feed_id_key TO subscriptions_user_id_feed_id_key;
ALTER TABLE subscriptions
    ADD COLUMN title TEXT NOT NULL DEFAULT '',
    ADD COLUMN color TEXT NOT NULL DEFAULT '',
    ADD COLUMN folder_id UUID REFERENCES folders(id) ON DELETE SET NULL;

-- Per-user state of a post. A missing row means unread and not saved.
CREATE TABLE post_states (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    read_at TIMESTAMPTZ,
    saved_at TIMESTAMPTZ,
    PRIMARY KEY (user_id, post_id)
);
CREATE INDEX post_states_saved_idx ON post_states (user_id, saved_at) WHERE saved_at IS NOT NULL;

-- Posts: the full article, fetched on request, and full-text search.
ALTER TABLE posts
    ADD COLUMN full_content TEXT,
    ADD COLUMN full_content_fetched_at TIMESTAMPTZ,
    ADD COLUMN search tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', title), 'A') ||
        setweight(to_tsvector('english', author), 'B') ||
        setweight(to_tsvector('english', summary), 'B') ||
        setweight(to_tsvector('english', content), 'C')
    ) STORED;
CREATE INDEX posts_search_idx ON posts USING GIN (search);
CREATE INDEX posts_sort_at_idx ON posts (sort_at DESC, id DESC);

-- +goose Down

DROP INDEX posts_sort_at_idx;
DROP INDEX posts_search_idx;
ALTER TABLE posts DROP COLUMN search, DROP COLUMN full_content_fetched_at, DROP COLUMN full_content;

DROP TABLE post_states;

ALTER TABLE subscriptions DROP COLUMN folder_id, DROP COLUMN color, DROP COLUMN title;
ALTER TABLE subscriptions RENAME CONSTRAINT subscriptions_user_id_feed_id_key TO feed_follows_user_id_feed_id_key;
ALTER TABLE subscriptions RENAME CONSTRAINT subscriptions_pkey TO feed_follows_pkey;
ALTER TABLE subscriptions RENAME TO feed_follows;

DROP TABLE folders;

-- Feeds with no follower cannot be given an owner again.
DELETE FROM feeds WHERE id NOT IN (SELECT feed_id FROM feed_follows);
ALTER TABLE feeds ADD COLUMN user_id UUID REFERENCES users(id) ON DELETE CASCADE;
UPDATE feeds SET user_id = (SELECT user_id FROM feed_follows WHERE feed_id = feeds.id LIMIT 1);
ALTER TABLE feeds ALTER COLUMN user_id SET NOT NULL;

DROP TABLE refresh_tokens;

ALTER TABLE users DROP COLUMN email_verified_at;
ALTER TABLE users RENAME COLUMN password_hash TO password;
ALTER TABLE users ADD COLUMN api_key VARCHAR(64) UNIQUE NOT NULL DEFAULT (
    encode(sha256(random()::text::bytea), 'hex')
);
