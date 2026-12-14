package feed

import (
	"bytes"
	"context"
	"errors"
	"net/url"
	"strings"

	readability "codeberg.org/readeck/go-readability/v2"
)

// ErrNoArticle means the page has no readable article body.
var ErrNoArticle = errors.New("no readable article on this page")

// ExtractArticle downloads a post's web page and returns its main content as
// sanitised HTML, for feeds that only publish an excerpt.
func ExtractArticle(ctx context.Context, f *Fetcher, pageURL string) (string, error) {
	resp, err := f.Fetch(ctx, pageURL, "", "")
	if err != nil {
		return "", err
	}
	base, err := url.Parse(resp.URL)
	if err != nil {
		return "", err
	}

	article, err := readability.FromReader(bytes.NewReader(resp.Body), base)
	if err != nil || article.Node == nil {
		return "", ErrNoArticle
	}

	var out bytes.Buffer
	if err := article.RenderHTML(&out); err != nil {
		return "", err
	}
	content := Sanitize(out.String(), base)
	if strings.TrimSpace(plainText(content)) == "" {
		return "", ErrNoArticle
	}
	return content, nil
}
