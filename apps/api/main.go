package main

import (
	"database/sql"
	"log"
	"net/http"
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

	apiCfg := &apiConfig{
		DB:            queries,
		Fetcher:       feed.NewFetcher(),
		JWTSecret:     []byte(jwtSecret),
		SecureCookies: os.Getenv("COOKIE_SECURE") != "false",
	}

	go scrapeForever(queries, apiCfg.Fetcher, 10, 30*time.Second)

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
