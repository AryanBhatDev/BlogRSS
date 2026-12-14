// Package feed fetches, discovers and parses web feeds (RSS 0.9x/1.0/2.0,
// Atom 0.3/1.0 and JSON Feed) into BlogRSS's own Feed and Item types.
package feed

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"html"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/microcosm-cc/bluemonday"
	"github.com/mmcdole/gofeed"
	"github.com/mmcdole/gofeed/atom"
	ext "github.com/mmcdole/gofeed/extensions"
	jsonfeed "github.com/mmcdole/gofeed/json"
	"github.com/mmcdole/gofeed/rss"
)

// ErrNotAFeed means the document is not a feed in any supported format.
var ErrNotAFeed = errors.New("not a supported feed")

// summaryLength is the most characters kept in an item's plain-text summary.
const summaryLength = 300

// Feed is a parsed feed, with every URL absolute and every HTML field sanitised.
type Feed struct {
	Title       string
	Description string
	SiteURL     string
	IconURL     string
	Language    string
	// TTL is how long the publisher says the feed can be cached (RSS <ttl>,
	// or the sy:updatePeriod extension). Zero when the feed gives no hint.
	TTL   time.Duration
	Items []Item
}

// Item is one entry of a feed.
type Item struct {
	// GUID identifies the item within its feed. It is the feed's own id,
	// else the link, else a hash of the title, date and content.
	GUID    string
	Title   string // plain text
	URL     string
	Author  string
	Summary string // plain text, at most summaryLength characters
	// Content is sanitised HTML. Feeds that only publish an excerpt give
	// the excerpt here.
	Content     string
	ImageURL    string
	Categories  []string
	Enclosures  []Enclosure
	PublishedAt *time.Time // nil when the feed gives no parseable date
	UpdatedAt   *time.Time
}

// Enclosure is a file attached to an item, such as a podcast episode.
type Enclosure struct {
	URL    string `json:"url"`
	Type   string `json:"type,omitempty"`
	Length int64  `json:"length,omitempty"`
}

var textPolicy = bluemonday.StrictPolicy()

// Parse parses a feed document. feedURL is where it was fetched from; relative
// URLs in the feed are resolved against it.
func Parse(data []byte, feedURL string) (Feed, error) {
	if gofeed.DetectFeedType(bytes.NewReader(data)) == gofeed.FeedTypeUnknown {
		return Feed{}, ErrNotAFeed
	}

	parser := gofeed.NewParser()
	parser.KeepOriginalFeed = true

	parsed, err := parser.Parse(bytes.NewReader(data))
	if err != nil {
		return Feed{}, errors.Join(ErrNotAFeed, err)
	}

	if strings.TrimSpace(parsed.Title) == "" && len(parsed.Items) == 0 {
		return Feed{}, ErrNotAFeed
	}

	base, err := url.Parse(feedURL)
	if err != nil {
		return Feed{}, err
	}

	f := Feed{
		Title:       plainText(parsed.Title),
		Description: truncate(plainText(parsed.Description), summaryLength),
		SiteURL:     resolve(base, parsed.Link),
		Language:    parsed.Language,
		TTL:         ttl(parsed),
	}
	if f.SiteURL == "" {
		f.SiteURL = resolve(base, "/")
	}
	f.IconURL = feedIcon(parsed, base, f.SiteURL)

	// Items resolve their links against the site, as most publishers write
	// them relative to the site rather than the feed.
	itemBase := base
	if site, err := url.Parse(f.SiteURL); err == nil && site.IsAbs() {
		itemBase = site
	}

	now := time.Now().UTC()
	f.Items = make([]Item, 0, len(parsed.Items))
	for _, it := range parsed.Items {
		if it == nil {
			continue
		}
		f.Items = append(f.Items, toItem(it, itemBase, now))
	}

	return f, nil
}

func toItem(it *gofeed.Item, base *url.URL, now time.Time) Item {
	link := resolve(base, it.Link)
	if link == "" && len(it.Links) > 0 {
		link = resolve(base, it.Links[0])
	}

	content := it.Content
	if strings.TrimSpace(content) == "" {
		content = it.Description
	}

	summarySource := it.Description
	if strings.TrimSpace(summarySource) == "" {
		summarySource = content
	}

	item := Item{
		Title:       plainText(it.Title),
		URL:         link,
		Author:      author(it),
		Summary:     truncate(plainText(summarySource), summaryLength),
		Content:     Sanitize(content, base),
		Categories:  categories(it),
		Enclosures:  enclosures(it, base),
		PublishedAt: clampToNow(firstTime(it.PublishedParsed, it.UpdatedParsed, dcDate(it)), now),
		UpdatedAt:   clampToNow(it.UpdatedParsed, now),
	}
	item.ImageURL = itemImage(it, base, item.Content)
	item.GUID = guid(it, item)
	return item
}

func guid(it *gofeed.Item, item Item) string {
	if id := strings.TrimSpace(it.GUID); id != "" {
		return id
	}
	if item.URL != "" {
		return item.URL
	}
	date := ""
	if item.PublishedAt != nil {
		date = item.PublishedAt.Format(time.RFC3339)
	}
	sum := sha256.Sum256([]byte(item.Title + "\x00" + date + "\x00" + item.Content))
	return "sha256:" + hex.EncodeToString(sum[:])
}

func author(it *gofeed.Item) string {
	for _, p := range it.Authors {
		if p != nil && strings.TrimSpace(p.Name) != "" {
			return plainText(p.Name)
		}
	}
	if it.DublinCoreExt != nil && len(it.DublinCoreExt.Creator) > 0 {
		return plainText(it.DublinCoreExt.Creator[0])
	}
	if it.ITunesExt != nil && it.ITunesExt.Author != "" {
		return plainText(it.ITunesExt.Author)
	}
	return ""
}

func categories(it *gofeed.Item) []string {
	seen := map[string]bool{}
	out := []string{}
	for _, c := range it.Categories {
		c = plainText(c)
		if c == "" || seen[strings.ToLower(c)] {
			continue
		}
		seen[strings.ToLower(c)] = true
		out = append(out, c)
	}
	return out
}

func enclosures(it *gofeed.Item, base *url.URL) []Enclosure {
	out := []Enclosure{}
	for _, e := range it.Enclosures {
		if e == nil || e.URL == "" {
			continue
		}
		length, _ := strconv.ParseInt(e.Length, 10, 64)
		out = append(out, Enclosure{URL: resolve(base, e.URL), Type: e.Type, Length: length})
	}
	return out
}

// itemImage picks a lead image: the item's own image, then Media RSS, then an
// image enclosure, then iTunes artwork, then the first <img> in the content.
func itemImage(it *gofeed.Item, base *url.URL, content string) string {
	if it.Image != nil && it.Image.URL != "" {
		return resolve(base, it.Image.URL)
	}
	if u := mediaImage(it.Extensions); u != "" {
		return resolve(base, u)
	}
	for _, e := range it.Enclosures {
		if e != nil && strings.HasPrefix(e.Type, "image/") {
			return resolve(base, e.URL)
		}
	}
	if it.ITunesExt != nil && it.ITunesExt.Image != "" {
		return resolve(base, it.ITunesExt.Image)
	}
	return firstImage(content)
}

func mediaImage(exts ext.Extensions) string {
	media, ok := exts["media"]
	if !ok {
		return ""
	}
	var find func(map[string][]ext.Extension) string
	find = func(m map[string][]ext.Extension) string {
		for _, e := range m["thumbnail"] {
			if u := e.Attrs["url"]; u != "" {
				return u
			}
		}
		for _, e := range m["content"] {
			u := e.Attrs["url"]
			if u != "" && (e.Attrs["medium"] == "image" || strings.HasPrefix(e.Attrs["type"], "image/")) {
				return u
			}
			if inner := find(e.Children); inner != "" {
				return inner
			}
		}
		for _, e := range m["group"] {
			if inner := find(e.Children); inner != "" {
				return inner
			}
		}
		return ""
	}
	return find(media)
}

func feedIcon(parsed *gofeed.Feed, base *url.URL, siteURL string) string {
	candidates := []string{}
	switch orig := parsed.OriginalFeed().(type) {
	case *jsonfeed.Feed:
		candidates = append(candidates, orig.Favicon, orig.Icon)
	case *atom.Feed:
		candidates = append(candidates, orig.Icon, orig.Logo)
	}
	if parsed.Image != nil {
		candidates = append(candidates, parsed.Image.URL)
	}
	if parsed.ITunesExt != nil {
		candidates = append(candidates, parsed.ITunesExt.Image)
	}
	for _, c := range candidates {
		if strings.TrimSpace(c) != "" {
			return resolve(base, c)
		}
	}
	if site, err := url.Parse(siteURL); err == nil && site.Host != "" {
		return (&url.URL{Scheme: site.Scheme, Host: site.Host, Path: "/favicon.ico"}).String()
	}
	return ""
}

// ttl reads the publisher's refresh hint: RSS <ttl> (minutes), else the
// syndication module's sy:updatePeriod / sy:updateFrequency.
func ttl(parsed *gofeed.Feed) time.Duration {
	if orig, ok := parsed.OriginalFeed().(*rss.Feed); ok {
		if minutes, err := strconv.Atoi(strings.TrimSpace(orig.TTL)); err == nil && minutes > 0 {
			return time.Duration(minutes) * time.Minute
		}
	}
	sy, ok := parsed.Extensions["sy"]
	if !ok {
		return 0
	}
	period := map[string]time.Duration{
		"hourly":  time.Hour,
		"daily":   24 * time.Hour,
		"weekly":  7 * 24 * time.Hour,
		"monthly": 30 * 24 * time.Hour,
		"yearly":  365 * 24 * time.Hour,
	}
	var p time.Duration
	if v := sy["updatePeriod"]; len(v) > 0 {
		p = period[strings.ToLower(strings.TrimSpace(v[0].Value))]
	}
	if p == 0 {
		return 0
	}
	frequency := 1
	if v := sy["updateFrequency"]; len(v) > 0 {
		if n, err := strconv.Atoi(strings.TrimSpace(v[0].Value)); err == nil && n > 0 {
			frequency = n
		}
	}
	return p / time.Duration(frequency)
}

func dcDate(it *gofeed.Item) *time.Time {
	if it.DublinCoreExt == nil || len(it.DublinCoreExt.Date) == 0 {
		return nil
	}
	for _, layout := range []string{time.RFC3339, time.RFC3339Nano, "2006-01-02T15:04:05", "2006-01-02"} {
		if t, err := time.Parse(layout, strings.TrimSpace(it.DublinCoreExt.Date[0])); err == nil {
			return &t
		}
	}
	return nil
}

func firstTime(times ...*time.Time) *time.Time {
	for _, t := range times {
		if t != nil && !t.IsZero() {
			return t
		}
	}
	return nil
}

// clampToNow keeps a misdated item from pinning itself to the top of every
// list: a date in the future is treated as now.
func clampToNow(t *time.Time, now time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()
	if u.After(now) {
		u = now
	}
	return &u
}

func resolve(base *url.URL, ref string) string {
	ref = strings.TrimSpace(ref)
	if ref == "" {
		return ""
	}
	u, err := url.Parse(ref)
	if err != nil {
		return ""
	}
	resolved := base.ResolveReference(u)
	if resolved.Scheme != "http" && resolved.Scheme != "https" {
		return ""
	}
	return resolved.String()
}

// plainText strips tags and decodes entities, so "&lt;b&gt;Go&lt;/b&gt; &amp; you"
// and "<b>Go</b> &amp; you" both become "Go & you".
func plainText(s string) string {
	s = html.UnescapeString(textPolicy.Sanitize(s))
	// Feeds sometimes escape twice; a second pass catches "&amp;amp;".
	s = html.UnescapeString(textPolicy.Sanitize(s))
	return strings.Join(strings.Fields(s), " ")
}

func truncate(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	runes := []rune(s)
	cut := string(runes[:n])
	if i := strings.LastIndex(cut, " "); i > n/2 {
		cut = cut[:i]
	}
	return strings.TrimRight(cut, " .,;:") + "…"
}
