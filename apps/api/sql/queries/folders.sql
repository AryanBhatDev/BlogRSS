-- name: CreateFolder :one
INSERT INTO folders (id, user_id, name) VALUES ($1, $2, $3)
RETURNING *;

-- name: GetOrCreateFolder :one
INSERT INTO folders (id, user_id, name) VALUES ($1, $2, $3)
ON CONFLICT (user_id, name) DO UPDATE SET name = EXCLUDED.name
RETURNING *;

-- name: ListFolders :many
SELECT * FROM folders WHERE user_id = $1 ORDER BY lower(name);

-- name: RenameFolder :one
UPDATE folders SET name = $3 WHERE id = $1 AND user_id = $2
RETURNING *;

-- name: DeleteFolder :execrows
DELETE FROM folders WHERE id = $1 AND user_id = $2;
