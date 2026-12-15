package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/go-chi/chi"
	"github.com/google/uuid"
)

func (apiCfg *apiConfig) handlerListSubscriptions(w http.ResponseWriter, r *http.Request, user database.User) {
	rows, err := apiCfg.DB.ListSubscriptions(r.Context(), user.ID)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't get subscriptions: %v", err))
		return
	}
	subs := []Subscription{}
	for _, row := range rows {
		subs = append(subs, databaseSubscriptionToSubscription(row.Subscription, row.Feed, row.UnreadCount))
	}
	respondWithJson(w, 200, subs)
}

// handlerCreateSubscription subscribes the user to a feed, given the feed's
// URL or a website's. A feed nobody has added yet is discovered, validated
// and saved with its posts first.
func (apiCfg *apiConfig) handlerCreateSubscription(w http.ResponseWriter, r *http.Request, user database.User) {
	type parameters struct {
		Url      string     `json:"url"`
		Title    string     `json:"title"`
		FolderID *uuid.UUID `json:"folderId"`
	}
	params := parameters{}
	if err := decodeJSON(r, &params); err != nil {
		respondWithError(w, 400, err.Error())
		return
	}

	folderID, ok := apiCfg.ownedFolder(w, r, user, params.FolderID)
	if !ok {
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
	defer cancel()

	f, status, err := apiCfg.findOrCreateFeed(ctx, params.Url)
	if err != nil {
		respondWithError(w, status, err.Error())
		return
	}

	sub, err := apiCfg.DB.CreateSubscription(ctx, database.CreateSubscriptionParams{
		ID:       uuid.New(),
		UserID:   user.ID,
		FeedID:   f.ID,
		Title:    strings.TrimSpace(params.Title),
		FolderID: folderID,
	})
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while subscribing: %v", err))
		return
	}

	row, err := apiCfg.DB.GetSubscription(ctx, database.GetSubscriptionParams{ID: sub.ID, UserID: user.ID})
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while loading subscription: %v", err))
		return
	}
	respondWithJson(w, 201, databaseSubscriptionToSubscription(row.Subscription, row.Feed, row.UnreadCount))
}

// findOrCreateFeed returns the stored feed for rawURL, discovering and
// saving it when it is new. On failure it returns the HTTP status to send.
func (apiCfg *apiConfig) findOrCreateFeed(ctx context.Context, rawURL string) (database.Feed, int, error) {
	if normalized, err := feed.NormalizeURL(rawURL); err == nil {
		if existing, err := apiCfg.DB.GetFeedByURL(ctx, normalized); err == nil {
			return existing, 200, nil
		}
	} else {
		return database.Feed{}, 422, errors.New("enter a website or feed address")
	}

	found, err := feed.Discover(ctx, apiCfg.Fetcher, rawURL)
	if err != nil {
		return database.Feed{}, 422, errors.New(discoverErrorMessage(err))
	}

	if existing, err := apiCfg.DB.GetFeedByURL(ctx, found.URL); err == nil {
		return existing, 200, nil
	} else if !errors.Is(err, sql.ErrNoRows) {
		return database.Feed{}, 500, err
	}

	name := found.Feed.Title
	if name == "" {
		name = found.Feed.SiteURL
	}
	now := time.Now()
	interval := orFixed(feed.NextInterval(found.Feed.PublishedTimes(), found.Feed.TTL, found.Response.MaxAge), apiCfg.FeedRefresh)
	created, err := apiCfg.DB.CreateFeed(ctx, database.CreateFeedParams{
		ID:                   uuid.New(),
		CreatedAt:            now,
		UpdatedAt:            now,
		Name:                 name,
		Url:                  found.URL,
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
		// Someone else added the same feed a moment ago.
		if existing, getErr := apiCfg.DB.GetFeedByURL(ctx, found.URL); getErr == nil {
			return existing, 200, nil
		}
		return database.Feed{}, 500, err
	}

	savePosts(ctx, apiCfg.DB, created.ID, found.Feed.Items)
	return created, 201, nil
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
		return "Could not load that address"
	}
}

// handlerUpdateSubscription changes the title, colour or folder. Fields left
// out of the body keep their value; "folderId": null moves it out of a folder
// and an empty title or colour restores the default.
func (apiCfg *apiConfig) handlerUpdateSubscription(w http.ResponseWriter, r *http.Request, user database.User) {
	id, ok := urlUUID(w, r, "subscriptionId")
	if !ok {
		return
	}
	type parameters struct {
		Title    *string             `json:"title"`
		Color    *string             `json:"color"`
		FolderID optional[uuid.UUID] `json:"folderId"`
	}
	params := parameters{}
	if err := decodeJSON(r, &params); err != nil {
		respondWithError(w, 400, err.Error())
		return
	}

	current, err := apiCfg.DB.GetSubscription(r.Context(), database.GetSubscriptionParams{ID: id, UserID: user.ID})
	if err != nil {
		respondNotFoundOr500(w, err, "Subscription")
		return
	}

	update := database.UpdateSubscriptionParams{
		ID:       id,
		UserID:   user.ID,
		Title:    current.Subscription.Title,
		Color:    current.Subscription.Color,
		FolderID: current.Subscription.FolderID,
	}
	if params.Title != nil {
		update.Title = strings.TrimSpace(*params.Title)
	}
	if params.Color != nil {
		c := strings.TrimSpace(*params.Color)
		if c != "" && !isFeedColor(c) {
			respondWithError(w, 422, fmt.Sprintf("Colour must be one of %s", strings.Join(feedColors, ", ")))
			return
		}
		update.Color = c
	}
	if params.FolderID.Set {
		folderID, ok := apiCfg.ownedFolder(w, r, user, params.FolderID.Value)
		if !ok {
			return
		}
		update.FolderID = folderID
	}

	if _, err := apiCfg.DB.UpdateSubscription(r.Context(), update); err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while updating subscription: %v", err))
		return
	}
	row, err := apiCfg.DB.GetSubscription(r.Context(), database.GetSubscriptionParams{ID: id, UserID: user.ID})
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while loading subscription: %v", err))
		return
	}
	respondWithJson(w, 200, databaseSubscriptionToSubscription(row.Subscription, row.Feed, row.UnreadCount))
}

func (apiCfg *apiConfig) handlerDeleteSubscription(w http.ResponseWriter, r *http.Request, user database.User) {
	id, ok := urlUUID(w, r, "subscriptionId")
	if !ok {
		return
	}
	n, err := apiCfg.DB.DeleteSubscription(r.Context(), database.DeleteSubscriptionParams{ID: id, UserID: user.ID})
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't delete subscription: %v", err))
		return
	}
	if n == 0 {
		respondWithError(w, 404, "Subscription not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ownedFolder checks that folderID, when given, is one of the user's folders.
func (apiCfg *apiConfig) ownedFolder(w http.ResponseWriter, r *http.Request, user database.User, folderID *uuid.UUID) (uuid.NullUUID, bool) {
	if folderID == nil {
		return uuid.NullUUID{}, true
	}
	folders, err := apiCfg.DB.ListFolders(r.Context(), user.ID)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't check folder: %v", err))
		return uuid.NullUUID{}, false
	}
	for _, f := range folders {
		if f.ID == *folderID {
			return uuid.NullUUID{UUID: f.ID, Valid: true}, true
		}
	}
	respondWithError(w, 422, "Folder not found")
	return uuid.NullUUID{}, false
}

func urlUUID(w http.ResponseWriter, r *http.Request, param string) (uuid.UUID, bool) {
	id, err := uuid.Parse(chi.URLParam(r, param))
	if err != nil {
		respondWithError(w, 400, fmt.Sprintf("Invalid %s", param))
		return uuid.Nil, false
	}
	return id, true
}

func respondNotFoundOr500(w http.ResponseWriter, err error, what string) {
	if errors.Is(err, sql.ErrNoRows) {
		respondWithError(w, 404, what+" not found")
		return
	}
	respondWithError(w, 500, fmt.Sprintf("Couldn't load %s: %v", strings.ToLower(what), err))
}
