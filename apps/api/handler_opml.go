package main

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/google/uuid"
)

const maxOPMLBytes = 5 << 20 // 5 MB

// handlerImportOPML subscribes the user to every feed in an OPML file (the
// raw file as the request body), creating folders as needed. Feeds new to
// BlogRSS are fetched and validated by the scraper shortly after.
func (apiCfg *apiConfig) handlerImportOPML(w http.ResponseWriter, r *http.Request, user database.User) {
	feeds, err := feed.ParseOPML(io.LimitReader(r.Body, maxOPMLBytes))
	if err != nil {
		respondWithError(w, 422, "That file is not a valid OPML subscription list")
		return
	}

	ctx := r.Context()
	folderIDs := map[string]uuid.NullUUID{}
	result := OPMLImportResult{}

	for _, f := range feeds {
		feedURL, err := feed.NormalizeURL(f.URL)
		if err != nil {
			result.Skipped++
			continue
		}

		folderID := uuid.NullUUID{}
		if f.Folder != "" {
			id, ok := folderIDs[f.Folder]
			if !ok {
				folder, err := apiCfg.DB.GetOrCreateFolder(ctx, database.GetOrCreateFolderParams{
					ID: uuid.New(), UserID: user.ID, Name: truncateString(f.Folder, 100),
				})
				if err != nil {
					respondWithError(w, 500, fmt.Sprintf("Couldn't create folder: %v", err))
					return
				}
				id = uuid.NullUUID{UUID: folder.ID, Valid: true}
				folderIDs[f.Folder] = id
			}
			folderID = id
		}

		name := f.Title
		if name == "" {
			name = feedURL
		}
		stored, err := apiCfg.DB.CreatePendingFeed(ctx, database.CreatePendingFeedParams{
			ID: uuid.New(), Name: name, Url: feedURL,
		})
		if err != nil {
			result.Skipped++
			continue
		}

		title := ""
		if f.Title != "" && f.Title != stored.Name {
			title = f.Title
		}
		if _, err := apiCfg.DB.CreateSubscription(ctx, database.CreateSubscriptionParams{
			ID: uuid.New(), UserID: user.ID, FeedID: stored.ID, Title: title, FolderID: folderID,
		}); err != nil {
			result.Skipped++
			continue
		}
		result.Imported++
	}

	respondWithJson(w, 200, result)
}

func (apiCfg *apiConfig) handlerExportOPML(w http.ResponseWriter, r *http.Request, user database.User) {
	rows, err := apiCfg.DB.ListSubscriptionsForExport(r.Context(), user.ID)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't export subscriptions: %v", err))
		return
	}
	feeds := make([]feed.OPMLFeed, 0, len(rows))
	for _, row := range rows {
		feeds = append(feeds, feed.OPMLFeed{Title: row.Title, URL: row.Url, SiteURL: row.SiteUrl, Folder: row.Folder})
	}

	var buf bytes.Buffer
	title := fmt.Sprintf("%s's subscriptions on BlogRSS", strings.TrimSpace(user.Name))
	if err := feed.WriteOPML(&buf, title, feeds); err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't write OPML: %v", err))
		return
	}
	w.Header().Set("Content-Type", "text/x-opml; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="blogrss-subscriptions.opml"`)
	w.Write(buf.Bytes())
}
