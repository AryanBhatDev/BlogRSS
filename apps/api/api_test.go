package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
	"github.com/google/uuid"
	"github.com/pressly/goose/v3"
)

// These tests run the real router against a fresh Postgres database. They
// need TEST_DATABASE_URL, a connection string for a role that can create
// databases (the dev database from docker-compose works), and are skipped
// without it.

func newTestAPI(t *testing.T, configure ...func(*apiConfig)) (*httptest.Server, *sql.DB) {
	t.Helper()
	adminURL := os.Getenv("TEST_DATABASE_URL")
	if adminURL == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}

	admin, err := sql.Open("postgres", adminURL)
	if err != nil {
		t.Fatal(err)
	}
	name := "blogrss_test_" + strings.ReplaceAll(uuid.NewString()[:8], "-", "")
	if _, err := admin.Exec("CREATE DATABASE " + name); err != nil {
		t.Fatal(err)
	}

	u, _ := url.Parse(adminURL)
	u.Path = "/" + name
	conn, err := sql.Open("postgres", u.String())
	if err != nil {
		t.Fatal(err)
	}
	goose.SetLogger(goose.NopLogger())
	if err := goose.SetDialect("postgres"); err != nil {
		t.Fatal(err)
	}
	if err := goose.Up(conn, "sql/schema"); err != nil {
		t.Fatal(err)
	}

	apiCfg := &apiConfig{
		DB:        database.New(conn),
		Fetcher:   feed.NewTestFetcher(),
		JWTSecret: []byte(strings.Repeat("s", 32)),
	}
	for _, f := range configure {
		f(apiCfg)
	}
	srv := httptest.NewServer(newRouter(apiCfg))

	t.Cleanup(func() {
		srv.Close()
		conn.Close()
		admin.Exec("DROP DATABASE " + name + " WITH (FORCE)")
		admin.Close()
	})
	return srv, conn
}

type client struct {
	t    *testing.T
	base string
	http *http.Client
}

func newClient(t *testing.T, srv *httptest.Server) *client {
	jar, _ := cookiejar.New(nil)
	return &client{t: t, base: srv.URL + "/api/v1", http: &http.Client{Jar: jar}}
}

// do sends a request and decodes a JSON answer into out (when not nil).
func (c *client) do(method, path string, body any, out any) int {
	c.t.Helper()
	var reader io.Reader
	switch b := body.(type) {
	case nil:
	case string:
		reader = strings.NewReader(b)
	default:
		data, _ := json.Marshal(b)
		reader = bytes.NewReader(data)
	}
	req, _ := http.NewRequest(method, c.base+path, reader)
	if _, isString := body.(string); body != nil && !isString {
		req.Header.Set("Content-Type", "application/json")
	}
	if csrf := c.cookie(csrfCookieName); csrf != nil {
		req.Header.Set("X-CSRF-Token", csrf.Value)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(resp.Body)
	if out != nil && len(data) > 0 {
		if err := json.Unmarshal(data, out); err != nil {
			c.t.Fatalf("%s %s: decoding %q: %v", method, path, data, err)
		}
	}
	return resp.StatusCode
}

func (c *client) cookie(name string) *http.Cookie {
	u, _ := url.Parse(c.base + "/auth/refresh")
	for _, ck := range c.http.Jar.Cookies(u) {
		if ck.Name == name {
			return ck
		}
	}
	return nil
}

func expectStatus(t *testing.T, what string, got, want int) {
	t.Helper()
	if got != want {
		t.Fatalf("%s: status %d, want %d", what, got, want)
	}
}

func TestAuthFlow(t *testing.T) {
	srv, _ := newTestAPI(t)
	c := newClient(t, srv)

	expectStatus(t, "me before login", c.do("GET", "/me", nil, nil), 401)
	// Each validation error names the field it is about, for the form to mark.
	for _, tc := range []struct{ what, name, email, password, field string }{
		{"no name", " ", "ada@example.com", "correct horse", "name"},
		{"bad email", "Ada", "ada", "correct horse", "email"},
		{"short password", "Ada", "ada@example.com", "short", "password"},
	} {
		var fieldErr struct{ Field string }
		expectStatus(t, tc.what, c.do("POST", "/auth/register",
			map[string]string{"name": tc.name, "email": tc.email, "password": tc.password}, &fieldErr), 422)
		if fieldErr.Field != tc.field {
			t.Errorf("%s: field = %q, want %q", tc.what, fieldErr.Field, tc.field)
		}
	}

	var me User
	expectStatus(t, "register", c.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": " Ada@Example.com ", "password": "correct horse"}, &me), 201)
	if me.Email != "ada@example.com" {
		t.Errorf("email not normalised: %q", me.Email)
	}
	expectStatus(t, "me after register", c.do("GET", "/me", nil, &me), 200)

	other := newClient(t, srv)
	var dupErr struct{ Field string }
	expectStatus(t, "duplicate email", other.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": "ada@example.com", "password": "another one"}, &dupErr), 409)
	if dupErr.Field != "email" {
		t.Errorf("duplicate email: field = %q, want email", dupErr.Field)
	}
	expectStatus(t, "wrong password", other.do("POST", "/auth/login",
		map[string]string{"email": "ada@example.com", "password": "wrong password"}, nil), 401)
	expectStatus(t, "unknown email", other.do("POST", "/auth/login",
		map[string]string{"email": "nobody@example.com", "password": "whatever1"}, nil), 401)
	expectStatus(t, "login", other.do("POST", "/auth/login",
		map[string]string{"email": "ADA@example.com", "password": "correct horse"}, nil), 200)

	expectStatus(t, "logout", other.do("POST", "/auth/logout", nil, nil), 204)
	expectStatus(t, "me after logout", other.do("GET", "/me", nil, nil), 401)
	expectStatus(t, "refresh after logout", other.do("POST", "/auth/refresh", nil, nil), 401)
}

func TestWritesNeedTheCSRFToken(t *testing.T) {
	srv, _ := newTestAPI(t)
	c := newClient(t, srv)
	expectStatus(t, "register", c.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": "ada@example.com", "password": "correct horse"}, nil), 201)

	// The session cookies always go along, as they would from another site.
	send := func(method, path, body, token string) int {
		t.Helper()
		req, _ := http.NewRequest(method, c.base+path, strings.NewReader(body))
		if token != "" {
			req.Header.Set("X-CSRF-Token", token)
		}
		resp, err := c.http.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		// The web app renews the session only on this 403, so it must be
		// told apart from any other.
		var answer struct{ Error, Code string }
		if resp.StatusCode == 403 && (json.NewDecoder(resp.Body).Decode(&answer) != nil || answer.Error == "" || answer.Code != "csrf") {
			t.Errorf("%s %s: 403 without an error message and the csrf code: %+v", method, path, answer)
		}
		return resp.StatusCode
	}

	post := "/posts/" + uuid.NewString()
	for _, write := range [][2]string{
		{"POST", "/folders"}, {"PUT", post + "/read"}, {"PATCH", "/folders/" + uuid.NewString()},
		{"DELETE", post + "/saved"}, {"POST", "/opml"}, {"POST", "/auth/logout"},
	} {
		expectStatus(t, write[0]+" "+write[1]+" without a token", send(write[0], write[1], "{}", ""), 403)
		expectStatus(t, write[0]+" "+write[1]+" with a wrong token", send(write[0], write[1], "{}", "wrong"), 403)
	}
	expectStatus(t, "read without a token", send("GET", "/folders", "", ""), 200)

	token := c.cookie(csrfCookieName).Value
	expectStatus(t, "write with the token", send("POST", "/folders", `{"name":"News"}`, token), 201)

	// Refresh needs no token and keeps the one open tabs are using.
	expectStatus(t, "refresh without a token", send("POST", "/auth/refresh", "", ""), 200)
	expectStatus(t, "write after a refresh", send("POST", "/folders", `{"name":"Later"}`, token), 201)

	// A session that has lost its token gets one from refresh.
	u, _ := url.Parse(c.base)
	c.http.Jar.SetCookies(u, []*http.Cookie{{Name: csrfCookieName, Path: "/", MaxAge: -1}})
	expectStatus(t, "write with no cookie to match", send("POST", "/folders", `{"name":"Lost"}`, token), 403)
	expectStatus(t, "refresh", send("POST", "/auth/refresh", "", ""), 200)
	expectStatus(t, "write with the new token",
		send("POST", "/folders", `{"name":"Found"}`, c.cookie(csrfCookieName).Value), 201)
}

func TestRefreshExtendsTheSession(t *testing.T) {
	srv, db := newTestAPI(t)
	registered := sessionCookies(t, srv, "/auth/register",
		`{"name":"Ada","email":"ada@example.com","password":"correct horse"}`, nil)
	token := registered[refreshCookieName]
	refresh := func(what string) {
		t.Helper()
		got := sessionCookies(t, srv, "/auth/refresh", "", token)
		if got[accessCookieName] == nil || got[accessCookieName].Value == "" {
			t.Errorf("%s: no new access token", what)
		}
		if c := got[refreshCookieName]; c == nil || c.Value != token.Value || c.MaxAge != 30*24*60*60 {
			t.Errorf("%s: refresh cookie %v, want the same token for 30 more days", what, c)
		}
	}

	refresh("first")
	refresh("second")

	// Two tabs at once.
	var tabs sync.WaitGroup
	for range 2 {
		tabs.Go(func() { refresh("at the same time") })
	}
	tabs.Wait()

	// A session about to end is extended, not just given a new cookie.
	setExpiry := func(interval string) {
		t.Helper()
		if _, err := db.Exec("UPDATE refresh_tokens SET expires_at = NOW() + $1::interval", interval); err != nil {
			t.Fatal(err)
		}
	}
	setExpiry("1 second")
	refresh("just before expiry")
	time.Sleep(1100 * time.Millisecond)
	refresh("after the old expiry")

	setExpiry("-1 second")
	expired := newClient(t, srv)
	u, _ := url.Parse(expired.base + "/auth/refresh")
	expired.http.Jar.SetCookies(u, []*http.Cookie{{Name: refreshCookieName, Value: token.Value, Path: refreshCookiePath}})
	expectStatus(t, "expired session", expired.do("POST", "/auth/refresh", nil, nil), 401)
}

func TestSignedOutSessionCannotRefresh(t *testing.T) {
	srv, _ := newTestAPI(t)
	c := newClient(t, srv)
	expectStatus(t, "register", c.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": "ada@example.com", "password": "correct horse"}, nil), 201)
	token := c.cookie(refreshCookieName)
	expectStatus(t, "logout", c.do("POST", "/auth/logout", nil, nil), 204)

	// Someone who kept the cookie gets nowhere with it.
	kept := newClient(t, srv)
	u, _ := url.Parse(kept.base + "/auth/refresh")
	kept.http.Jar.SetCookies(u, []*http.Cookie{{Name: refreshCookieName, Value: token.Value, Path: refreshCookiePath}})
	expectStatus(t, "refresh after logout", kept.do("POST", "/auth/refresh", nil, nil), 401)
}

func TestExpiredSessionsAreDeleted(t *testing.T) {
	srv, db := newTestAPI(t)
	for _, email := range []string{"ada@example.com", "grace@example.com"} {
		c := newClient(t, srv)
		expectStatus(t, "register "+email, c.do("POST", "/auth/register",
			map[string]string{"name": "Someone", "email": email, "password": "correct horse"}, nil), 201)
	}
	if _, err := db.Exec(`UPDATE refresh_tokens SET expires_at = NOW() - interval '1 second'
		WHERE user_id = (SELECT id FROM users WHERE email = 'ada@example.com')`); err != nil {
		t.Fatal(err)
	}

	if err := deleteExpiredSessions(context.Background(), database.New(db)); err != nil {
		t.Fatal(err)
	}

	var left []string
	rows, err := db.Query("SELECT u.email FROM refresh_tokens r JOIN users u ON u.id = r.user_id")
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	for rows.Next() {
		var email string
		rows.Scan(&email)
		left = append(left, email)
	}
	if len(left) != 1 || left[0] != "grace@example.com" {
		t.Errorf("sessions left: %v, want only grace's live one", left)
	}
}

// sessionCookies sends a request with the given refresh cookie (if any) and
// returns the session cookies the response sets, by name.
func sessionCookies(t *testing.T, srv *httptest.Server, path, body string, refresh *http.Cookie) map[string]*http.Cookie {
	t.Helper()
	var reader io.Reader
	if body != "" {
		reader = strings.NewReader(body)
	}
	req, _ := http.NewRequest("POST", srv.URL+"/api/v1"+path, reader)
	req.Header.Set("Content-Type", "application/json")
	if refresh != nil {
		req.AddCookie(refresh)
	}
	req.AddCookie(&http.Cookie{Name: csrfCookieName, Value: "token"})
	req.Header.Set("X-CSRF-Token", "token")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	got := map[string]*http.Cookie{}
	for _, c := range resp.Cookies() {
		got[c.Name] = c
	}
	return got
}

// The web app's server must see the access cookie on page requests to know
// a reader is signed in, so it is scoped to the whole site. The refresh
// token is only ever needed by the auth endpoints. The CSRF token is the one
// cookie the web app's scripts read.
func TestSessionCookieScope(t *testing.T) {
	srv, _ := newTestAPI(t)

	check := func(what string, cookies map[string]*http.Cookie, cleared bool) {
		t.Helper()
		for name, path := range map[string]string{
			accessCookieName: "/", refreshCookieName: "/api/v1/auth", csrfCookieName: "/",
		} {
			c := cookies[name]
			if c == nil {
				t.Fatalf("%s: no %s cookie", what, name)
			}
			if c.Path != path {
				t.Errorf("%s: %s path %q, want %q", what, name, c.Path, path)
			}
			if c.SameSite != http.SameSiteLaxMode {
				t.Errorf("%s: %s must be SameSite=Lax", what, name)
			}
			if readable := name == csrfCookieName; c.HttpOnly == readable {
				t.Errorf("%s: %s httpOnly=%v", what, name, c.HttpOnly)
			}
			if gone := c.MaxAge < 0; gone != cleared {
				t.Errorf("%s: %s MaxAge %d, cleared=%v", what, name, c.MaxAge, cleared)
			}
		}
	}

	registered := sessionCookies(t, srv, "/auth/register",
		`{"name":"Ada","email":"ada@example.com","password":"correct horse"}`, nil)
	check("register", registered, false)
	check("login", sessionCookies(t, srv, "/auth/login",
		`{"email":"ada@example.com","password":"correct horse"}`, nil), false)
	refreshed := sessionCookies(t, srv, "/auth/refresh", "", registered[refreshCookieName])
	check("refresh", refreshed, false)
	check("logout", sessionCookies(t, srv, "/auth/logout", "", refreshed[refreshCookieName]), true)
}

// stoppedClock moves only when told to. The login limit refills with time, and
// checking a password is slow on purpose: on a busy machine, ten real logins
// take long enough to earn an eleventh.
type stoppedClock struct {
	mu  sync.Mutex
	now time.Time
}

func newStoppedClock() *stoppedClock {
	return &stoppedClock{now: time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)}
}

func (c *stoppedClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.now
}

func (c *stoppedClock) Advance(d time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.now = c.now.Add(d)
}

// loginAs makes one wrong-password login attempt, as if from the client the proxy
// names in X-Forwarded-For (no header when forwardedFor is empty).
func loginAs(t *testing.T, srv *httptest.Server, forwardedFor string) *http.Response {
	t.Helper()
	req, _ := http.NewRequest("POST", srv.URL+"/api/v1/auth/login",
		strings.NewReader(`{"email":"nobody@example.com","password":"wrong password"}`))
	req.Header.Set("Content-Type", "application/json")
	if forwardedFor != "" {
		req.Header.Set("X-Forwarded-For", forwardedFor)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	return resp
}

func TestLoginRateLimitBehindTrustedProxy(t *testing.T) {
	clock := newStoppedClock()
	// The test client connects from loopback, standing in for the web app's
	// proxy, so loopback is the trusted proxy.
	srv, _ := newTestAPI(t, func(c *apiConfig) {
		c.TrustedProxies = mustParsePrefixes(t, "127.0.0.1/32,::1/128")
		c.Now = clock.Now
	})

	for i := range 10 {
		expectStatus(t, fmt.Sprintf("attempt %d", i+1), loginAs(t, srv, "203.0.113.7").StatusCode, 401)
	}
	limited := loginAs(t, srv, "203.0.113.7")
	expectStatus(t, "11th attempt from the same client", limited.StatusCode, 429)
	// No time has passed, and the limit refills one attempt every 6 seconds.
	if wait := limited.Header.Get("Retry-After"); wait != "6" {
		t.Errorf("Retry-After %q, want 6 seconds", wait)
	}

	// Another reader behind the same proxy is not locked out.
	expectStatus(t, "another client", loginAs(t, srv, "198.51.100.4").StatusCode, 401)
	// A client cannot dodge the limit by prepending a made-up address: the
	// proxy appends the real one, and that is the one counted.
	expectStatus(t, "spoofed first hop", loginAs(t, srv, "192.0.2.1, 203.0.113.7").StatusCode, 429)

	// Waiting as long as told gives one attempt back, and only one.
	clock.Advance(6*time.Second - time.Millisecond)
	expectStatus(t, "just before the refill", loginAs(t, srv, "203.0.113.7").StatusCode, 429)
	clock.Advance(time.Millisecond)
	expectStatus(t, "after the refill", loginAs(t, srv, "203.0.113.7").StatusCode, 401)
	expectStatus(t, "second attempt after the refill", loginAs(t, srv, "203.0.113.7").StatusCode, 429)
}

func TestLoginRateLimitIgnoresForwardedForFromUntrustedPeers(t *testing.T) {
	srv, _ := newTestAPI(t, func(c *apiConfig) { c.Now = newStoppedClock().Now })

	for i := range 10 {
		expectStatus(t, fmt.Sprintf("attempt %d", i+1),
			loginAs(t, srv, fmt.Sprintf("203.0.113.%d", i+1)).StatusCode, 401)
	}
	expectStatus(t, "new forwarded address, same peer", loginAs(t, srv, "203.0.113.99").StatusCode, 429)
}

func mustParsePrefixes(t *testing.T, s string) []netip.Prefix {
	t.Helper()
	p, err := parseTrustedProxies(s)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

// feedSite serves a small blog: an HTML home page that links to an RSS feed
// with three posts, and an article page for full-content extraction.
func feedSite(t *testing.T) *httptest.Server {
	var srv *httptest.Server
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		fmt.Fprint(w, `<html><head><link rel="alternate" type="application/rss+xml" href="/rss.xml"></head><body>Blog</body></html>`)
	})
	mux.HandleFunc("/rss.xml", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<?xml version="1.0"?><rss version="2.0"><channel><title>Test Blog</title><link>%[1]s/</link><description>d</description>
<item><title>Gardening with goroutines</title><link>%[1]s/a</link><guid>a</guid><pubDate>Mon, 07 Dec 2026 09:00:00 GMT</pubDate><description>Concurrency in the garden.</description></item>
<item><title>Parsing feeds</title><link>%[1]s/b</link><guid>b</guid><pubDate>Sun, 06 Dec 2026 09:00:00 GMT</pubDate><description>About RSS and Atom.</description></item>
<item><title>Third</title><link>%[1]s/c</link><guid>c</guid><pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate><description>Three.</description></item>
</channel></rss>`, srv.URL)
	})
	mux.HandleFunc("/a", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, `<html><head><title>Gardening</title></head><body><nav>menu</nav><article><h1>Gardening with goroutines</h1>`+
			strings.Repeat(`<p>Goroutines are cheap, so plant many of them and let the scheduler water them in turn. `+
				`Channels carry the harvest back to the main goroutine.</p>`, 8)+`<script>alert(1)</script></article></body></html>`)
	})
	srv = httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv
}

func TestReader(t *testing.T) {
	srv, _ := newTestAPI(t)
	site := feedSite(t)
	c := newClient(t, srv)
	expectStatus(t, "register", c.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": "ada@example.com", "password": "correct horse"}, nil), 201)

	// Subscribe from the site's home page; discovery finds /rss.xml.
	var sub Subscription
	expectStatus(t, "subscribe", c.do("POST", "/subscriptions", map[string]string{"url": site.URL}, &sub), 201)
	if sub.Feed.Url != site.URL+"/rss.xml" || sub.Title != "Test Blog" || sub.UnreadCount != 3 || !isFeedColor(sub.Color) {
		t.Fatalf("subscription = %+v", sub)
	}
	if sub.Feed.LastSucceededAt == nil {
		t.Fatalf("a feed fetched on subscribing has no lastSucceededAt: %+v", sub.Feed)
	}
	expectStatus(t, "subscribe again", c.do("POST", "/subscriptions", map[string]string{"url": site.URL + "/rss.xml"}, &sub), 201)
	expectStatus(t, "not a feed", c.do("POST", "/subscriptions", map[string]string{"url": site.URL + "/nothing"}, nil), 422)

	// Folders and subscription settings.
	var folder Folder
	expectStatus(t, "create folder", c.do("POST", "/folders", map[string]string{"name": "Engineering"}, &folder), 201)
	expectStatus(t, "duplicate folder", c.do("POST", "/folders", map[string]string{"name": "Engineering"}, nil), 409)
	expectStatus(t, "bad colour", c.do("PATCH", "/subscriptions/"+sub.ID.String(), map[string]string{"color": "chartreuse"}, nil), 422)
	expectStatus(t, "update subscription", c.do("PATCH", "/subscriptions/"+sub.ID.String(),
		map[string]any{"color": "teal", "title": "My blog", "folderId": folder.ID}, &sub), 200)
	if sub.Color != "teal" || sub.Title != "My blog" || sub.FolderID == nil || *sub.FolderID != folder.ID {
		t.Fatalf("updated subscription = %+v", sub)
	}
	expectStatus(t, "leave title alone", c.do("PATCH", "/subscriptions/"+sub.ID.String(), map[string]any{"folderId": nil}, &sub), 200)
	if sub.Title != "My blog" || sub.FolderID != nil {
		t.Fatalf("after moving out of folder = %+v", sub)
	}

	// Cursor paging, one post per page, newest first.
	titles := []string{}
	cursor := ""
	for i := 0; i < 5; i++ {
		var page PostPage
		path := "/posts?limit=1"
		if cursor != "" {
			path += "&cursor=" + cursor
		}
		expectStatus(t, "list posts", c.do("GET", path, nil, &page), 200)
		for _, p := range page.Items {
			titles = append(titles, p.Title)
		}
		if page.NextCursor == nil {
			break
		}
		cursor = *page.NextCursor
	}
	if strings.Join(titles, "|") != "Gardening with goroutines|Parsing feeds|Third" {
		t.Fatalf("paged titles = %v", titles)
	}

	var page PostPage
	expectStatus(t, "search", c.do("GET", "/posts?q=atom", nil, &page), 200)
	if len(page.Items) != 1 || page.Items[0].Title != "Parsing feeds" {
		t.Fatalf("search for atom = %+v", page.Items)
	}
	first := page.Items[0].ID

	// Read and saved state.
	expectStatus(t, "mark read", c.do("PUT", "/posts/"+first.String()+"/read", nil, nil), 204)
	expectStatus(t, "save", c.do("PUT", "/posts/"+first.String()+"/saved", nil, nil), 204)
	expectStatus(t, "unread only", c.do("GET", "/posts?unread=true", nil, &page), 200)
	if len(page.Items) != 2 {
		t.Fatalf("unread posts = %d, want 2", len(page.Items))
	}
	expectStatus(t, "saved only", c.do("GET", "/posts?saved=true", nil, &page), 200)
	if len(page.Items) != 1 || page.Items[0].SavedAt == nil || page.Items[0].ReadAt == nil {
		t.Fatalf("saved posts = %+v", page.Items)
	}

	var marked MarkReadResult
	expectStatus(t, "mark all read", c.do("POST", "/posts/mark-read", map[string]any{"feedId": sub.Feed.ID}, &marked), 200)
	if marked.Marked != 2 {
		t.Errorf("marked = %d, want 2", marked.Marked)
	}
	var subs []Subscription
	expectStatus(t, "list subscriptions", c.do("GET", "/subscriptions", nil, &subs), 200)
	if len(subs) != 1 || subs[0].UnreadCount != 0 {
		t.Fatalf("subscriptions = %+v", subs)
	}

	// Full article from the post's page, sanitised.
	expectStatus(t, "posts", c.do("GET", "/posts?limit=1", nil, &page), 200)
	var post Post
	expectStatus(t, "full content", c.do("POST", "/posts/"+page.Items[0].ID.String()+"/full-content", nil, &post), 200)
	if post.FullContent == nil || !strings.Contains(*post.FullContent, "harvest") || strings.Contains(*post.FullContent, "<script") {
		t.Fatalf("full content = %v", post.FullContent)
	}

	// Another user cannot see this user's posts or subscriptions.
	stranger := newClient(t, srv)
	expectStatus(t, "register stranger", stranger.do("POST", "/auth/register",
		map[string]string{"name": "Eve", "email": "eve@example.com", "password": "correct horse"}, nil), 201)
	expectStatus(t, "stranger reads post", stranger.do("GET", "/posts/"+first.String(), nil, nil), 404)
	expectStatus(t, "stranger deletes subscription", stranger.do("DELETE", "/subscriptions/"+sub.ID.String(), nil, nil), 404)

	// OPML: export, unsubscribe, import again.
	req, _ := http.NewRequest("GET", c.base+"/opml", nil)
	resp, err := c.http.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	opml, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if !strings.Contains(string(opml), site.URL+"/rss.xml") {
		t.Fatalf("OPML export = %s", opml)
	}

	expectStatus(t, "unsubscribe", c.do("DELETE", "/subscriptions/"+sub.ID.String(), nil, nil), 204)
	expectStatus(t, "saved post survives unsubscribing", c.do("GET", "/posts/"+first.String(), nil, &post), 200)
	// With no subscription to name it, the post carries its feed's own title.
	if post.FeedTitle != "Test Blog" {
		t.Errorf("unfollowed post's feedTitle = %q, want Test Blog", post.FeedTitle)
	}
	expectStatus(t, "saved after unsubscribing", c.do("GET", "/posts?saved=true", nil, &page), 200)
	if len(page.Items) != 1 || page.Items[0].FeedTitle != "Test Blog" {
		t.Errorf("unfollowed saved posts = %+v, want feedTitle Test Blog", page.Items)
	}

	var imported OPMLImportResult
	expectStatus(t, "import OPML", c.do("POST", "/opml", string(opml), &imported), 200)
	if imported.Imported != 1 {
		t.Fatalf("import = %+v", imported)
	}
	expectStatus(t, "list subscriptions", c.do("GET", "/subscriptions", nil, &subs), 200)
	if len(subs) != 1 || subs[0].Title != "My blog" {
		t.Fatalf("after import = %+v", subs)
	}
}

// Posts that arrived after the reader last looked (held behind the "N new
// posts" pill) stay unread when they mark everything read.
func TestMarkReadStopsAtTheNewestPostSeen(t *testing.T) {
	srv, _ := newTestAPI(t)
	site := feedSite(t)
	c := newClient(t, srv)
	expectStatus(t, "register", c.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": "ada@example.com", "password": "correct horse"}, nil), 201)
	var sub Subscription
	expectStatus(t, "subscribe", c.do("POST", "/subscriptions", map[string]string{"url": site.URL}, &sub), 201)

	var page PostPage
	expectStatus(t, "posts", c.do("GET", "/posts", nil, &page), 200)
	if len(page.Items) != 3 {
		t.Fatalf("posts = %d, want 3", len(page.Items))
	}
	// The reader has seen the second and third; the newest is behind the pill.
	seen := page.Items[1].SortAt

	var marked MarkReadResult
	expectStatus(t, "mark read up to the newest seen", c.do("POST", "/posts/mark-read",
		map[string]any{"upTo": seen}, &marked), 200)
	if marked.Marked != 2 {
		t.Errorf("marked = %d, want 2", marked.Marked)
	}
	expectStatus(t, "unread", c.do("GET", "/posts?unread=true", nil, &page), 200)
	if len(page.Items) != 1 || page.Items[0].Title != "Gardening with goroutines" {
		t.Errorf("unread after marking = %+v, want only the newest", page.Items)
	}
}

func TestCursorRoundTrip(t *testing.T) {
	c := cursor{SortAt: time.Date(2026, 12, 7, 9, 0, 0, 123456789, time.UTC), ID: uuid.New()}
	got, err := decodeCursor(c.encode())
	if err != nil || !got.SortAt.Equal(c.SortAt) || got.ID != c.ID {
		t.Fatalf("round trip = %+v, %v", got, err)
	}
	if _, err := decodeCursor("not-a-cursor"); err == nil {
		t.Error("want an error for a garbage cursor")
	}
}
