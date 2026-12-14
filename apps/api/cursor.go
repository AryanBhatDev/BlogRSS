package main

import (
	"encoding/base64"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
)

// A cursor marks the last post of a page: its sort time and id. It is opaque
// to clients, who only pass back the nextCursor they were given.
type cursor struct {
	SortAt time.Time
	ID     uuid.UUID
}

func (c cursor) encode() string {
	raw := c.SortAt.UTC().Format(time.RFC3339Nano) + "|" + c.ID.String()
	return base64.RawURLEncoding.EncodeToString([]byte(raw))
}

func decodeCursor(s string) (cursor, error) {
	raw, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return cursor{}, errors.New("invalid cursor")
	}
	at, id, ok := strings.Cut(string(raw), "|")
	if !ok {
		return cursor{}, errors.New("invalid cursor")
	}
	t, err := time.Parse(time.RFC3339Nano, at)
	if err != nil {
		return cursor{}, errors.New("invalid cursor")
	}
	u, err := uuid.Parse(id)
	if err != nil {
		return cursor{}, errors.New("invalid cursor")
	}
	return cursor{SortAt: t, ID: u}, nil
}
