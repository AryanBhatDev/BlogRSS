package feed

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const (
	// DefaultMaxBytes caps a downloaded feed or page.
	DefaultMaxBytes = 10 << 20 // 10 MB
	userAgent       = "BlogRSS/1.0 (feed reader)"
	acceptHeader    = "application/rss+xml, application/atom+xml, application/feed+json, " +
		"application/rdf+xml;q=0.9, application/xml;q=0.9, text/xml;q=0.9, " +
		"application/json;q=0.8, text/html;q=0.7, */*;q=0.5"
)

var (
	// ErrTooLarge means the response body was over the fetcher's MaxBytes.
	ErrTooLarge = errors.New("response is too large")
	// ErrPrivateAddress means the URL resolves to a private, loopback or
	// link-local address, which BlogRSS never fetches.
	ErrPrivateAddress = errors.New("address is not publicly routable")
)

// StatusError is returned for a non-2xx, non-304 response.
type StatusError struct {
	StatusCode int
	// RetryAfter is the server's Retry-After, when it sent one.
	RetryAfter time.Duration
}

func (e *StatusError) Error() string {
	return fmt.Sprintf("unexpected HTTP status %d %s", e.StatusCode, http.StatusText(e.StatusCode))
}

// Fetcher downloads feeds politely: it sends a real User-Agent, makes
// conditional requests, caps the body size and refuses private addresses.
type Fetcher struct {
	Client   *http.Client
	MaxBytes int64
}

// NewFetcher returns a Fetcher that only connects to public addresses.
func NewFetcher() *Fetcher {
	return &Fetcher{Client: newClient(false), MaxBytes: DefaultMaxBytes}
}

// NewTestFetcher returns a Fetcher that may connect to loopback addresses,
// for tests against httptest servers.
func NewTestFetcher() *Fetcher {
	return &Fetcher{Client: newClient(true), MaxBytes: DefaultMaxBytes}
}

func newClient(allowPrivate bool) *http.Client {
	dialer := &net.Dialer{Timeout: 10 * time.Second}
	if !allowPrivate {
		// Checking the resolved IP at connect time (not the hostname
		// beforehand) also covers redirects and DNS rebinding.
		dialer.Control = func(network, address string, _ syscall.RawConn) error {
			host, _, err := net.SplitHostPort(address)
			if err != nil {
				return err
			}
			ip := net.ParseIP(host)
			if ip == nil || !isPublic(ip) {
				return ErrPrivateAddress
			}
			return nil
		}
	}
	transport := &http.Transport{
		Proxy:                 nil,
		DialContext:           dialer.DialContext,
		TLSHandshakeTimeout:   10 * time.Second,
		ResponseHeaderTimeout: 15 * time.Second,
		MaxIdleConnsPerHost:   2,
		IdleConnTimeout:       90 * time.Second,
	}
	return &http.Client{
		Timeout:   30 * time.Second,
		Transport: transport,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 {
				return errors.New("too many redirects")
			}
			return nil
		},
	}
}

func isPublic(ip net.IP) bool {
	return !(ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified() ||
		ip.IsInterfaceLocalMulticast() || isCGNAT(ip))
}

// isCGNAT reports addresses in 100.64.0.0/10, which cloud providers use
// internally.
func isCGNAT(ip net.IP) bool {
	v4 := ip.To4()
	return v4 != nil && v4[0] == 100 && v4[1]&0xC0 == 64
}

// Response is a successful fetch.
type Response struct {
	// URL is the final URL after redirects.
	URL          string
	Body         []byte
	ContentType  string
	ETag         string
	LastModified string
	// NotModified is true for a 304 answer to a conditional request; Body is
	// then empty.
	NotModified bool
	// MaxAge is the Cache-Control max-age, when the server sent one.
	MaxAge time.Duration
}

// Fetch downloads rawURL. etag and lastModified, when not empty, come from
// the previous fetch and make the request conditional.
func (f *Fetcher) Fetch(ctx context.Context, rawURL, etag, lastModified string) (Response, error) {
	u, err := url.Parse(rawURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return Response{}, fmt.Errorf("invalid URL %q", rawURL)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return Response{}, err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", acceptHeader)
	if etag != "" {
		req.Header.Set("If-None-Match", etag)
	}
	if lastModified != "" {
		req.Header.Set("If-Modified-Since", lastModified)
	}

	resp, err := f.Client.Do(req)
	if err != nil {
		if errors.Is(err, ErrPrivateAddress) {
			return Response{}, ErrPrivateAddress
		}
		return Response{}, err
	}
	defer resp.Body.Close()

	out := Response{
		URL:          resp.Request.URL.String(),
		ContentType:  resp.Header.Get("Content-Type"),
		ETag:         resp.Header.Get("ETag"),
		LastModified: resp.Header.Get("Last-Modified"),
		MaxAge:       maxAge(resp.Header.Get("Cache-Control")),
	}

	if resp.StatusCode == http.StatusNotModified {
		out.NotModified = true
		if out.ETag == "" {
			out.ETag = etag
		}
		if out.LastModified == "" {
			out.LastModified = lastModified
		}
		return out, nil
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return Response{}, &StatusError{
			StatusCode: resp.StatusCode,
			RetryAfter: retryAfter(resp.Header.Get("Retry-After")),
		}
	}

	maxBytes := f.MaxBytes
	if maxBytes <= 0 {
		maxBytes = DefaultMaxBytes
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxBytes+1))
	if err != nil {
		return Response{}, err
	}
	if int64(len(body)) > maxBytes {
		return Response{}, ErrTooLarge
	}
	out.Body = body
	return out, nil
}

func maxAge(cacheControl string) time.Duration {
	for _, directive := range strings.Split(cacheControl, ",") {
		k, v, ok := strings.Cut(strings.TrimSpace(directive), "=")
		if ok && strings.EqualFold(k, "max-age") {
			if secs, err := strconv.Atoi(strings.Trim(v, `"`)); err == nil && secs > 0 {
				return time.Duration(secs) * time.Second
			}
		}
	}
	return 0
}

func retryAfter(v string) time.Duration {
	v = strings.TrimSpace(v)
	if v == "" {
		return 0
	}
	if secs, err := strconv.Atoi(v); err == nil && secs > 0 {
		return time.Duration(secs) * time.Second
	}
	if t, err := http.ParseTime(v); err == nil {
		if d := time.Until(t); d > 0 {
			return d
		}
	}
	return 0
}
