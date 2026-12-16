// Package requests holds the JSON request bodies the API decodes. tygo
// generates their TypeScript twins in packages/api-types/src/requests.ts.
// omitempty marks a field the client may leave out (they are only decoded,
// never encoded).
package requests

import (
	"time"

	"github.com/google/uuid"
)

type RegisterRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// FolderRequest creates or renames a folder.
type FolderRequest struct {
	Name string `json:"name"`
}

// SubscribeRequest follows a feed, given its URL or a website's.
type SubscribeRequest struct {
	Url      string     `json:"url"`
	Title    string     `json:"title,omitempty"`
	FolderID *uuid.UUID `json:"folderId,omitempty"`
}

// UpdateSubscriptionRequest changes only the fields it names. A null
// folderId takes the subscription out of its folder.
type UpdateSubscriptionRequest struct {
	Title    *string             `json:"title,omitempty"`
	Color    *string             `json:"color,omitempty"`
	FolderID Optional[uuid.UUID] `json:"folderId,omitempty" tstype:"string | null"`
}

// MarkReadRequest is the body of POST /posts/mark-read. Neither ID: every
// feed. UpTo (the newest post the reader has seen): only posts sorted at or
// before it.
type MarkReadRequest struct {
	FeedID   *uuid.UUID `json:"feedId,omitempty"`
	FolderID *uuid.UUID `json:"folderId,omitempty"`
	UpTo     *time.Time `json:"upTo,omitempty"`
}
