package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/requests"
	"github.com/google/uuid"
)

const (
	defaultPageSize = 30
	maxPageSize     = 100
)

// handlerListPosts returns one page of posts, newest first. Query parameters,
// all optional: feedId, folderId, unread=true, saved=true, q (search),
// cursor (the nextCursor of the previous page) and limit (1 to 100).
func (apiCfg *apiConfig) handlerListPosts(w http.ResponseWriter, r *http.Request, user database.User) {
	q := r.URL.Query()
	params := database.ListPostsParams{
		UserID:     user.ID,
		UnreadOnly: q.Get("unread") == "true",
		SavedOnly:  q.Get("saved") == "true",
		PageSize:   defaultPageSize,
	}

	var err error
	if params.FeedID, err = queryUUID(q.Get("feedId")); err != nil {
		respondWithError(w, 400, "Invalid feedId")
		return
	}
	if params.FolderID, err = queryUUID(q.Get("folderId")); err != nil {
		respondWithError(w, 400, "Invalid folderId")
		return
	}
	if search := strings.TrimSpace(q.Get("q")); search != "" {
		params.Query = sql.NullString{String: search, Valid: true}
	}
	if limit := q.Get("limit"); limit != "" {
		n, err := strconv.Atoi(limit)
		if err != nil || n < 1 || n > maxPageSize {
			respondWithError(w, 400, fmt.Sprintf("limit must be 1 to %d", maxPageSize))
			return
		}
		params.PageSize = int32(n)
	}
	if raw := q.Get("cursor"); raw != "" {
		c, err := decodeCursor(raw)
		if err != nil {
			respondWithError(w, 400, "Invalid cursor")
			return
		}
		params.BeforeSortAt = sql.NullTime{Time: c.SortAt, Valid: true}
		params.BeforeID = uuid.NullUUID{UUID: c.ID, Valid: true}
	}

	// Ask for one extra row to learn whether another page exists.
	requested := params.PageSize
	params.PageSize++
	rows, err := apiCfg.DB.ListPosts(r.Context(), params)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't get posts: %v", err))
		return
	}

	page := PostPage{Items: []PostSummary{}}
	for i, row := range rows {
		if int32(i) == requested {
			break
		}
		page.Items = append(page.Items, databasePostRowToPostSummary(row))
	}
	if int32(len(rows)) > requested {
		last := page.Items[len(page.Items)-1]
		next := cursor{SortAt: last.SortAt, ID: last.ID}.encode()
		page.NextCursor = &next
	}
	respondWithJson(w, 200, page)
}

func (apiCfg *apiConfig) handlerGetPost(w http.ResponseWriter, r *http.Request, user database.User) {
	id, ok := urlUUID(w, r, "postId")
	if !ok {
		return
	}
	row, err := apiCfg.DB.GetPostForUser(r.Context(), database.GetPostForUserParams{UserID: user.ID, ID: id})
	if err != nil {
		respondNotFoundOr500(w, err, "Post")
		return
	}
	respondWithJson(w, 200, databasePostToPost(row))
}

// handlerSetPostState sets read or saved for one post. Use PUT to set it and
// DELETE to clear it: PUT /posts/{id}/read, DELETE /posts/{id}/saved.
func (apiCfg *apiConfig) handlerSetPostState(state string, on bool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, user database.User) {
		id, ok := urlUUID(w, r, "postId")
		if !ok {
			return
		}
		if _, err := apiCfg.DB.GetPostForUser(r.Context(), database.GetPostForUserParams{UserID: user.ID, ID: id}); err != nil {
			respondNotFoundOr500(w, err, "Post")
			return
		}

		var err error
		switch state {
		case "read":
			err = apiCfg.DB.SetPostRead(r.Context(), database.SetPostReadParams{UserID: user.ID, PostID: id, Read: on})
		case "saved":
			err = apiCfg.DB.SetPostSaved(r.Context(), database.SetPostSavedParams{UserID: user.ID, PostID: id, Saved: on})
		}
		if err != nil {
			respondWithError(w, 500, fmt.Sprintf("Couldn't update post: %v", err))
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

// handlerMarkRead marks every unread post as read, in one feed, one folder,
// or everywhere when the body names neither. With upTo, only posts sorted at
// or before it: newer ones arrived after the reader last looked.
func (apiCfg *apiConfig) handlerMarkRead(w http.ResponseWriter, r *http.Request, user database.User) {
	params := requests.MarkReadRequest{}
	if err := decodeJSON(r, &params); err != nil {
		respondWithError(w, 400, err.Error())
		return
	}
	n, err := apiCfg.DB.MarkPostsRead(r.Context(), database.MarkPostsReadParams{
		UserID:   user.ID,
		FeedID:   nullUUID(params.FeedID),
		FolderID: nullUUID(params.FolderID),
		UpTo:     nullTime(params.UpTo),
	})
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't mark posts read: %v", err))
		return
	}
	respondWithJson(w, 200, MarkReadResult{Marked: n})
}

// handlerLoadFullContent fetches the article from the post's web page, for
// feeds that only publish an excerpt. The result is cached on the post for
// every reader.
func (apiCfg *apiConfig) handlerLoadFullContent(w http.ResponseWriter, r *http.Request, user database.User) {
	id, ok := urlUUID(w, r, "postId")
	if !ok {
		return
	}
	row, err := apiCfg.DB.GetPostForUser(r.Context(), database.GetPostForUserParams{UserID: user.ID, ID: id})
	if err != nil {
		respondNotFoundOr500(w, err, "Post")
		return
	}
	if row.Post.FullContent.Valid {
		respondWithJson(w, 200, databasePostToPost(row))
		return
	}
	if !row.Post.Url.Valid {
		respondWithError(w, 422, "This post has no web page to load")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	content, err := feed.ExtractArticle(ctx, apiCfg.Fetcher, row.Post.Url.String)
	if err != nil {
		if errors.Is(err, feed.ErrNoArticle) {
			respondWithError(w, 422, "Couldn't find the article on that page")
			return
		}
		respondWithError(w, 502, discoverErrorMessage(err))
		return
	}

	if err := apiCfg.DB.SetPostFullContent(r.Context(), database.SetPostFullContentParams{
		ID:          id,
		FullContent: sql.NullString{String: content, Valid: true},
	}); err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't save article: %v", err))
		return
	}
	row.Post.FullContent = sql.NullString{String: content, Valid: true}
	respondWithJson(w, 200, databasePostToPost(row))
}

func queryUUID(s string) (uuid.NullUUID, error) {
	if s == "" {
		return uuid.NullUUID{}, nil
	}
	id, err := uuid.Parse(s)
	if err != nil {
		return uuid.NullUUID{}, err
	}
	return uuid.NullUUID{UUID: id, Valid: true}, nil
}

func nullUUID(id *uuid.UUID) uuid.NullUUID {
	if id == nil {
		return uuid.NullUUID{}
	}
	return uuid.NullUUID{UUID: *id, Valid: true}
}
