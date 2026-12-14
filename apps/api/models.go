package main

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/google/uuid"
)

type User struct {
	Name   string `json:"name"`
	Email  string `json:"email"`
	ApiKey string `json:"apiKey"`
}

type GetUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}
type Feed struct {
	ID            string     `json:"id"`
	Name          string     `json:"name"`
	Url           string     `json:"url"`
	Description   string     `json:"description"`
	SiteUrl       string     `json:"siteUrl"`
	IconUrl       string     `json:"iconUrl"`
	LastFetchedAt *time.Time `json:"lastFetchedAt"`
	LastError     string     `json:"lastError,omitempty"`
}

type FeedFollow struct {
	UserID string `json:"user_id"`
	FeedID string `json:"feed_id"`
}

func databaseFeedFollowToFeedFollow(dbFeedFollow database.FeedFollow) FeedFollow {
	return FeedFollow{
		UserID: dbFeedFollow.UserID.String(),
		FeedID: dbFeedFollow.FeedID.String(),
	}
}

func databaseUserToUser(dbUser database.User) User {
	return User{
		Name:   dbUser.Name,
		Email:  dbUser.Email,
		ApiKey: dbUser.ApiKey,
	}
}

func databaseFeedToFeed(dbFeed database.Feed) Feed {
	return Feed{
		ID:            dbFeed.ID.String(),
		Name:          dbFeed.Name,
		Url:           dbFeed.Url,
		Description:   dbFeed.Description,
		SiteUrl:       dbFeed.SiteUrl,
		IconUrl:       dbFeed.IconUrl,
		LastFetchedAt: timePtr(dbFeed.LastFetchedAt),
		LastError:     dbFeed.LastError,
	}
}

func databaseFeedsToFeeds(dbFeed []database.Feed) []Feed {

	feeds := []Feed{}

	for _, feed := range dbFeed {
		feeds = append(feeds, databaseFeedToFeed(feed))
	}
	return feeds
}
func databaseFeedFollowsToFeedFollows(dbFeedFollows []database.FeedFollow) []FeedFollow {

	feedFollows := []FeedFollow{}

	for _, feedFollow := range dbFeedFollows {
		feedFollows = append(feedFollows, databaseFeedFollowToFeedFollow(feedFollow))
	}
	return feedFollows
}

func databaseUserToGetUser(dbUser database.User) GetUser {
	return GetUser{
		Name:  dbUser.Name,
		Email: dbUser.Email,
	}
}

type Post struct {
	ID          uuid.UUID       `json:"id"`
	FeedID      uuid.UUID       `json:"feedId"`
	Title       string          `json:"title"`
	Url         *string         `json:"url"`
	Author      string          `json:"author"`
	Summary     string          `json:"summary"`
	Content     string          `json:"content"`
	ImageUrl    string          `json:"imageUrl"`
	Categories  []string        `json:"categories"`
	Enclosures  json.RawMessage `json:"enclosures"`
	PublishedAt *time.Time      `json:"publishedAt"`
	SortAt      time.Time       `json:"sortAt"`
}

func databasePostToPost(dbPost database.Post) Post {
	var url *string
	if dbPost.Url.Valid {
		url = &dbPost.Url.String
	}
	categories := dbPost.Categories
	if categories == nil {
		categories = []string{}
	}
	return Post{
		ID:          dbPost.ID,
		FeedID:      dbPost.FeedID,
		Title:       dbPost.Title,
		Url:         url,
		Author:      dbPost.Author,
		Summary:     dbPost.Summary,
		Content:     dbPost.Content,
		ImageUrl:    dbPost.ImageUrl,
		Categories:  categories,
		Enclosures:  dbPost.Enclosures,
		PublishedAt: timePtr(dbPost.PublishedAt),
		SortAt:      dbPost.SortAt.Time,
	}
}

func databasePostsToPosts(dbPosts []database.Post) []Post {
	posts := []Post{}

	for _, dbPost := range dbPosts {
		posts = append(posts, databasePostToPost(dbPost))
	}

	return posts
}

func timePtr(t sql.NullTime) *time.Time {
	if !t.Valid {
		return nil
	}
	return &t.Time
}
