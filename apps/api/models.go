package main

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/google/uuid"
)

// The types in this file are the API's JSON responses (requests.go has the
// request bodies). tygo generates their TypeScript twins in
// packages/api-types, so a change here reaches the frontend.

type User struct {
	ID        uuid.UUID `json:"id"`
	Name      string    `json:"name"`
	Email     string    `json:"email"`
	CreatedAt time.Time `json:"createdAt"`
}

type Feed struct {
	ID          uuid.UUID `json:"id"`
	Name        string    `json:"name"`
	Url         string    `json:"url"`
	Description string    `json:"description"`
	SiteUrl     string    `json:"siteUrl"`
	IconUrl     string    `json:"iconUrl"`
	// LastFetchedAt is the latest fetch, whether or not it worked.
	LastFetchedAt *time.Time `json:"lastFetchedAt"`
	// LastSucceededAt is the latest fetch that worked; null before one has.
	LastSucceededAt *time.Time `json:"lastSucceededAt"`
	// LastError is the most recent fetch error; empty when the last fetch worked.
	LastError string `json:"lastError"`
}

type Subscription struct {
	ID uuid.UUID `json:"id"`
	// Title is the user's own title for the feed, else the feed's name.
	Title       string     `json:"title"`
	CustomTitle string     `json:"customTitle"`
	Color       string     `json:"color"`
	FolderID    *uuid.UUID `json:"folderId"`
	UnreadCount int32      `json:"unreadCount"`
	Feed        Feed       `json:"feed"`
	CreatedAt   time.Time  `json:"createdAt"`
}

type Folder struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
}

// PostSummary is a post in a list: everything but the article body.
type PostSummary struct {
	ID     uuid.UUID `json:"id"`
	FeedID uuid.UUID `json:"feedId"`
	// FeedTitle is the feed's own name, for posts whose blog the reader no
	// longer follows (saved posts); a subscription's title wins otherwise.
	FeedTitle   string     `json:"feedTitle"`
	Title       string     `json:"title"`
	Url         *string    `json:"url"`
	Author      string     `json:"author"`
	Summary     string     `json:"summary"`
	ImageUrl    string     `json:"imageUrl"`
	Categories  []string   `json:"categories"`
	PublishedAt *time.Time `json:"publishedAt"`
	SortAt      time.Time  `json:"sortAt"`
	ReadAt      *time.Time `json:"readAt"`
	SavedAt     *time.Time `json:"savedAt"`
}

type Enclosure struct {
	Url    string `json:"url"`
	Type   string `json:"type"`
	Length int64  `json:"length"`
}

// Post is a single post with its sanitised HTML.
type Post struct {
	PostSummary `tstype:",extends"`
	Content     string `json:"content"`
	// FullContent is the article fetched from the post's page on request;
	// null until then.
	FullContent *string     `json:"fullContent"`
	Enclosures  []Enclosure `json:"enclosures"`
}

type PostPage struct {
	Items []PostSummary `json:"items"`
	// NextCursor fetches the following page; null on the last page.
	NextCursor *string `json:"nextCursor"`
}

type MarkReadResult struct {
	Marked int64 `json:"marked"`
}

type OPMLImportResult struct {
	Imported int `json:"imported"`
	Skipped  int `json:"skipped"`
}

func databaseUserToUser(dbUser database.User) User {
	return User{
		ID:        dbUser.ID,
		Name:      dbUser.Name,
		Email:     dbUser.Email,
		CreatedAt: dbUser.CreatedAt,
	}
}

func databaseFeedToFeed(dbFeed database.Feed) Feed {
	return Feed{
		ID:              dbFeed.ID,
		Name:            dbFeed.Name,
		Url:             dbFeed.Url,
		Description:     dbFeed.Description,
		SiteUrl:         dbFeed.SiteUrl,
		IconUrl:         dbFeed.IconUrl,
		LastFetchedAt:   timePtr(dbFeed.LastFetchedAt),
		LastSucceededAt: timePtr(dbFeed.LastSuccessAt),
		LastError:       dbFeed.LastError,
	}
}

func databaseSubscriptionToSubscription(s database.Subscription, f database.Feed, unread int32) Subscription {
	title := s.Title
	if title == "" {
		title = f.Name
	}
	color := s.Color
	if color == "" {
		color = defaultFeedColor(f.Url)
	}
	return Subscription{
		ID:          s.ID,
		Title:       title,
		CustomTitle: s.Title,
		Color:       color,
		FolderID:    uuidPtr(s.FolderID),
		UnreadCount: unread,
		Feed:        databaseFeedToFeed(f),
		CreatedAt:   s.CreatedAt,
	}
}

func databaseFolderToFolder(f database.Folder) Folder {
	return Folder{ID: f.ID, Name: f.Name}
}

func databasePostRowToPostSummary(p database.ListPostsRow) PostSummary {
	return PostSummary{
		ID:          p.ID,
		FeedID:      p.FeedID,
		FeedTitle:   p.FeedTitle,
		Title:       p.Title,
		Url:         stringPtr(p.Url),
		Author:      p.Author,
		Summary:     p.Summary,
		ImageUrl:    p.ImageUrl,
		Categories:  nonNil(p.Categories),
		PublishedAt: timePtr(p.PublishedAt),
		SortAt:      p.SortAt.Time,
		ReadAt:      timePtr(p.ReadAt),
		SavedAt:     timePtr(p.SavedAt),
	}
}

func databasePostToPost(row database.GetPostForUserRow) Post {
	p := row.Post
	enclosures := []Enclosure{}
	_ = json.Unmarshal(p.Enclosures, &enclosures)
	return Post{
		PostSummary: PostSummary{
			ID:          p.ID,
			FeedID:      p.FeedID,
			FeedTitle:   row.FeedTitle,
			Title:       p.Title,
			Url:         stringPtr(p.Url),
			Author:      p.Author,
			Summary:     p.Summary,
			ImageUrl:    p.ImageUrl,
			Categories:  nonNil(p.Categories),
			PublishedAt: timePtr(p.PublishedAt),
			SortAt:      p.SortAt.Time,
			ReadAt:      timePtr(row.ReadAt),
			SavedAt:     timePtr(row.SavedAt),
		},
		Content:     p.Content,
		FullContent: stringPtr(p.FullContent),
		Enclosures:  enclosures,
	}
}

func timePtr(t sql.NullTime) *time.Time {
	if !t.Valid {
		return nil
	}
	return &t.Time
}

func stringPtr(s sql.NullString) *string {
	if !s.Valid {
		return nil
	}
	return &s.String
}

func uuidPtr(u uuid.NullUUID) *uuid.UUID {
	if !u.Valid {
		return nil
	}
	return &u.UUID
}

func nonNil(s []string) []string {
	if s == nil {
		return []string{}
	}
	return s
}
