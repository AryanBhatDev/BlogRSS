package feed

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net/url"
	"strings"

	"golang.org/x/net/html"
)

// ErrNoFeedFound means neither the URL itself nor anything it points to is a feed.
var ErrNoFeedFound = errors.New("no feed found at this address")

// feedTypes are the <link type> values that announce a feed.
var feedTypes = map[string]bool{
	"application/rss+xml":   true,
	"application/atom+xml":  true,
	"application/feed+json": true,
	"application/json":      true,
	"application/rdf+xml":   true,
	"application/xml":       true,
	"text/xml":              true,
}

// commonPaths are tried, in order, when a page announces no feed.
var commonPaths = []string{
	"/feed", "/rss", "/feed.xml", "/rss.xml", "/atom.xml", "/index.xml",
	"/feed.json", "/feed/", "/blog/feed", "/blog/rss.xml", "/rss/",
}

// Discovered is a feed found from a URL the user gave.
type Discovered struct {
	// URL is the feed's own URL, which may differ from the one given.
	URL      string
	Feed     Feed
	Response Response
}

// Discover finds the feed for rawURL. rawURL may be the feed itself or a web
// page; for a page it follows the page's <link rel="alternate"> tags, then
// tries common feed paths on the same site.
func Discover(ctx context.Context, f *Fetcher, rawURL string) (Discovered, error) {
	target, err := NormalizeURL(rawURL)
	if err != nil {
		return Discovered{}, err
	}

	resp, err := f.Fetch(ctx, target, "", "")
	if err != nil {
		return Discovered{}, err
	}
	if parsed, err := Parse(resp.Body, resp.URL); err == nil {
		return Discovered{URL: resp.URL, Feed: parsed, Response: resp}, nil
	}

	page, err := url.Parse(resp.URL)
	if err != nil {
		return Discovered{}, err
	}

	tried := map[string]bool{resp.URL: true}
	candidates := append(alternateLinks(resp.Body, page), pathCandidates(page)...)
	for _, candidate := range candidates {
		if tried[candidate] {
			continue
		}
		tried[candidate] = true
		if ctx.Err() != nil {
			return Discovered{}, ctx.Err()
		}

		resp, err := f.Fetch(ctx, candidate, "", "")
		if err != nil {
			continue
		}
		if parsed, err := Parse(resp.Body, resp.URL); err == nil {
			return Discovered{URL: resp.URL, Feed: parsed, Response: resp}, nil
		}
	}
	return Discovered{}, ErrNoFeedFound
}

// NormalizeURL trims the input and adds https:// when no scheme is given.
func NormalizeURL(rawURL string) (string, error) {
	s := strings.TrimSpace(rawURL)
	if s == "" {
		return "", errors.New("URL is empty")
	}
	if !strings.Contains(s, "://") {
		s = "https://" + s
	}
	u, err := url.Parse(s)
	if err != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") {
		return "", fmt.Errorf("invalid URL %q", rawURL)
	}
	u.Fragment = ""
	return u.String(), nil
}

// alternateLinks returns the feed URLs a page announces in its <head>.
func alternateLinks(page []byte, base *url.URL) []string {
	out := []string{}
	z := html.NewTokenizer(bytes.NewReader(page))
	for {
		tt := z.Next()
		switch tt {
		case html.ErrorToken:
			return out
		case html.EndTagToken:
			if name, _ := z.TagName(); string(name) == "head" {
				return out
			}
		case html.StartTagToken, html.SelfClosingTagToken:
			name, hasAttr := z.TagName()
			if string(name) != "link" || !hasAttr {
				continue
			}
			var rel, typ, href string
			for {
				key, val, more := z.TagAttr()
				switch string(key) {
				case "rel":
					rel = strings.ToLower(string(val))
				case "type":
					typ = strings.ToLower(strings.TrimSpace(string(val)))
				case "href":
					href = string(val)
				}
				if !more {
					break
				}
			}
			if hasToken(rel, "alternate") && feedTypes[typ] {
				if abs := resolve(base, href); abs != "" {
					out = append(out, abs)
				}
			}
		}
	}
}

func hasToken(list, token string) bool {
	for _, t := range strings.Fields(list) {
		if t == token {
			return true
		}
	}
	return false
}

// pathCandidates returns the common feed paths on the page's site, plus the
// same paths under the page's own path for blogs that live in a subfolder.
func pathCandidates(page *url.URL) []string {
	root := &url.URL{Scheme: page.Scheme, Host: page.Host}
	out := []string{}
	if dir := strings.TrimSuffix(page.Path, "/"); dir != "" {
		for _, p := range commonPaths {
			out = append(out, resolve(root, dir+p))
		}
	}
	for _, p := range commonPaths {
		out = append(out, resolve(root, p))
	}
	return out
}
