-- name: CreateRefreshToken :exec
INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, user_agent)
VALUES ($1, $2, $3, $4, $5);

-- name: ExtendRefreshToken :one
-- Finds nothing if the session has expired or was signed out.
UPDATE refresh_tokens SET expires_at = $2
WHERE token_hash = $1 AND expires_at > NOW()
RETURNING user_id;

-- name: DeleteRefreshToken :exec
DELETE FROM refresh_tokens WHERE token_hash = $1;

-- name: DeleteExpiredRefreshTokens :execrows
DELETE FROM refresh_tokens WHERE expires_at <= NOW();
