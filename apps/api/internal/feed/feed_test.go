package feed

import (
	"os"
	"strings"
	"testing"
	"time"
)

func parseFixture(t *testing.T, name, feedURL string) Feed {
	t.Helper()
	data, err := os.ReadFile("testdata/" + name)
	if err != nil {
		t.Fatal(err)
	}
	f, err := Parse(data, feedURL)
	if err != nil {
		t.Fatalf("Parse(%s): %v", name, err)
	}
	return f
}

func TestParseRSS2(t *testing.T) {
	f := parseFixture(t, "rss2.xml", "https://example.com/feed.xml")

	if f.Title != "Example & Co Blog" {
		t.Errorf("Title = %q", f.Title)
	}
	if f.Description != "Writing about Go and the web." {
		t.Errorf("Description = %q", f.Description)
	}
	if f.IconURL != "https://example.com/logo.png" {
		t.Errorf("IconURL = %q", f.IconURL)
	}
	if f.TTL != 2*time.Hour {
		t.Errorf("TTL = %v, want 2h", f.TTL)
	}
	if len(f.Items) != 2 {
		t.Fatalf("got %d items, want 2", len(f.Items))
	}

	it := f.Items[0]
	checks := map[string][2]string{
		"Title":    {it.Title, "Hello world"},
		"GUID":     {it.GUID, "post-1"},
		"URL":      {it.URL, "https://example.com/posts/hello"},
		"Author":   {it.Author, "Ada Lovelace"},
		"Summary":  {it.Summary, "A short excerpt."},
		"ImageURL": {it.ImageURL, "https://cdn.example.com/thumb.jpg"},
	}
	for field, got := range checks {
		if got[0] != got[1] {
			t.Errorf("%s = %q, want %q", field, got[0], got[1])
		}
	}
	if strings.Join(it.Categories, ",") != "Go,Web" {
		t.Errorf("Categories = %v, want case-insensitively unique [Go Web]", it.Categories)
	}
	if len(it.Enclosures) != 1 || it.Enclosures[0].Length != 12345 || it.Enclosures[0].Type != "audio/mpeg" {
		t.Errorf("Enclosures = %+v", it.Enclosures)
	}
	if it.PublishedAt == nil || !it.PublishedAt.Equal(time.Date(2026, 12, 7, 9, 0, 0, 0, time.UTC)) {
		t.Errorf("PublishedAt = %v", it.PublishedAt)
	}

	for _, banned := range []string{"<script", "onclick", "<iframe", "<style", "alert("} {
		if strings.Contains(it.Content, banned) {
			t.Errorf("Content still contains %q: %s", banned, it.Content)
		}
	}
	for _, want := range []string{
		`href="https://example.com/about"`,
		`src="https://example.com/images/a.png"`,
		`loading="lazy"`,
	} {
		if !strings.Contains(it.Content, want) {
			t.Errorf("Content missing %s: %s", want, it.Content)
		}
	}

	second := f.Items[1]
	if second.GUID != "https://example.com/posts/second" {
		t.Errorf("GUID without <guid> = %q, want the link", second.GUID)
	}
	if !strings.Contains(second.Content, "<strong>excerpt</strong>") {
		t.Errorf("excerpt-only item should use the description as content, got %q", second.Content)
	}
}

func TestParseRSS091WithoutDatesOrGUIDs(t *testing.T) {
	f := parseFixture(t, "rss091.xml", "http://old.example.org/rss.xml")
	if len(f.Items) != 2 {
		t.Fatalf("got %d items, want 2", len(f.Items))
	}
	if f.Items[0].PublishedAt != nil {
		t.Errorf("PublishedAt = %v, want nil", f.Items[0].PublishedAt)
	}
	noLink := f.Items[1]
	if noLink.URL != "" {
		t.Errorf("URL = %q, want empty", noLink.URL)
	}
	if !strings.HasPrefix(noLink.GUID, "sha256:") {
		t.Errorf("GUID = %q, want a content hash", noLink.GUID)
	}
	again := parseFixture(t, "rss091.xml", "http://old.example.org/rss.xml")
	if again.Items[1].GUID != noLink.GUID {
		t.Error("hashed GUID is not stable between parses")
	}
}

func TestParseRSS1(t *testing.T) {
	f := parseFixture(t, "rss1.rdf", "https://rdf.example.net/index.rdf")
	if f.Title != "RDF Site" || len(f.Items) != 1 {
		t.Fatalf("got %q with %d items", f.Title, len(f.Items))
	}
	if f.TTL != 12*time.Hour {
		t.Errorf("TTL from sy:updatePeriod daily / 2 = %v, want 12h", f.TTL)
	}
	it := f.Items[0]
	if it.Author != "Tim" {
		t.Errorf("Author = %q", it.Author)
	}
	if it.PublishedAt == nil || !it.PublishedAt.Equal(time.Date(2026, 12, 5, 10, 30, 0, 0, time.UTC)) {
		t.Errorf("PublishedAt from dc:date = %v", it.PublishedAt)
	}
}

func TestParseAtom(t *testing.T) {
	f := parseFixture(t, "atom.xml", "https://atom.example.com/feed.atom")
	if f.Title != "Atom & Friends" {
		t.Errorf("Title = %q", f.Title)
	}
	if f.SiteURL != "https://atom.example.com/" {
		t.Errorf("SiteURL = %q", f.SiteURL)
	}
	if f.IconURL != "https://atom.example.com/icon.png" {
		t.Errorf("IconURL = %q", f.IconURL)
	}
	it := f.Items[0]
	if it.Author != "Grace Hopper" || it.Summary != "Summary text." {
		t.Errorf("Author = %q, Summary = %q", it.Author, it.Summary)
	}
	if !strings.Contains(it.Content, "<code>content</code>") {
		t.Errorf("Content = %q", it.Content)
	}
	if !it.PublishedAt.Equal(time.Date(2026, 12, 9, 8, 0, 0, 0, time.UTC)) {
		t.Errorf("PublishedAt = %v, want <published>", it.PublishedAt)
	}
	updatedOnly := f.Items[1]
	if updatedOnly.PublishedAt == nil || !updatedOnly.PublishedAt.Equal(time.Date(2026, 12, 8, 8, 0, 0, 0, time.UTC)) {
		t.Errorf("entry with only <updated>: PublishedAt = %v", updatedOnly.PublishedAt)
	}
	if !strings.Contains(updatedOnly.Content, "<b>content</b>") {
		t.Errorf("XHTML content = %q", updatedOnly.Content)
	}
}

func TestParseJSONFeed(t *testing.T) {
	f := parseFixture(t, "feed.json", "https://json.example.com/feed.json")
	if f.Title != "JSON Feed Blog" || f.IconURL != "https://json.example.com/favicon-64.png" {
		t.Errorf("Title = %q, IconURL = %q", f.Title, f.IconURL)
	}
	if len(f.Items) != 2 {
		t.Fatalf("got %d items", len(f.Items))
	}
	it := f.Items[0]
	if it.Author != "Linus" || it.ImageURL != "https://json.example.com/2.png" || it.Summary != "A summary." {
		t.Errorf("item = %+v", it)
	}
	if strings.Join(it.Categories, ",") != "json,feeds" {
		t.Errorf("Categories = %v", it.Categories)
	}
	micro := f.Items[1]
	if micro.Title != "" || micro.GUID != "3" {
		t.Errorf("untitled item: Title = %q, GUID = %q", micro.Title, micro.GUID)
	}
}

func TestParseLatin1(t *testing.T) {
	f := parseFixture(t, "latin1.xml", "https://latin.example.fr/rss")
	if f.Title != "Café Notes" {
		t.Errorf("Title = %q", f.Title)
	}
	if f.Items[0].Title != "Crème brûlée" {
		t.Errorf("item Title = %q", f.Items[0].Title)
	}
}

func TestParseDates(t *testing.T) {
	before := time.Now().UTC()
	f := parseFixture(t, "future.xml", "https://future.example.com/rss")
	future := f.Items[0].PublishedAt
	if future == nil || future.Before(before) || future.After(time.Now().UTC()) {
		t.Errorf("a date in 2100 should be clamped to now, got %v", future)
	}
	if f.Items[1].PublishedAt != nil {
		t.Errorf("an unparseable date should be nil, got %v", f.Items[1].PublishedAt)
	}
}

func TestParseRejectsNonFeeds(t *testing.T) {
	for _, doc := range []string{"<!doctype html><html><body>hi</body></html>", "", "just text", `{"not":"a feed"}`} {
		if _, err := Parse([]byte(doc), "https://x.example/"); err == nil {
			t.Errorf("Parse(%q) succeeded, want an error", doc)
		}
	}
}

func TestTruncate(t *testing.T) {
	long := strings.Repeat("word ", 100)
	got := truncate(long, 30)
	if len([]rune(got)) > 31 || !strings.HasSuffix(got, "…") {
		t.Errorf("truncate = %q", got)
	}
	if truncate("short", 30) != "short" {
		t.Error("short strings should be unchanged")
	}
}
