package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/google/uuid"
)

// scrapeForever fetches due feeds, up to concurrency at once, until ctx ends.
// Each fetch holds one slot, so a site that is slow to answer delays only its
// own feed. It keeps claiming while more feeds are due, and otherwise looks
// again every tick. Each feed decides its own next fetch time; a non-zero
// fixed interval (development and tests only) replaces every feed's schedule.
func scrapeForever(ctx context.Context, db *database.Queries, fetcher *feed.Fetcher, concurrency int, tick, fixed time.Duration) {
	ticker := time.NewTicker(tick)
	defer ticker.Stop()

	slots := make(chan struct{}, concurrency)
	for {
		// Wait for a free slot, then take any others that are free too.
		slots <- struct{}{}
		free := 1
		for free < concurrency && len(slots) < concurrency {
			slots <- struct{}{} // only this loop fills slots, so this never blocks
			free++
		}

		feeds, err := db.ClaimDueFeeds(ctx, int32(free))
		if err != nil {
			log.Println("error claiming due feeds:", err)
			feeds = nil
		}
		for range free - len(feeds) {
			<-slots
		}
		for _, f := range feeds {
			go func() {
				defer func() { <-slots }()
				scrapeFeed(db, fetcher, f, fixed)
			}()
		}

		if len(feeds) == free {
			continue // more may be due
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func scrapeFeed(db *database.Queries, fetcher *feed.Fetcher, f database.Feed, fixed time.Duration) {
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()

	resp, err := fetcher.Fetch(ctx, f.Url, f.Etag, f.LastModified)
	if err != nil {
		recordFeedError(ctx, db, f, err, fixed)
		return
	}

	if resp.NotModified {
		interval := orFixed(max(time.Duration(f.FetchIntervalSeconds)*time.Second, resp.MaxAge), fixed)
		err = db.RecordFeedNotModified(ctx, database.RecordFeedNotModifiedParams{
			ID:           f.ID,
			Etag:         resp.ETag,
			LastModified: resp.LastModified,
			NextFetchAt:  time.Now().Add(interval),
		})
		if err != nil {
			log.Printf("error recording feed %s as not modified: %v", f.Url, err)
		}
		return
	}

	parsed, err := feed.Parse(resp.Body, resp.URL)
	if err != nil {
		recordFeedError(ctx, db, f, err, fixed)
		return
	}

	saved := savePosts(ctx, db, f.ID, parsed.Items)

	if err := recordFeedFetched(ctx, db, f.ID, parsed, resp, fixed); err != nil {
		log.Printf("error recording fetch of %s: %v", f.Url, err)
		return
	}
	log.Printf("Feed %s collected, %d of %d posts new or changed", f.Name, saved, len(parsed.Items))
}

// savePosts upserts every item and returns how many were new or changed.
// One bad item is logged and skipped; it never stops the rest of the feed.
func savePosts(ctx context.Context, db *database.Queries, feedID uuid.UUID, items []feed.Item) int {
	saved := 0
	for _, item := range items {
		enclosures, err := json.Marshal(item.Enclosures)
		if err != nil {
			enclosures = []byte("[]")
		}

		rows, err := db.UpsertPost(ctx, database.UpsertPostParams{
			ID:          uuid.New(),
			FeedID:      feedID,
			Guid:        item.GUID,
			Title:       item.Title,
			Url:         sql.NullString{String: item.URL, Valid: item.URL != ""},
			Author:      item.Author,
			Summary:     item.Summary,
			Content:     item.Content,
			ImageUrl:    item.ImageURL,
			Categories:  item.Categories,
			Enclosures:  enclosures,
			PublishedAt: nullTime(item.PublishedAt),
		})
		if err != nil {
			log.Printf("failed to save post %q: %v", item.GUID, err)
			continue
		}
		saved += int(rows)
	}
	return saved
}

func recordFeedFetched(ctx context.Context, db *database.Queries, feedID uuid.UUID, parsed feed.Feed, resp feed.Response, fixed time.Duration) error {
	interval := orFixed(feed.NextInterval(parsed.PublishedTimes(), parsed.TTL, resp.MaxAge), fixed)
	return db.RecordFeedFetched(ctx, database.RecordFeedFetchedParams{
		ID:                   feedID,
		Title:                parsed.Title,
		Description:          parsed.Description,
		SiteUrl:              parsed.SiteURL,
		IconUrl:              parsed.IconURL,
		Etag:                 resp.ETag,
		LastModified:         resp.LastModified,
		FetchIntervalSeconds: int32(interval / time.Second),
		NextFetchAt:          time.Now().Add(interval),
	})
}

func recordFeedError(ctx context.Context, db *database.Queries, f database.Feed, fetchErr error, fixed time.Duration) {
	var retryAfter time.Duration
	var statusErr *feed.StatusError
	if errors.As(fetchErr, &statusErr) {
		retryAfter = statusErr.RetryAfter
	}
	wait := orFixed(feed.Backoff(int(f.ErrorCount)+1, retryAfter), fixed)

	log.Printf("Error fetching feed %s (attempt %d, retrying in %v): %v", f.Url, f.ErrorCount+1, wait, fetchErr)

	// The feed's own context may have expired; recording must still happen.
	err := db.RecordFeedError(context.WithoutCancel(ctx), database.RecordFeedErrorParams{
		ID:          f.ID,
		LastError:   fetchErr.Error(),
		NextFetchAt: time.Now().Add(wait),
	})
	if err != nil {
		log.Printf("error recording failure of %s: %v", f.Url, err)
	}
}

func nullTime(t *time.Time) sql.NullTime {
	if t == nil {
		return sql.NullTime{}
	}
	return sql.NullTime{Time: *t, Valid: true}
}

// orFixed is the feed's own interval, or the fixed one when it is set
// (FEED_REFRESH_INTERVAL, development and tests only).
func orFixed(interval, fixed time.Duration) time.Duration {
	if fixed > 0 {
		return fixed
	}
	return interval
}
