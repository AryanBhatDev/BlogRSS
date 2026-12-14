package feed

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestFetchConditional(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if ua := r.Header.Get("User-Agent"); !strings.HasPrefix(ua, "BlogRSS/") {
			t.Errorf("User-Agent = %q", ua)
		}
		if r.Header.Get("If-None-Match") == `"v1"` {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		w.Header().Set("ETag", `"v1"`)
		w.Header().Set("Cache-Control", "public, max-age=3600")
		w.Write([]byte("<rss/>"))
	}))
	defer srv.Close()

	f := NewTestFetcher()
	first, err := f.Fetch(context.Background(), srv.URL, "", "")
	if err != nil {
		t.Fatal(err)
	}
	if first.ETag != `"v1"` || first.MaxAge != time.Hour || string(first.Body) != "<rss/>" {
		t.Errorf("first fetch = %+v", first)
	}

	second, err := f.Fetch(context.Background(), srv.URL, first.ETag, "")
	if err != nil {
		t.Fatal(err)
	}
	if !second.NotModified || second.ETag != `"v1"` {
		t.Errorf("conditional fetch = %+v, want NotModified with the ETag kept", second)
	}
}

func TestFetchStatusError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Retry-After", "120")
		w.WriteHeader(http.StatusTooManyRequests)
	}))
	defer srv.Close()

	_, err := NewTestFetcher().Fetch(context.Background(), srv.URL, "", "")
	var se *StatusError
	if !errors.As(err, &se) || se.StatusCode != 429 || se.RetryAfter != 2*time.Minute {
		t.Fatalf("err = %v, want a 429 StatusError with RetryAfter 2m", err)
	}
}

func TestFetchTooLarge(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(strings.Repeat("x", 2048)))
	}))
	defer srv.Close()

	f := NewTestFetcher()
	f.MaxBytes = 1024
	if _, err := f.Fetch(context.Background(), srv.URL, "", ""); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("err = %v, want ErrTooLarge", err)
	}
}

func TestFetchRefusesPrivateAddresses(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Error("the private server should never be reached")
	}))
	defer srv.Close()

	f := NewFetcher()
	for _, u := range []string{srv.URL, "http://169.254.169.254/latest/meta-data/", "http://10.0.0.1/"} {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		_, err := f.Fetch(ctx, u, "", "")
		cancel()
		if !errors.Is(err, ErrPrivateAddress) {
			t.Errorf("Fetch(%s) err = %v, want ErrPrivateAddress", u, err)
		}
	}
}

func TestDiscover(t *testing.T) {
	rss, err := os.ReadFile("testdata/rss2.xml")
	if err != nil {
		t.Fatal(err)
	}
	page, err := os.ReadFile("testdata/page.html")
	if err != nil {
		t.Fatal(err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html")
		w.Write(page)
	})
	mux.HandleFunc("/feeds/main.xml", func(w http.ResponseWriter, r *http.Request) { w.Write(rss) })
	mux.HandleFunc("/plain/", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("<html><head></head><body>no links</body></html>"))
	})
	mux.HandleFunc("/plain/atom.xml", func(w http.ResponseWriter, r *http.Request) { w.Write(rss) })
	srv := httptest.NewServer(mux)
	defer srv.Close()

	f := NewTestFetcher()
	ctx := context.Background()

	got, err := Discover(ctx, f, srv.URL)
	if err != nil {
		t.Fatal(err)
	}
	if got.URL != srv.URL+"/feeds/main.xml" || got.Feed.Title != "Example & Co Blog" {
		t.Errorf("from <link rel=alternate>: URL = %q, Title = %q", got.URL, got.Feed.Title)
	}

	direct, err := Discover(ctx, f, srv.URL+"/feeds/main.xml")
	if err != nil || direct.URL != srv.URL+"/feeds/main.xml" {
		t.Errorf("a feed URL should be returned as is: %+v, %v", direct.URL, err)
	}

	fallback, err := Discover(ctx, f, srv.URL+"/plain/")
	if err != nil || fallback.URL != srv.URL+"/plain/atom.xml" {
		t.Errorf("common path fallback: URL = %q, err = %v", fallback.URL, err)
	}

	mux.HandleFunc("/nothing", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("<html></html>")) })
	if _, err := Discover(ctx, f, srv.URL+"/nothing"); !errors.Is(err, ErrNoFeedFound) {
		t.Errorf("err = %v, want ErrNoFeedFound", err)
	}
}

func TestNormalizeURL(t *testing.T) {
	cases := map[string]string{
		"example.com":                "https://example.com",
		"  https://a.dev/feed#top  ": "https://a.dev/feed",
		"http://b.dev":               "http://b.dev",
	}
	for in, want := range cases {
		if got, err := NormalizeURL(in); err != nil || got != want {
			t.Errorf("NormalizeURL(%q) = %q, %v; want %q", in, got, err, want)
		}
	}
	for _, bad := range []string{"", "ftp://x.dev/", "javascript:alert(1)"} {
		if _, err := NormalizeURL(bad); err == nil {
			t.Errorf("NormalizeURL(%q) should fail", bad)
		}
	}
}
