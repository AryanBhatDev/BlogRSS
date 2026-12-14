package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/google/uuid"
)

// handlerCreateFeed adds a feed from a feed URL or a website URL. The feed is
// fetched and parsed first, so only working feeds are stored, and its posts
// are saved straight away. A feed that is already stored is returned as is.
func (apiCfg *apiConfig) handlerCreateFeed(w http.ResponseWriter, r *http.Request, user database.User) {
	type parameters struct {
		Url  string `json:"url"`
		Name string `json:"name"`
	}
	decoder := json.NewDecoder(r.Body)
	params := parameters{}

	err := decoder.Decode(&params)
	if err != nil {
		respondWithError(w, 400, fmt.Sprintf("Error while decoding: %v", err))
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()

	if normalized, err := feed.NormalizeURL(params.Url); err == nil {
		if existing, err := apiCfg.DB.GetFeedByURL(ctx, normalized); err == nil {
			respondWithJson(w, 200, databaseFeedToFeed(existing))
			return
		}
	}

	found, err := feed.Discover(ctx, apiCfg.Fetcher, params.Url)
	if err != nil {
		respondWithError(w, 422, discoverErrorMessage(err))
		return
	}

	if existing, err := apiCfg.DB.GetFeedByURL(ctx, found.URL); err == nil {
		respondWithJson(w, 200, databaseFeedToFeed(existing))
		return
	} else if !errors.Is(err, sql.ErrNoRows) {
		respondWithError(w, 500, fmt.Sprintf("Error while looking up feed: %v", err))
		return
	}

	name := strings.TrimSpace(params.Name)
	if name == "" {
		name = found.Feed.Title
	}
	if name == "" {
		name = found.Feed.SiteURL
	}

	now := time.Now()
	interval := feed.NextInterval(found.Feed.PublishedTimes(), found.Feed.TTL, found.Response.MaxAge)
	created, err := apiCfg.DB.CreateFeed(ctx, database.CreateFeedParams{
		ID:                   uuid.New(),
		CreatedAt:            now,
		UpdatedAt:            now,
		Name:                 name,
		Url:                  found.URL,
		UserID:               user.ID,
		Description:          found.Feed.Description,
		SiteUrl:              found.Feed.SiteURL,
		IconUrl:              found.Feed.IconURL,
		Etag:                 found.Response.ETag,
		LastModified:         found.Response.LastModified,
		FetchIntervalSeconds: int32(interval / time.Second),
		NextFetchAt:          now.Add(interval),
		LastFetchedAt:        sql.NullTime{Time: now, Valid: true},
		LastSuccessAt:        sql.NullTime{Time: now, Valid: true},
	})
	if err != nil {
		respondWithError(w, 400, fmt.Sprintf("Error while creating feed: %v", err))
		return
	}

	savePosts(ctx, apiCfg.DB, created.ID, found.Feed.Items)

	respondWithJson(w, 201, databaseFeedToFeed(created))
}

func discoverErrorMessage(err error) string {
	var statusErr *feed.StatusError
	switch {
	case errors.Is(err, feed.ErrNoFeedFound):
		return "No RSS, Atom or JSON feed was found at that address"
	case errors.Is(err, feed.ErrPrivateAddress):
		return "That address is not on the public internet"
	case errors.Is(err, feed.ErrTooLarge):
		return "That feed is too large"
	case errors.Is(err, context.DeadlineExceeded):
		return "The site took too long to respond"
	case errors.As(err, &statusErr):
		return fmt.Sprintf("The site answered with HTTP %d", statusErr.StatusCode)
	default:
		return fmt.Sprintf("Could not load that address: %v", err)
	}
}

func (apiCfg *apiConfig) handlerGetFeeds(w http.ResponseWriter, r *http.Request) {
	feeds, err := apiCfg.DB.GetFeeds(r.Context())

	if err != nil {
		respondWithError(w, 400, fmt.Sprintf("Couldn't get feeds:%v", err))
		return
	}
	respondWithJson(w, 200, databaseFeedsToFeeds(feeds))
}
