package main

import (
	"context"
	"database/sql"
	"log"
	"net/http"
	"net/netip"
	"os"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

type apiConfig struct {
	DB      *database.Queries
	Fetcher *feed.Fetcher
	// JWTSecret signs access tokens.
	JWTSecret []byte
	// SecureCookies sets the Secure flag on session cookies. Off only for
	// local development over plain http.
	SecureCookies bool
	// TrustedProxies are the reverse proxies (the web app's /api rewrite,
	// nginx) whose X-Forwarded-For names the real client for rate limiting.
	TrustedProxies []netip.Prefix
	// FeedRefresh, when set (development and e2e tests only), replaces every
	// feed's own fetch schedule with this fixed interval.
	FeedRefresh time.Duration
	// Now is the login rate limit's clock. Nil means time.Now; tests set it.
	Now func() time.Time
}

func main() {
	// .env is optional: in production the environment is set by the host.
	if err := godotenv.Load(".env"); err != nil && !os.IsNotExist(err) {
		log.Fatal("Cannot read .env file: ", err)
	}

	port := requireEnv("PORT")
	dbUrl := requireEnv("DATABASE_URL")
	jwtSecret := requireEnv("JWT_SECRET")
	if len(jwtSecret) < minJWTSecretLength {
		log.Fatalf("JWT_SECRET must be at least %d characters", minJWTSecretLength)
	}

	conn, err := sql.Open("postgres", dbUrl)
	if err != nil {
		log.Fatal("Error while connecting to database: ", err)
	}
	if err := conn.Ping(); err != nil {
		log.Fatal("Cannot reach database: ", err)
	}
	queries := database.New(conn)

	trustedProxies, err := parseTrustedProxies(os.Getenv("TRUSTED_PROXIES"))
	if err != nil {
		log.Fatal(err)
	}

	fetcher := feed.NewFetcher()
	if os.Getenv("ALLOW_PRIVATE_FEEDS") == "true" {
		// Development and end-to-end tests only: lets the API follow feeds
		// served from this machine.
		log.Print("ALLOW_PRIVATE_FEEDS=true: feeds on private and loopback addresses are allowed")
		fetcher = feed.NewTestFetcher()
	}

	var feedRefresh time.Duration
	if v := os.Getenv("FEED_REFRESH_INTERVAL"); v != "" {
		// Development and end-to-end tests only: a post published to a feed
		// shows up within this interval instead of hours later.
		feedRefresh, err = time.ParseDuration(v)
		if err != nil || feedRefresh <= 0 {
			log.Fatalf("FEED_REFRESH_INTERVAL must be a positive duration such as 1s, got %q", v)
		}
		log.Printf("FEED_REFRESH_INTERVAL=%v: every feed is fetched on this fixed interval", feedRefresh)
	}

	apiCfg := &apiConfig{
		DB:             queries,
		Fetcher:        fetcher,
		JWTSecret:      []byte(jwtSecret),
		SecureCookies:  os.Getenv("COOKIE_SECURE") != "false",
		TrustedProxies: trustedProxies,
		FeedRefresh:    feedRefresh,
	}

	tick := 30 * time.Second
	if feedRefresh > 0 {
		tick = min(tick, feedRefresh)
	}
	go deleteExpiredSessionsForever(context.Background(), queries)
	go scrapeForever(context.Background(), queries, apiCfg.Fetcher, 10, tick, feedRefresh)

	srv := &http.Server{
		Handler:           newRouter(apiCfg),
		Addr:              ":" + port,
		ReadHeaderTimeout: 10 * time.Second,
	}

	log.Printf("BlogRSS API listening on :%s", port)
	log.Fatal(srv.ListenAndServe())
}

func requireEnv(name string) string {
	v := os.Getenv(name)
	if v == "" {
		log.Fatalf("%s is not set (see .env.example)", name)
	}
	return v
}
