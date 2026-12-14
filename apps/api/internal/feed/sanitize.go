package feed

import (
	"net/url"
	"regexp"
	"strings"

	"github.com/microcosm-cc/bluemonday"
	"golang.org/x/net/html"
	"golang.org/x/net/html/atom"
)

// contentPolicy keeps the formatting a blog post needs (headings, lists,
// quotes, code, tables, figures, images and links) and removes everything that
// can run code or restyle the page: scripts, styles, iframes, forms and
// event-handler attributes.
var contentPolicy = func() *bluemonday.Policy {
	p := bluemonday.UGCPolicy()
	p.AllowElements("figure", "figcaption", "picture", "mark", "small", "sub", "sup", "details", "summary")
	p.AllowAttrs("loading").Matching(regexp.MustCompile(`^lazy$`)).OnElements("img")
	p.AllowAttrs("decoding").Matching(regexp.MustCompile(`^async$`)).OnElements("img")
	p.AllowAttrs("srcset", "sizes", "type", "media").OnElements("source")
	p.AllowAttrs("srcset", "sizes").OnElements("img")
	p.AllowURLSchemes("http", "https", "mailto")
	p.RequireNoReferrerOnLinks(true)
	p.AddTargetBlankToFullyQualifiedLinks(true)
	return p
}()

// urlAttrs are the attributes whose values are URLs to make absolute.
var urlAttrs = map[string]bool{"href": true, "src": true, "poster": true}

// Sanitize makes feed HTML safe to render inside BlogRSS. It resolves relative
// URLs against base, lazy-loads images, then runs the result through the
// content policy, which is always the last step.
func Sanitize(content string, base *url.URL) string {
	if strings.TrimSpace(content) == "" {
		return ""
	}
	return strings.TrimSpace(contentPolicy.Sanitize(rewrite(content, base)))
}

// rewrite resolves relative URLs and adds loading="lazy" to images. If the
// HTML cannot be parsed, it is returned unchanged; the policy still runs.
func rewrite(content string, base *url.URL) string {
	body := &html.Node{Type: html.ElementNode, Data: "body", DataAtom: atom.Body}
	nodes, err := html.ParseFragment(strings.NewReader(content), body)
	if err != nil {
		return content
	}

	var walk func(n *html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode {
			hasLoading := false
			for i, a := range n.Attr {
				switch {
				case urlAttrs[a.Key]:
					if abs := resolve(base, a.Val); abs != "" {
						n.Attr[i].Val = abs
					}
				case a.Key == "srcset":
					n.Attr[i].Val = resolveSrcset(base, a.Val)
				case a.Key == "loading":
					hasLoading = true
				}
			}
			if n.Data == "img" && !hasLoading {
				n.Attr = append(n.Attr,
					html.Attribute{Key: "loading", Val: "lazy"},
					html.Attribute{Key: "decoding", Val: "async"},
				)
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}

	var out strings.Builder
	for _, n := range nodes {
		walk(n)
		if err := html.Render(&out, n); err != nil {
			return content
		}
	}
	return out.String()
}

// resolveSrcset resolves each candidate URL in a srcset ("a.jpg 1x, b.jpg 2x").
func resolveSrcset(base *url.URL, srcset string) string {
	parts := strings.Split(srcset, ",")
	for i, part := range parts {
		fields := strings.Fields(part)
		if len(fields) == 0 {
			continue
		}
		if abs := resolve(base, fields[0]); abs != "" {
			fields[0] = abs
		}
		parts[i] = strings.Join(fields, " ")
	}
	return strings.Join(parts, ", ")
}

// firstImage returns the src of the first <img> in sanitised HTML.
func firstImage(content string) string {
	if content == "" {
		return ""
	}
	z := html.NewTokenizer(strings.NewReader(content))
	for {
		switch z.Next() {
		case html.ErrorToken:
			return ""
		case html.StartTagToken, html.SelfClosingTagToken:
			name, hasAttr := z.TagName()
			if string(name) != "img" || !hasAttr {
				continue
			}
			for {
				key, val, more := z.TagAttr()
				if string(key) == "src" && len(val) > 0 {
					return string(val)
				}
				if !more {
					break
				}
			}
		}
	}
}
