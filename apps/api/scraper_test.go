package main

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/feed"
)

// A reader who has just imported a long list sees every blog's posts without
// waiting for the next tick, even when one of the sites never answers.
func TestScraperFetchesEveryDueFeedPastASlowOne(t *testing.T) {
	hung := make(chan struct{})
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/slow" {
			<-hung
			return
		}
		fmt.Fprint(w, `<rss version="2.0"><channel><title>Quick</title></channel></rss>`)
	}))
	t.Cleanup(site.Close)
	t.Cleanup(func() { close(hung) })

	srv, conn := newTestAPI(t)
	c := newClient(t, srv)
	expectStatus(t, "register", c.do("POST", "/auth/register",
		map[string]string{"name": "Ada", "email": "ada@example.com", "password": "correct horse"}, nil), 201)

	const quick = 25
	opml := `<opml version="2.0"><body><outline text="Slow" xmlUrl="` + site.URL + `/slow"/>`
	for i := range quick {
		opml += fmt.Sprintf(`<outline text="Quick %d" xmlUrl="%s/%d"/>`, i, site.URL, i)
	}
	expectStatus(t, "import", c.do("POST", "/opml", opml+`</body></opml>`, nil), 200)

	ctx, stop := context.WithCancel(context.Background())
	t.Cleanup(stop)
	// The next tick is an hour away: everything due has to be fetched now.
	go scrapeForever(ctx, database.New(conn), feed.NewTestFetcher(), 3, time.Hour, 0)

	fetched := 0
	for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(50 * time.Millisecond) {
		var subs []Subscription
		expectStatus(t, "list subscriptions", c.do("GET", "/subscriptions", nil, &subs), 200)
		fetched = 0
		for _, s := range subs {
			if s.Feed.LastFetchedAt != nil {
				fetched++
			}
		}
		if fetched == quick {
			return
		}
	}
	t.Fatalf("%d of %d quick feeds fetched while one site hangs", fetched, quick)
}
