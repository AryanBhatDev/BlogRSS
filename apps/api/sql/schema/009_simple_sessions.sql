-- +goose Up

-- A session is one refresh token, kept until it expires or the reader signs
-- out, which deletes it. Replaced and signed-out tokens must not come back.
DELETE FROM refresh_tokens WHERE revoked_at IS NOT NULL;
ALTER TABLE refresh_tokens DROP COLUMN family_id, DROP COLUMN revoked_at;

-- +goose Down
ALTER TABLE refresh_tokens
    ADD COLUMN family_id UUID NOT NULL DEFAULT gen_random_uuid(),
    ADD COLUMN revoked_at TIMESTAMPTZ;
ALTER TABLE refresh_tokens ALTER COLUMN family_id DROP DEFAULT;
CREATE INDEX refresh_tokens_family_id_idx ON refresh_tokens (family_id);
